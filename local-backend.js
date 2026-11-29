(function () {
  const DB_KEY = "bounded_local_db_v1";
  const SESSION_KEY = "bounded_local_session_v1";
  const EMPTY_TABLES = [
    "profiles",
    "friendships",
    "messages",
    "faces",
    "user_badges",
    "wallets",
    "bans",
    "bond_tx",
    "daily_rewards",
    "game_rewards",
    "games",
    "item_overrides",
  ];

  function makeId() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : "local-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function applySeed(db) {
    const seed = window.BOUNDED_SEED;
    if (!seed || db.seeded === seed.version) return false;
    const nextNum = () => Math.max(0, ...db.profiles.map((row) => +row.num || 0)) + 1,
      nextFace = () => Math.max(0, ...db.faces.map((row) => +row.id || 0)) + 1;
    const OLD_IDS = ["5aac0b1c-3852-44c1-b1a5-fadca2cd44b0", "371f215c-a816-4c42-bfea-1c2a61aaae4b"];
    db.profiles = db.profiles.filter((row) => !OLD_IDS.includes(row.id));
    db.accounts = db.accounts.filter((row) => !OLD_IDS.includes(row.id));
    db.wallets = db.wallets.filter((row) => !OLD_IDS.includes(row.uid));
    const taken = new Set(db.profiles.map((row) => String(row.lc || row.username).toLowerCase()));
    seed.profiles.forEach((row) => {
      if (taken.has(row.lc) || db.profiles.some((saved) => saved.id === row.id)) return;
      db.profiles.push({
        ...row,
        num: db.profiles.some((saved) => saved.num === row.num) ? nextNum() : row.num,
      });
      seed.accounts
        .filter((account) => account.id === row.id)
        .forEach((account) => db.accounts.push({ ...account }));
      seed.wallets
        .filter((wallet) => wallet.uid === row.id)
        .forEach((wallet) => db.wallets.push({ ...wallet }));
    });
    seed.faces.forEach((row) => {
      const had = db.faces.find(
        (saved) =>
          saved.name === row.name && (saved.uploader === row.uploader || saved.uploader === "Bounded"),
      );
      if (had) {
        had.uploader = row.uploader;
        return;
      }
      db.faces.push({
        ...row,
        id: db.faces.some((saved) => saved.id === row.id) ? nextFace() : row.id,
      });
    });
    db.seeded = seed.version;
    return true;
  }

  function readDb() {
    try {
      const db = JSON.parse(localStorage.getItem(DB_KEY) || "{}");
      EMPTY_TABLES.forEach((name) => {
        if (!Array.isArray(db[name])) db[name] = [];
      });
      if (!Array.isArray(db.accounts)) db.accounts = [];
      if (!Array.isArray(db.access)) db.access = [];
      if (applySeed(db)) writeDb(db);
      return db;
    } catch (error) {
      const db = { accounts: [], access: [] };
      EMPTY_TABLES.forEach((name) => {
        db[name] = [];
      });
      return db;
    }
  }

  function writeDb(db) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
      return null;
    } catch (error) {
      return {
        message:
          "Browser storage is full or unavailable. Export a backup or remove some uploaded assets.",
        code: "LOCAL_STORAGE",
      };
    }
  }

  function currentUid() {
    try {
      return localStorage.getItem(SESSION_KEY) || "";
    } catch (error) {
      return "";
    }
  }

  function setSession(uid) {
    try {
      if (uid) localStorage.setItem(SESSION_KEY, uid);
      else localStorage.removeItem(SESSION_KEY);
      return null;
    } catch (error) {
      return { message: "Browser storage is unavailable.", code: "LOCAL_STORAGE" };
    }
  }

  function randomSalt() {
    const bytes = new Uint8Array(16);
    if (crypto.getRandomValues) crypto.getRandomValues(bytes);
    else
      for (let index = 0; index < bytes.length; index++)
        bytes[index] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function passwordDigest(password, salt) {
    if (crypto.subtle) {
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"],
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: Uint8Array.from(salt.match(/.{2}/g), (byte) => parseInt(byte, 16)),
          iterations: 120000,
          hash: "SHA-256",
        },
        key,
        256,
      );
      return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join(
        "",
      );
    }
    let value = salt + password;
    for (let index = 0; index < 100000; index++) {
      let hash = 2166136261;
      for (let charIndex = 0; charIndex < value.length; charIndex++)
        hash = Math.imul(hash ^ value.charCodeAt(charIndex), 16777619);
      value = (hash >>> 0).toString(16) + salt;
    }
    return value;
  }

  function resultError(message, code) {
    return { data: null, error: { message, code: code || "LOCAL_ERROR" } };
  }

  function eqValue(left, right) {
    if (left == null || right == null) return left === right;
    return String(left) === String(right);
  }

  class LocalQuery {
    constructor(table) {
      this.table = table;
      this.action = "select";
      this.payload = null;
      this.filters = [];
      this.orGroups = [];
      this.sorts = [];
      this.maxRows = null;
      this.singleMode = "many";
      this.returning = false;
    }

    select() {
      if (this.action === "select") this.returning = true;
      else this.returning = true;
      return this;
    }
    insert(rows) {
      this.action = "insert";
      this.payload = rows;
      return this;
    }
    upsert(rows) {
      this.action = "upsert";
      this.payload = rows;
      return this;
    }
    update(values) {
      this.action = "update";
      this.payload = values;
      return this;
    }
    delete() {
      this.action = "delete";
      return this;
    }
    eq(field, value) {
      this.filters.push((row) => eqValue(row[field], value));
      return this;
    }
    in(field, values) {
      this.filters.push((row) => values.some((value) => eqValue(row[field], value)));
      return this;
    }
    or(expression) {
      const groups = String(expression)
        .split(/,(?=and\()/)
        .map((group) =>
          [...group.matchAll(/([\w]+)\.eq\.([^,)]+)/g)].map((match) => [match[1], match[2]]),
        );
      this.orGroups.push(groups.filter((group) => group.length));
      return this;
    }
    order(field, options) {
      this.sorts.push({ field, ascending: !options || options.ascending !== false });
      return this;
    }
    limit(count) {
      this.maxRows = Math.max(0, +count || 0);
      return this;
    }
    single() {
      this.singleMode = "single";
      return this;
    }
    maybeSingle() {
      this.singleMode = "maybe";
      return this;
    }
    then(resolve, reject) {
      return this.execute().then(resolve, reject);
    }

    matches(row) {
      return (
        this.filters.every((filter) => filter(row)) &&
        this.orGroups.every((groups) =>
          groups.some((group) => group.every(([field, value]) => eqValue(row[field], value))),
        )
      );
    }

    async execute() {
      const db = readDb();
      if (!Array.isArray(db[this.table])) db[this.table] = [];
      let rows = db[this.table];
      let output = [];

      if (this.action === "select") {
        output = rows.filter((row) => this.matches(row)).slice();
        for (const sort of this.sorts)
          output.sort((left, right) => {
            const a = left[sort.field],
              b = right[sort.field];
            const order =
              a == null ? (b == null ? 0 : -1) : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0;
            return sort.ascending ? order : -order;
          });
        if (this.maxRows !== null) output = output.slice(0, this.maxRows);
      } else if (this.action === "insert" || this.action === "upsert") {
        const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload])
          .filter(Boolean)
          .map((row) => ({ ...row }));
        for (const row of incoming) {
          if (this.table === "profiles") {
            const username = String(row.username || "");
            if (rows.some((saved) => saved.username.toLowerCase() === username.toLowerCase()))
              return resultError("That username is already taken.", "23505");
            row.id = row.id || makeId();
            row.num = row.num || Math.max(0, ...rows.map((saved) => +saved.num || 0)) + 1;
            row.created_at = row.created_at || new Date().toISOString();
            row.bio = row.bio || "";
            row.avatar = row.avatar || {};
            row.owned = row.owned || [];
            row.blocked = row.blocked || [];
            row.local_owner = !rows.some((saved) => saved.local_owner);
          }
          if (this.table === "faces") {
            row.id = row.id || Math.max(0, ...rows.map((saved) => +saved.id || 0)) + 1;
            row.uploader = row.uploader || (profileFor(currentUid(), db) || {}).username || "owen";
            row.price = +row.price || 0;
          }
          if (this.table === "messages") row.t = row.t || new Date().toISOString();
          let existing = -1;
          if (this.action === "upsert") {
            existing = rows.findIndex((saved) =>
              this.table === "user_badges"
                ? saved.uid === row.uid && saved.badge === row.badge
                : saved.id === row.id || (this.table === "wallets" && saved.uid === row.uid),
            );
          }
          if (existing >= 0) rows[existing] = { ...rows[existing], ...row };
          else rows.push(row);
          output.push(row);
        }
        const error = writeDb(db);
        if (error) return { data: null, error };
      } else if (this.action === "update") {
        output = rows.filter((row) => this.matches(row));
        output.forEach((row) => Object.assign(row, this.payload));
        const error = writeDb(db);
        if (error) return { data: null, error };
      } else if (this.action === "delete") {
        output = rows.filter((row) => this.matches(row));
        db[this.table] = rows.filter((row) => !this.matches(row));
        const error = writeDb(db);
        if (error) return { data: null, error };
      }

      if (!this.returning && this.action !== "select")
        return { data: null, error: null, count: output.length };
      if (this.singleMode === "single") {
        if (output.length !== 1)
          return resultError(
            output.length ? "Expected one row, got multiple rows." : "No rows found.",
            "PGRST116",
          );
        return { data: output[0], error: null };
      }
      if (this.singleMode === "maybe") {
        if (output.length > 1) return resultError("Expected at most one row.", "PGRST116");
        return { data: output[0] || null, error: null };
      }
      return { data: output, error: null, count: output.length };
    }
  }

  function profileFor(uid, db) {
    return (db || readDb()).profiles.find((profile) => profile.id === uid) || null;
  }

  function walletFor(uid, db) {
    let wallet = db.wallets.find((row) => row.uid === uid);
    if (!wallet) {
      wallet = { uid, bonds: 0 };
      db.wallets.push(wallet);
    }
    return wallet;
  }

  function putRow(table, row, db) {
    const list = db[table];
    const index = list.findIndex(
      (saved) =>
        saved.id === row.id ||
        (row.uid && saved.uid === row.uid) ||
        (row.uid && row.badge && saved.uid === row.uid && saved.badge === row.badge),
    );
    if (index >= 0) list[index] = { ...list[index], ...row };
    else list.push(row);
  }

  let CHATWHO = null;
  const CHAT_V = 2;
  function chatRpc(name, args) {
    const uid = currentUid();
    if (!uid) return resultError("Sign in first.");
    if (!CHATWHO || CHATWHO.uid !== uid) {
      const profile = profileFor(uid, readDb());
      if (!profile) return resultError("Sign in first.");
      CHATWHO = { uid, name: profile.username, num: profile.num, owner: !!profile.local_owner };
    }
    let chat = { last: 0, rows: [], epoch: 0, v: CHAT_V };
    try {
      chat = JSON.parse(localStorage.getItem("bounded_chat") || "") || chat;
    } catch (error) {}
    if (chat.v !== CHAT_V) {
      chat = { last: chat.last || 0, rows: [], epoch: (chat.epoch || 0) + 1, v: CHAT_V };
      try {
        localStorage.setItem("bounded_chat", JSON.stringify(chat));
      } catch (error) {}
    }
    if (name === "game_chat_clear") {
      if (!CHATWHO.owner) return resultError("Only owners can clear the chat for everyone.");
      chat = { last: chat.last, rows: [], epoch: (chat.epoch || 0) + 1, v: CHAT_V };
      try {
        localStorage.setItem("bounded_chat", JSON.stringify(chat));
      } catch (error) {}
      return { data: true, error: null };
    }
    if (name === "game_chat_since") {
      const since = +args.p_since || 0;
      return {
        data: {
          last: chat.last,
          epoch: chat.epoch || 0,
          rows: since > chat.last ? chat.rows.slice(-30) : chat.rows.filter((r) => r.id > since),
        },
        error: null,
      };
    }
    const text = String(args.p_text || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, 200);
    if (!text) return resultError("Empty message.");
    const row = { id: ++chat.last, name: CHATWHO.name, num: CHATWHO.num, text, t: Date.now() };
    chat.rows = chat.rows.concat(row).slice(-100);
    try {
      localStorage.setItem("bounded_chat", JSON.stringify(chat));
    } catch (error) {}
    return { data: row, error: null };
  }

  async function rpc(name, args) {
    if (name === "game_chat_send" || name === "game_chat_since" || name === "game_chat_clear")
      return chatRpc(name, args || {});
    const db = readDb(),
      uid = currentUid(),
      profile = profileFor(uid, db),
      now = new Date();
    const fail = (message) => resultError(message);
    const success = (data) => {
      const error = writeDb(db);
      return error ? { data: null, error } : { data, error: null };
    };
    const ownerOnly = () => !!(profile && profile.local_owner);

    if (name === "check_access") return { data: true, error: null };
    if (name === "request_access") {
      const request = {
        id: makeId(),
        label: String(args.p_label || "").slice(0, 80),
        code: "",
        status: "pending",
        created_at: now.toISOString(),
        device: args.p_device,
      };
      db.access.push(request);
      const saved = writeDb(db);
      return saved ? { data: null, error: saved } : { data: request.id, error: null };
    }
    if (name === "redeem_access_code") {
      const code = String(args.p_code || "")
        .replace(/-/g, "")
        .toUpperCase();
      const access = db.access.find(
        (item) => item.code === code && ["pending", "sent"].includes(item.status),
      );
      if (!access) return { data: false, error: null };
      access.status = "used";
      access.device = args.p_device;
      return success(true);
    }
    if (name === "owner_list_access") return { data: ownerOnly() ? db.access : [], error: null };
    if (name === "owner_make_code") {
      if (!ownerOnly()) return fail("Only the local owner account can make access codes.");
      const code = Array.from(
        { length: 16 },
        () => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[Math.floor(Math.random() * 36)],
      ).join("");
      db.access.push({
        id: makeId(),
        label: String(args.p_label || "").slice(0, 80),
        code,
        status: "pending",
        created_at: now.toISOString(),
      });
      return success(code);
    }
    if (name === "owner_access_update") {
      if (!ownerOnly()) return fail("Only the local owner account can manage access codes.");
      const item = db.access.find((access) => access.id === args.p_id);
      if (!item) return fail("Access request not found.");
      if (args.p_action === "delete")
        db.access = db.access.filter((access) => access.id !== item.id);
      else item.status = args.p_action === "revoke" ? "revoked" : "sent";
      return success(true);
    }
    if (name === "give_bonds") {
      if (!ownerOnly()) return fail("Only the local owner account can give Picklecoins.");
      walletFor(args.target, db).bonds += Math.trunc(+args.amount || 0);
      return success(true);
    }
    if (name === "set_bonds") {
      if (!ownerOnly()) return fail("Only the local owner account can set Picklecoins.");
      const amount = Math.trunc(+args.amount);
      if (!Number.isFinite(amount) || amount < 0) return fail("Enter a whole number, 0 or more.");
      walletFor(args.target, db).bonds = amount;
      return success(true);
    }
    if (name === "admin_ban") {
      if (!ownerOnly()) return fail("Only the local owner account can manage bans.");
      db.bans = db.bans.filter((ban) => ban.uid !== args.target);
      if (args.do_ban) db.bans.push({ uid: args.target });
      return success(true);
    }
    if (name === "admin_delete_user") {
      if (!ownerOnly()) return fail("Only the local owner account can delete accounts.");
      const target = args.target;
      db.profiles = db.profiles.filter((row) => row.id !== target);
      db.accounts = db.accounts.filter((row) => row.id !== target);
      db.friendships = db.friendships.filter((row) => row.a !== target && row.b !== target);
      db.messages = db.messages.filter((row) => row.from_num !== target && row.to_num !== target);
      ["user_badges", "wallets", "bans", "bond_tx", "daily_rewards", "game_rewards"].forEach((table) => {
        db[table] = db[table].filter((row) => row.uid !== target);
      });
      return success(true);
    }
    if (name === "game_reward") {
      if (!profile) return fail("Sign in first.");
      const level = Math.trunc(+args.p_level);
      if (args.p_game === "pickle-hungry") {
        // Here p_level is the number of humans pickled since the last payout: 20 Picklecoins each.
        // A kill can't happen faster than every ~0.4s, so a batch is capped by the time since the last one.
        if (!(level >= 1 && level <= 100)) return fail("Invalid reward.");
        const last = db.game_rewards
          .filter((r) => r.uid === uid && r.game === args.p_game)
          .reduce((m, r) => Math.max(m, +r.at || 0), 0);
        const n = Math.min(level, last ? Math.floor((now.getTime() - last) / 400) : 25);
        if (n < 1) return { data: 0, error: null };
        db.game_rewards = db.game_rewards.filter((r) => !(r.uid === uid && r.game === args.p_game));
        db.game_rewards.push({ uid, game: args.p_game, level: n, at: now.getTime() });
        walletFor(uid, db).bonds += 20 * n;
        db.bond_tx.push({
          id: makeId(),
          uid,
          kind: "reward",
          amount: 20 * n,
          created_at: now.toISOString(),
          item_name: "Pickle Hungry · " + n + (n === 1 ? " human" : " humans"),
        });
        return success(20 * n);
      }
      if (args.p_game === "pickle-racers") {
        // Endless levels. Every race win pays 200, with a short cooldown between payouts.
        if (!(level >= 1 && level <= 1000000)) return fail("Invalid reward.");
        const last = db.game_rewards
          .filter((r) => r.uid === uid && r.game === args.p_game)
          .reduce((m, r) => Math.max(m, +r.at || 0), 0);
        if (now.getTime() - last < 30000) return { data: 0, error: null };
        db.game_rewards = db.game_rewards.filter((r) => !(r.uid === uid && r.game === args.p_game));
        db.game_rewards.push({ uid, game: args.p_game, level, at: now.getTime() });
        walletFor(uid, db).bonds += 200;
        db.bond_tx.push({
          id: makeId(),
          uid,
          kind: "reward",
          amount: 200,
          created_at: now.toISOString(),
          item_name: "Pickle Racers · Level " + level,
        });
        return success(200);
      }
      if (args.p_game !== "pickle-panic" || !(level >= 1 && level <= 5))
        return fail("Invalid reward.");
      if (db.game_rewards.some((r) => r.uid === uid && r.game === args.p_game && r.level === level))
        return { data: 0, error: null };
      db.game_rewards.push({ uid, game: args.p_game, level });
      walletFor(uid, db).bonds += 100;
      db.bond_tx.push({
        id: makeId(),
        uid,
        kind: "reward",
        amount: 100,
        created_at: now.toISOString(),
        item_name: "Pickle Panic · Level " + level,
      });
      return success(100);
    }
    if (name === "redeem_code") {
      if (!profile) return fail("Sign in to redeem a code.");
      const code = String(args.p_code || "").trim().toUpperCase();
      if (!code) return fail("Enter a code.");
      // only SHA-256 hashes live in this file, so the codes aren't readable in the page source
      const CODE_HASHES = {
        "f5527109eb72a520f88e9d4f40885bb2592e631c7fdeac3511abbb581fa820c0": "chime",
        "37e9150abe238c832396696d4379456d4053a6e3c6c993816dad25f3dc2ed03b": "cyan",
        "c51fd0b24b0e48c5db2cf05afebdb7fcc97ae5de5933841e0e0ed1f0f654cfc7": "firstcode",
        "47c1b7363fd8334a78dd65a45536195a3d6c6865a4f3f55f1c1c58aef0776c4e": "cobclan",
      };
      let digest = "";
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
        digest = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      } catch (e) {
        return fail("Codes need a secure (https or localhost) page.");
      }
      const skinKey = CODE_HASHES[digest];
      if (!skinKey) return fail("That code isn't valid.");
      const skin = (window.PP_SKINS || []).find((x) => x.id === skinKey);
      if (!skin) return fail("That reward is unavailable right now.");
      const owned = profile.owned || (profile.owned = []);
      const skinId = "pp-" + skin.id;
      if (owned.includes(skinId)) return fail("You already own " + skin.name + ".");
      owned.push(skinId);
      return success({ skin_id: skinId, skin_name: skin.name, rarity: skin.rarity || "secret" });
    }
    if (name === "claim_daily") {
      if (!profile) return fail("Sign in to claim a reward.");
      const day = now.toISOString().slice(0, 10),
        reward = [10, 20, 35, 60, 90, 140, 250];
      let daily = db.daily_rewards.find((row) => row.uid === uid);
      if (daily && String(daily.last_claim).slice(0, 10) >= day)
        return fail("Today's reward has already been claimed.");
      const nextDay =
        daily &&
        String(daily.last_claim).slice(0, 10) ===
          new Date(Date.now() - 86400000).toISOString().slice(0, 10)
          ? (+daily.day % 7) + 1
          : 1;
      const amount = reward[nextDay - 1];
      daily = { uid, day: nextDay, last_claim: day };
      putRow("daily_rewards", daily, db);
      walletFor(uid, db).bonds += amount;
      db.bond_tx.push({
        id: makeId(),
        uid,
        kind: "daily",
        amount,
        created_at: now.toISOString(),
        item_name: "Day " + nextDay,
      });
      return success(amount);
    }
    if (name === "charge_creation") {
      if (!profile) return fail("Sign in to upload items.");
      const fee = args.p_kind === "face" ? 50 : 200,
        wallet = walletFor(uid, db);
      if (wallet.bonds < fee) return fail("You do not have enough Picklecoins for the creation fee.");
      wallet.bonds -= fee;
      const id = makeId();
      db.pendingCreations = db.pendingCreations || [];
      db.pendingCreations.push({
        id,
        uid,
        fee,
        kind: args.p_kind,
        name: args.p_name,
        price: +args.p_price || 0,
      });
      const error = writeDb(db);
      return error ? { data: null, error } : { data: id, error: null };
    }
    if (name === "refund_creation") {
      const pending = (db.pendingCreations || []).find((item) => item.id === args.p_tx);
      if (pending) {
        walletFor(pending.uid, db).bonds += pending.fee;
        db.pendingCreations = db.pendingCreations.filter((item) => item.id !== pending.id);
      }
      return success(true);
    }
    if (name === "finish_creation") {
      const pending = (db.pendingCreations || []).find((item) => item.id === args.p_tx);
      if (!pending) return fail("Creation transaction not found.");
      db.bond_tx.push({
        id: makeId(),
        uid: pending.uid,
        kind: "creation",
        amount: -pending.fee,
        gross: pending.price,
        item_id: args.p_item,
        item_name: pending.name,
        other_name: pending.kind,
        created_at: now.toISOString(),
      });
      db.pendingCreations = db.pendingCreations.filter((item) => item.id !== pending.id);
      return success(true);
    }
    if (name === "buy_item") {
      if (!profile) return fail("Sign in to buy items.");
      const item = window.BOUNDED_ITEMS && window.BOUNDED_ITEMS[args.p_item];
      if (!item) return fail("Item not found.");
      if (item.cat === "skins") return fail("Skins can only be obtained from Pickle Jars.");
      const price = +item.price || 0,
        owned = profile.owned || [];
      if (owned.includes(args.p_item)) return { data: { name: item.name, price: 0 }, error: null };
      const wallet = walletFor(uid, db);
      if (wallet.bonds < price) return fail("You do not have enough Picklecoins.");
      wallet.bonds -= price;
      profile.owned = [...owned, args.p_item];
      const seller = db.profiles.find(
        (row) => row.username.toLowerCase() === String(item.by || "").toLowerCase(),
      );
      db.bond_tx.push({
        id: makeId(),
        uid,
        kind: "purchase",
        amount: -price,
        gross: price,
        item_id: args.p_item,
        item_name: item.name,
        other_name: item.by || "chime",
        created_at: now.toISOString(),
      });
      if (seller && seller.id !== uid && price)
        db.bond_tx.push({
          id: makeId(),
          uid: seller.id,
          kind: "sale",
          amount: Math.floor(price * 0.8),
          gross: price,
          item_id: args.p_item,
          item_name: item.name,
          other_name: profile.username,
          pending_until: new Date(Date.now() + 3600000).toISOString(),
          collected: false,
          created_at: now.toISOString(),
        });
      return success({ name: item.name, price });
    }
    if (name === "open_jar") {
      if (!profile) return fail("Sign in to open jars.");
      const jarId = args.p_jar;
      const item = window.BOUNDED_ITEMS && window.BOUNDED_ITEMS[jarId];
      if (!item || item.cat !== "jars") return fail("Jar not found.");
      const owned = profile.owned || [];
      if (!owned.includes(jarId)) return fail("You do not own this jar.");
      const tier = item.tier || "gold";
      const weights = (window.PP_JAR_WEIGHTS && window.PP_JAR_WEIGHTS[tier]) || {
        common: 50,
        rare: 30,
        epic: 15,
        legendary: 4,
        mythic: 1,
      };
      const skins = window.PP_SKINS || [];
      // Only skins the player does not already own
      const unowned = skins.filter((s) => !s.noJar && !owned.includes("pp-" + s.id));
      if (!unowned.length) {
        return fail("You already own every skin. Nothing left to get from jars.");
      }
      const byRarity = {};
      unowned.forEach((s) => {
        const r = s.rarity || "common";
        (byRarity[r] = byRarity[r] || []).push(s);
      });
      // Reroll rarities that have no unowned skins left
      const entries = Object.entries(weights).filter(([r]) => (byRarity[r] || []).length);
      const total = entries.reduce((sum, [, w]) => sum + w, 0) || 1;
      let roll = Math.random() * total;
      let chosenRarity = entries[0][0];
      for (const [r, w] of entries) {
        roll -= w;
        if (roll <= 0) {
          chosenRarity = r;
          break;
        }
      }
      const pool = byRarity[chosenRarity] || unowned;
      const skin = pool[Math.floor(Math.random() * pool.length)];
      const skinId = "pp-" + skin.id;
      profile.owned = owned.filter((id) => id !== jarId);
      if (!profile.owned.includes(skinId)) profile.owned.push(skinId);
      db.bond_tx.push({
        id: makeId(),
        uid,
        kind: "jar_open",
        amount: 0,
        gross: 0,
        item_id: jarId,
        item_name: item.name,
        other_name: skin.name,
        created_at: now.toISOString(),
      });
      return success({
        skin_id: skinId,
        skin_name: skin.name,
        rarity: skin.rarity || chosenRarity,
        jar: item.name,
      });
    }
    if (name === "collect_pending") {
      let collected = 0;
      db.bond_tx
        .filter(
          (row) =>
            row.uid === uid &&
            row.kind === "sale" &&
            !row.collected &&
            Date.parse(row.pending_until) <= Date.now(),
        )
        .forEach((row) => {
          row.collected = true;
          walletFor(uid, db).bonds += +row.amount || 0;
          collected++;
        });
      return success(collected);
    }

    return fail("This action is unavailable in local-only mode.");
  }

  const auth = {
    async getSession() {
      const uid = currentUid(),
        account = readDb().accounts.find((row) => row.id === uid);
      return {
        data: { session: account ? { user: { id: uid, email: account.email } } : null },
        error: null,
      };
    },
    async signInWithPassword({ email, password }) {
      const db = readDb(),
        account = db.accounts.find((row) => row.email === String(email).toLowerCase());
      if (!account || account.password !== (await passwordDigest(password, account.salt)))
        return resultError("Invalid login credentials.", "INVALID_CREDENTIALS");
      const error = setSession(account.id);
      return error
        ? { data: null, error }
        : {
            data: {
              user: { id: account.id, email: account.email },
              session: { user: { id: account.id, email: account.email } },
            },
            error: null,
          };
    },
    async signUp({ email, password }) {
      const db = readDb(),
        normalizedEmail = String(email).toLowerCase();
      if (db.accounts.some((row) => row.email === normalizedEmail))
        return resultError("User already registered.", "USER_EXISTS");
      const salt = randomSalt(),
        id = makeId();
      db.accounts.push({
        id,
        email: normalizedEmail,
        salt,
        password: await passwordDigest(password, salt),
      });
      const error = writeDb(db) || setSession(id);
      return error
        ? { data: null, error }
        : {
            data: {
              user: { id, email: normalizedEmail },
              session: { user: { id, email: normalizedEmail } },
            },
            error: null,
          };
    },
    async signOut() {
      return { error: setSession("") };
    },
    async updateUser(values) {
      const db = readDb(),
        account = db.accounts.find((row) => row.id === currentUid());
      if (!account) return resultError("No local account is signed in.");
      if (values.email) account.email = String(values.email).toLowerCase();
      if (values.password) {
        account.salt = randomSalt();
        account.password = await passwordDigest(values.password, account.salt);
      }
      const error = writeDb(db);
      return { data: error ? null : { user: { id: account.id, email: account.email } }, error };
    },
  };

  function localChannel() {
    const uid = currentUid(),
      account = readDb().accounts.find((row) => row.id === uid);
    let presence = {};
    return {
      on() {
        return this;
      },
      subscribe(callback) {
        setTimeout(() => {
          if (account) {
            presence = {
              [uid]: [
                {
                  n: (profileFor(uid) || {}).username || "You",
                  a: (profileFor(uid) || {}).avatar || {},
                },
              ],
            };
            callback("SUBSCRIBED");
          } else callback("CHANNEL_ERROR");
        }, 0);
        return this;
      },
      track() {
        return Promise.resolve("ok");
      },
      send() {
        return Promise.resolve({ status: "ok" });
      },
      presenceState() {
        return presence;
      },
    };
  }

  window.boundedLocalBackend = {
    auth,
    from(table) {
      return new LocalQuery(table);
    },
    rpc,
    channel() {
      return localChannel();
    },
    removeChannel() {
      return Promise.resolve("ok");
    },
  };
})();
