const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const store = require("./store");

const db = store.db;

const { PP_SKINS, PP_JARS, PP_JAR_WEIGHTS } = (() => {
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", "skins.js"), "utf8"), sandbox);
    return {
      PP_SKINS: sandbox.window.PP_SKINS || [],
      PP_JARS: sandbox.window.PP_JARS || [],
      PP_JAR_WEIGHTS: sandbox.window.PP_JAR_WEIGHTS || {},
    };
  } catch (error) {
    return { PP_SKINS: [], PP_JARS: [], PP_JAR_WEIGHTS: {} };
  }
})();
const FEE = { face: { fee: 50, min: 10 }, accessory: { fee: 200, min: 50 } };
const MAXP = 1000000;
const BADGES = ["verified", "admin", "moderator", "contributor", "content_creator"];
const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL = /^([A-Za-z0-9_]{3,20})@boundedgames\.com$/i;
const DAILY = [10, 20, 35, 60, 90, 140, 250];

const ok = (data, extra) => ({ data, error: null, ...extra });
// Redeemable codes (server-side only, so they are not visible in the browser source).
// To add a code: CODE: { skin: "<skin id from js/skins.js>" }
const CODE_REWARDS = {
  CHIME: { skin: "chime" },
  CYAN: { skin: "cyan" },
  TESTCODE: { skin: "firstcode" },
  SUB2COBCLAN: { skin: "cobclan" },
};
const fail = (message, code) => ({ data: null, error: { message, code: code || "ERROR" } });
const eq = (a, b) => (a == null || b == null ? a === b : String(a) === String(b));
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

const CHAT = [];
let chatSeq = 0,
  chatEpoch = 0;

const hits = new Map();
function tooMany(key, max, windowMs) {
  const t = Date.now();
  const list = (hits.get(key) || []).filter((x) => t - x < windowMs);
  hits.set(key, list);
  return list.length >= max;
}
function hit(key) {
  const list = hits.get(key) || [];
  list.push(Date.now());
  hits.set(key, list);
}
setInterval(() => {
  const t = Date.now();
  for (const [key, list] of hits) {
    const kept = list.filter((x) => t - x < 3600000);
    if (kept.length) hits.set(key, kept);
    else hits.delete(key);
  }
}, 600000).unref();

const digest = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.pbkdf2(password, Buffer.from(salt, "hex"), 120000, 32, "sha256", (error, key) =>
      error ? reject(error) : resolve(key.toString("hex")),
    ),
  );

const same = (a, b) => {
  const x = Buffer.from(String(a)),
    y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function context(token) {
  const session = token && db.sessions[token];
  const account = session ? db.accounts.find((row) => row.id === session.uid) : null;
  const profile = account ? db.profiles.find((row) => row.id === account.id) || null : null;
  return {
    token,
    account,
    profile,
    uid: account ? account.id : "",
    banned: !!(account && db.bans.some((row) => row.uid === account.id)),
  };
}

const isOwner = (ctx) => !!(ctx.profile && ctx.profile.local_owner);
const badgesOf = (uid) => db.user_badges.filter((row) => row.uid === uid).map((row) => row.badge);
const isStaff = (ctx) => isOwner(ctx) || (!!ctx.uid && badgesOf(ctx.uid).includes("admin"));
const canUpload = (ctx) =>
  isOwner(ctx) ||
  (!!ctx.uid && badgesOf(ctx.uid).some((badge) => badge === "contributor" || badge === "admin"));
const myLc = (ctx) => (ctx.profile ? ctx.profile.lc : "");

function newSession(uid) {
  const token = crypto.randomBytes(32).toString("hex");
  db.sessions[token] = { uid, created: Date.now() };
  return token;
}

function dropSessions(uid) {
  for (const token in db.sessions) if (db.sessions[token].uid === uid) delete db.sessions[token];
}

async function auth(op, body, ctx, ip) {
  if (op === "session") {
    return {
      result: ok({
        session: ctx.uid ? { user: { id: ctx.uid, email: ctx.account.email } } : null,
      }),
    };
  }
  if (op === "signOut") {
    if (ctx.token) delete db.sessions[ctx.token];
    store.save();
    return { result: { error: null }, token: null };
  }
  if (op === "signUp") {
    const email = String(body.email || "").toLowerCase(),
      password = String(body.password || "");
    if (!EMAIL.test(email)) return { result: fail("Invalid username.", "INVALID") };
    if (password.length < 6 || password.length > 200)
      return { result: fail("Password must be at least 6 characters.", "INVALID") };
    if (tooMany("signup:" + ip, 10, 3600000))
      return { result: fail("Too many sign ups from this connection. Try again later.", "429") };
    if (db.accounts.some((row) => row.email === email))
      return { result: fail("User already registered.", "USER_EXISTS") };
    hit("signup:" + ip);
    const salt = crypto.randomBytes(16).toString("hex"),
      id = uuid();
    db.accounts.push({ id, email, salt, password: await digest(password, salt) });
    const token = newSession(id);
    store.save();
    return {
      result: ok({ user: { id, email }, session: { user: { id, email } } }),
      token,
    };
  }
  if (op === "signIn") {
    const email = String(body.email || "").toLowerCase(),
      key = "login:" + ip + ":" + email;
    if (tooMany(key, 8, 600000))
      return { result: fail("Too many attempts. Try again in a few minutes.", "429") };
    const account = db.accounts.find((row) => row.email === email);
    if (
      !account ||
      !same(account.password, await digest(String(body.password || ""), account.salt))
    ) {
      hit(key);
      return { result: fail("Invalid login credentials.", "INVALID_CREDENTIALS") };
    }
    const token = newSession(account.id);
    store.save();
    return {
      result: ok({
        user: { id: account.id, email },
        session: { user: { id: account.id, email } },
      }),
      token,
    };
  }
  if (op === "updateUser") {
    if (!ctx.uid) return { result: fail("Not signed in.", "401") };
    const values = body || {};
    if (values.email) {
      const email = String(values.email).toLowerCase();
      if (!EMAIL.test(email)) return { result: fail("Invalid username.", "INVALID") };
      if (db.accounts.some((row) => row.email === email && row.id !== ctx.uid))
        return { result: fail("That username is already taken.", "USER_EXISTS") };
      ctx.account.email = email;
    }
    if (values.password) {
      const password = String(values.password);
      if (password.length < 6 || password.length > 200)
        return { result: fail("Password must be at least 6 characters.", "INVALID") };
      ctx.account.salt = crypto.randomBytes(16).toString("hex");
      ctx.account.password = await digest(password, ctx.account.salt);
    }
    store.save();
    return { result: ok({ user: { id: ctx.uid, email: ctx.account.email } }) };
  }
  return { result: fail("Unknown action.", "404") };
}

const testFilter = (filter, row) => {
  if (filter.t === "eq") return eq(row[filter.f], filter.v);
  if (filter.t === "in")
    return Array.isArray(filter.v) && filter.v.some((value) => eq(row[filter.f], value));
  if (filter.t === "or")
    return (filter.groups || []).some((group) =>
      group.every(([field, value]) => eq(row[field], value)),
    );
  return false;
};

const READ = {
  profiles: () => () => true,
  faces: () => () => true,
  games: () => () => true,
  item_overrides: () => () => true,
  friendships: (ctx) => (ctx.uid ? () => true : null),
  user_badges: (ctx) => (ctx.uid ? () => true : null),
  wallets: (ctx) => (ctx.uid ? (row) => isOwner(ctx) || row.uid === ctx.uid : null),
  bans: (ctx) => (ctx.uid ? (row) => isOwner(ctx) || row.uid === ctx.uid : null),
  bond_tx: (ctx) => (ctx.uid ? (row) => row.uid === ctx.uid : null),
  daily_rewards: (ctx) => (ctx.uid ? (row) => row.uid === ctx.uid : null),
  messages: (ctx) =>
    ctx.profile
      ? (row) => row.from_num === ctx.profile.num || row.to_num === ctx.profile.num
      : null,
};

const PUBLIC_PROFILE = ["id", "username", "lc", "num"];

function project(rows, cols) {
  if (!cols || cols === "*") return rows;
  const fields = String(cols)
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean);
  return rows.map((row) => Object.fromEntries(fields.map((field) => [field, row[field]])));
}

const nextNum = () => Math.max(0, ...db.profiles.map((row) => +row.num || 0)) + 1;
const nextFace = () => Math.max(0, ...db.faces.map((row) => +row.id || 0)) + 1;
const first = (payload) => (Array.isArray(payload) ? payload[0] : payload);
const rowsOf = (payload) => (Array.isArray(payload) ? payload : [payload]).filter(Boolean);
const nameTaken = (name, except) =>
  db.profiles.some(
    (row) =>
      row.id !== except && String(row.lc || row.username).toLowerCase() === name.toLowerCase(),
  );

function writeProfiles(ctx, q, match) {
  if (!ctx.uid) return fail("Sign in first.", "401");
  if (q.action === "insert") {
    const r = first(q.payload) || {};
    if (r.id !== ctx.uid) return fail("Not allowed.", "403");
    if (ctx.profile) return fail("Profile already exists.", "23505");
    const name = String(r.username || "");
    if (!USERNAME.test(name)) return fail("Invalid username.", "INVALID");
    const em = EMAIL.exec(ctx.account.email);
    if (!em || em[1].toLowerCase() !== name.toLowerCase())
      return fail("Username doesn't match the account.", "403");
    if (nameTaken(name, ctx.uid)) return fail("That username is already taken.", "23505");
    const row = {
      id: ctx.uid,
      username: name,
      lc: name.toLowerCase(),
      num: nextNum(),
      bio: "",
      avatar: {},
      owned: [],
      blocked: [],
      created_at: now(),
      local_owner: false,
    };
    db.profiles.push(row);
    ctx.profile = row;
    return { rows: [row] };
  }
  if (q.action === "update") {
    const rows = db.profiles.filter((row) => row.id === ctx.uid && match(row));
    const p = q.payload || {};
    const patch = {};
    if ("bio" in p) {
      if (typeof p.bio !== "string" || p.bio.length > 2000)
        return fail("Bio is too long.", "INVALID");
      patch.bio = p.bio;
    }
    if ("avatar" in p) {
      if (!p.avatar || typeof p.avatar !== "object" || JSON.stringify(p.avatar).length > 30000)
        return fail("Invalid avatar.", "INVALID");
      patch.avatar = p.avatar;
    }
    if ("blocked" in p) {
      if (
        !Array.isArray(p.blocked) ||
        p.blocked.length > 500 ||
        p.blocked.some((x) => typeof x !== "string" || x.length > 40)
      )
        return fail("Invalid block list.", "INVALID");
      patch.blocked = p.blocked;
    }
    if ("username" in p) {
      const name = String(p.username || "");
      if (!USERNAME.test(name)) return fail("Invalid username.", "INVALID");
      if (nameTaken(name, ctx.uid)) return fail("That username is already taken.", "23505");
      patch.username = name;
      patch.lc = name.toLowerCase();
    }
    rows.forEach((row) => Object.assign(row, patch));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

function writeFriendships(ctx, q, match) {
  if (!ctx.profile) return fail("Sign in first.", "401");
  const me = myLc(ctx);
  if (q.action === "insert") {
    const r = first(q.payload) || {};
    const other = String(r.b || "").toLowerCase();
    if (String(r.a || "").toLowerCase() !== me || other === me) return fail("Not allowed.", "403");
    if (!db.profiles.some((row) => row.lc === other)) return fail("No such player.", "INVALID");
    if (
      db.friendships.some(
        (row) => (row.a === me && row.b === other) || (row.a === other && row.b === me),
      )
    )
      return fail("Already requested.", "23505");
    const row = { a: me, b: other, ok: false };
    db.friendships.push(row);
    return { rows: [row] };
  }
  if (q.action === "update") {
    const rows = db.friendships.filter((row) => row.b === me && !row.ok && match(row));
    rows.forEach((row) => (row.ok = true));
    return { rows };
  }
  if (q.action === "delete") {
    const rows = db.friendships.filter((row) => (row.a === me || row.b === me) && match(row));
    db.friendships = db.friendships.filter((row) => !rows.includes(row));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

function writeMessages(ctx, q) {
  if (!ctx.profile) return fail("Sign in first.", "401");
  if (q.action !== "insert") return fail("Not allowed.", "403");
  const r = first(q.payload) || {};
  const target = db.profiles.find((row) => row.num === r.to_num);
  if (r.from_num !== ctx.profile.num || !target) return fail("Not allowed.", "403");
  const me = myLc(ctx);
  if (
    !db.friendships.some(
      (row) =>
        row.ok && ((row.a === me && row.b === target.lc) || (row.a === target.lc && row.b === me)),
    )
  )
    return fail("You can only message friends.", "403");
  const body = String(r.body || "").slice(0, 300);
  if (!body.trim()) return fail("Empty message.", "INVALID");
  const row = { id: uuid(), from_num: r.from_num, to_num: r.to_num, body, t: now() };
  db.messages.push(row);
  return { rows: [row] };
}

function writeFaces(ctx, q, match) {
  if (!ctx.uid) return fail("Sign in first.", "401");
  if (q.action === "insert") {
    if (!canUpload(ctx)) return fail("You can't upload items.", "403");
    const r = first(q.payload) || {};
    const name = String(r.name || "").trim();
    const data = String(r.data || "");
    const glb = data.startsWith("glb1:");
    if (!name || name.length > 40) return fail("Invalid name.", "INVALID");
    if (
      glb
        ? data.length > 3000000
        : !/^data:image\/(png|webp|jpeg);base64,/.test(data) || data.length > 1500000
    )
      return fail("Invalid or too large file.", "INVALID");
    const pending = db.pendingCreations.find(
      (item) => item.uid === ctx.uid && !item.faceId && item.kind === (glb ? "accessory" : "face"),
    );
    if (!pending) return fail("Pay the creation fee first.", "403");
    const row = {
      id: nextFace(),
      name,
      data,
      price: 0,
      uploader: ctx.profile.username,
    };
    pending.faceId = row.id;
    db.faces.push(row);
    return { rows: [row] };
  }
  if (q.action === "delete") {
    const rows = db.faces.filter(
      (row) => match(row) && (isOwner(ctx) || String(row.uploader).toLowerCase() === myLc(ctx)),
    );
    db.faces = db.faces.filter((row) => !rows.includes(row));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

function writeBadges(ctx, q, match) {
  if (!isOwner(ctx)) return fail("Only owners can manage badges.", "403");
  if (q.action === "upsert") {
    const rows = [];
    for (const r of rowsOf(q.payload)) {
      if (!BADGES.includes(r.badge) || !db.profiles.some((row) => row.id === r.uid))
        return fail("Invalid badge.", "INVALID");
      if (!db.user_badges.some((row) => row.uid === r.uid && row.badge === r.badge))
        db.user_badges.push({ uid: r.uid, badge: r.badge });
      rows.push({ uid: r.uid, badge: r.badge });
    }
    return { rows };
  }
  if (q.action === "delete") {
    const rows = db.user_badges.filter(match);
    db.user_badges = db.user_badges.filter((row) => !rows.includes(row));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

const pickText = (value, max) => (value == null ? value : String(value).slice(0, max));

function writeGames(ctx, q, match) {
  if (!isStaff(ctx)) return fail("Only staff can do that.", "403");
  if (q.action === "upsert") {
    const rows = [];
    for (const r of rowsOf(q.payload)) {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(r.id || "")))
        return fail("Invalid game id.", "INVALID");
      const patch = {
        id: String(r.id),
        name: pickText(r.name, 40),
        descr: pickText(r.descr, 1000),
        icon: pickText(r.icon, 700000),
        thumb: pickText(r.thumb, 700000),
        owner: pickText(r.owner, 40),
        genre: pickText(r.genre, 24),
        max_players: Math.max(0, Math.min(500, Math.trunc(+r.max_players) || 0)),
        tags: pickText(r.tags, 80),
        is_public: r.is_public !== false,
        play_enabled: r.play_enabled !== false,
        updated_by: ctx.profile.username,
        updated_at: now(),
      };
      const at = db.games.findIndex((row) => row.id === patch.id);
      if (at >= 0) db.games[at] = { ...db.games[at], ...patch };
      else db.games.push(patch);
      rows.push(patch);
    }
    return { rows };
  }
  if (q.action === "delete") {
    const rows = db.games.filter(match);
    db.games = db.games.filter((row) => !rows.includes(row));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

function writeOverrides(ctx, q, match) {
  if (!isStaff(ctx)) return fail("Only staff can do that.", "403");
  if (q.action === "upsert") {
    const rows = [];
    for (const r of rowsOf(q.payload)) {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(r.id || "")))
        return fail("Invalid item id.", "INVALID");
      const price = r.price == null ? null : Math.trunc(+r.price);
      if (price != null && !(price >= 0 && price <= MAXP)) return fail("Invalid price.", "INVALID");
      const patch = {
        id: String(r.id),
        name: pickText(r.name, 60),
        descr: pickText(r.descr, 1000),
        price,
        type: pickText(r.type, 30),
        hidden: !!r.hidden,
        owner: pickText(r.owner, 40),
        look: r.look == null ? null : pickText(r.look, 60000),
        updated_by: ctx.profile.username,
        updated_at: now(),
      };
      const at = db.item_overrides.findIndex((row) => row.id === patch.id);
      if (at >= 0) db.item_overrides[at] = { ...db.item_overrides[at], ...patch };
      else db.item_overrides.push(patch);
      rows.push(patch);
    }
    return { rows };
  }
  if (q.action === "delete") {
    const rows = db.item_overrides.filter(match);
    db.item_overrides = db.item_overrides.filter((row) => !rows.includes(row));
    return { rows };
  }
  return fail("Not allowed.", "403");
}

const WRITE = {
  profiles: writeProfiles,
  friendships: writeFriendships,
  messages: writeMessages,
  faces: writeFaces,
  user_badges: writeBadges,
  games: writeGames,
  item_overrides: writeOverrides,
};

function query(ctx, q) {
  q = q || {};
  const table = q.table;
  if (!READ[table]) return fail("Unknown table.", "42P01");
  if (ctx.banned && !(table === "bans" && q.action === "select"))
    return fail("Your account has been banned.", "403");
  const filters = Array.isArray(q.filters) ? q.filters : [];
  const match = (row) => filters.every((filter) => testFilter(filter, row));
  let out = [];
  if (q.action === "select" || !q.action) {
    const pred = READ[table](ctx);
    if (!pred) return fail("Sign in first.", "401");
    out = db[table].filter((row) => pred(row) && match(row));
    (Array.isArray(q.sorts) ? q.sorts : []).forEach((sort) =>
      out.sort((left, right) => {
        const a = left[sort.field],
          b = right[sort.field];
        const order = a == null ? (b == null ? 0 : -1) : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0;
        return sort.ascending === false ? -order : order;
      }),
    );
    if (q.limit != null) out = out.slice(0, Math.max(0, +q.limit || 0));
    out = project(out, !ctx.uid && table === "profiles" ? PUBLIC_PROFILE.join(",") : q.cols);
    q = { ...q, returning: true };
  } else {
    const handler = WRITE[table];
    if (!handler) return fail("Not allowed.", "403");
    const result = handler(ctx, q, match);
    if (result.error) return result;
    store.save();
    out = project(result.rows || [], q.cols);
  }
  if (!q.returning) return { data: null, error: null, count: out.length };
  if (q.single === "single") {
    if (out.length !== 1)
      return fail(
        out.length ? "Expected one row, got multiple rows." : "No rows found.",
        "PGRST116",
      );
    return ok(out[0]);
  }
  if (q.single === "maybe") {
    if (out.length > 1) return fail("Expected at most one row.", "PGRST116");
    return ok(out[0] || null);
  }
  return { data: out, error: null, count: out.length };
}

function itemFor(id) {
  const sk = /^pp-(.+)$/.exec(String(id));
  if (sk) {
    const skin = PP_SKINS.find((s) => s.id === sk[1]);
    if (!skin) return null;
    const ov = db.item_overrides.find((item) => item.id === id) || {};
    return {
      name: ov.name || skin.name,
      price: 0,
      by: ov.owner || "chime",
      cat: "skins",
      rarity: skin.rarity || "common",
      color: skin.color,
    };
  }
  const jar = PP_JARS.find((j) => j.id === id);
  if (jar) {
    const ov = db.item_overrides.find((item) => item.id === id) || {};
    return {
      name: ov.name || jar.name,
      price: ov.price != null ? +ov.price || 0 : jar.price,
      by: ov.owner || "chime",
      cat: "jars",
      tier: jar.tier,
    };
  }
  const m = /^([ug])(\d+)$/.exec(String(id));
  if (!m) return null;
  const row = db.faces.find((face) => String(face.id) === m[2]);
  if (!row) return null;
  if ((m[1] === "g") !== String(row.data || "").startsWith("glb1:")) return null;
  const ov = db.item_overrides.find((item) => item.id === id) || {};
  return {
    name: ov.name || row.name,
    price: ov.price != null ? +ov.price || 0 : +row.price || 0,
    by: ov.owner || row.uploader || "owen",
  };
}

function walletFor(uid) {
  let wallet = db.wallets.find((row) => row.uid === uid);
  if (!wallet) {
    wallet = { uid, bonds: 0 };
    db.wallets.push(wallet);
  }
  return wallet;
}

function rpc(ctx, name, args) {
  args = args || {};
  const profile = ctx.profile,
    uid = ctx.uid,
    date = new Date();
  const done = (data) => {
    store.save();
    return ok(data);
  };
  if (ctx.banned) return fail("Your account has been banned.", "403");
  const ownerOnly = () => isOwner(ctx);

  if (name === "check_access") return ok(true);
  if (name === "request_access") {
    if (tooMany("access:" + (args.p_device || ""), 5, 3600000))
      return fail("Too many requests.", "429");
    hit("access:" + (args.p_device || ""));
    const request = {
      id: uuid(),
      label: String(args.p_label || "").slice(0, 80),
      code: "",
      status: "pending",
      created_at: now(),
      device: args.p_device,
    };
    db.access.push(request);
    return done(request.id);
  }
  if (name === "redeem_access_code") {
    const code = String(args.p_code || "")
      .replace(/-/g, "")
      .toUpperCase();
    const access = db.access.find(
      (item) => item.code && item.code === code && ["pending", "sent"].includes(item.status),
    );
    if (!access) return ok(false);
    access.status = "used";
    access.device = args.p_device;
    return done(true);
  }
  if (name === "owner_list_access") return ok(ownerOnly() ? db.access : []);
  if (name === "owner_make_code") {
    if (!ownerOnly()) return fail("Only owners can make access codes.", "403");
    const code = Array.from(
      { length: 16 },
      () => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[crypto.randomInt(36)],
    ).join("");
    db.access.push({
      id: uuid(),
      label: String(args.p_label || "").slice(0, 80),
      code,
      status: "pending",
      created_at: now(),
    });
    return done(code);
  }
  if (name === "owner_access_update") {
    if (!ownerOnly()) return fail("Only owners can manage access codes.", "403");
    const item = db.access.find((access) => access.id === args.p_id);
    if (!item) return fail("Access request not found.");
    if (args.p_action === "delete") db.access = db.access.filter((access) => access.id !== item.id);
    else item.status = args.p_action === "revoke" ? "revoked" : "sent";
    return done(true);
  }
  if (name === "give_bonds" || name === "set_bonds") {
    if (!ownerOnly()) return fail("Only owners can change Picklecoins.", "403");
    if (!db.profiles.some((row) => row.id === args.target)) return fail("No such player.");
    const amount = Math.trunc(+args.amount);
    if (!Number.isFinite(amount) || Math.abs(amount) > 1e9) return fail("Invalid amount.");
    const wallet = walletFor(args.target);
    if (name === "set_bonds") {
      if (amount < 0) return fail("Enter a whole number, 0 or more.");
      wallet.bonds = amount;
    } else wallet.bonds += amount;
    return done(true);
  }
  if (name === "admin_ban") {
    if (!ownerOnly()) return fail("Only owners can manage bans.", "403");
    db.bans = db.bans.filter((ban) => ban.uid !== args.target);
    if (args.do_ban) {
      db.bans.push({ uid: args.target });
    }
    return done(true);
  }
  if (name === "admin_delete_user") {
    if (!ownerOnly()) return fail("Only owners can delete accounts.", "403");
    const target = args.target,
      victim = db.profiles.find((row) => row.id === target);
    if (target === uid) return fail("You can't delete your own account here.");
    if (victim && victim.local_owner) return fail("Owner accounts can't be deleted here.");
    db.profiles = db.profiles.filter((row) => row.id !== target);
    db.accounts = db.accounts.filter((row) => row.id !== target);
    if (victim) {
      db.friendships = db.friendships.filter((row) => row.a !== victim.lc && row.b !== victim.lc);
      db.messages = db.messages.filter(
        (row) => row.from_num !== victim.num && row.to_num !== victim.num,
      );
    }
    ["user_badges", "wallets", "bans", "bond_tx", "daily_rewards", "game_rewards"].forEach((table) => {
      db[table] = db[table].filter((row) => row.uid !== target);
    });
    dropSessions(target);
    return done(true);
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
      const n = Math.min(level, last ? Math.floor((Date.now() - last) / 400) : 25);
      if (n < 1) return ok(0);
      db.game_rewards = db.game_rewards.filter((r) => !(r.uid === uid && r.game === args.p_game));
      db.game_rewards.push({ uid, game: args.p_game, level: n, at: Date.now() });
      walletFor(uid).bonds += 20 * n;
      db.bond_tx.push({
        id: uuid(),
        uid,
        kind: "reward",
        amount: 20 * n,
        created_at: now(),
        item_name: "Pickle Hungry · " + n + (n === 1 ? " human" : " humans"),
      });
      return done(20 * n);
    }
    if (args.p_game === "pickle-racers") {
      // Endless levels. Every race win pays 200, with a short cooldown between payouts.
      if (!(level >= 1 && level <= 1000000)) return fail("Invalid reward.");
      const last = db.game_rewards
        .filter((r) => r.uid === uid && r.game === args.p_game)
        .reduce((m, r) => Math.max(m, +r.at || 0), 0);
      if (Date.now() - last < 30000) return ok(0);
      db.game_rewards = db.game_rewards.filter((r) => !(r.uid === uid && r.game === args.p_game));
      db.game_rewards.push({ uid, game: args.p_game, level, at: Date.now() });
      walletFor(uid).bonds += 200;
      db.bond_tx.push({
        id: uuid(),
        uid,
        kind: "reward",
        amount: 200,
        created_at: now(),
        item_name: "Pickle Racers · Level " + level,
      });
      return done(200);
    }
    if (args.p_game !== "pickle-panic" || !(level >= 1 && level <= 5)) return fail("Invalid reward.");
    if (db.game_rewards.some((r) => r.uid === uid && r.game === args.p_game && r.level === level))
      return ok(0);
    db.game_rewards.push({ uid, game: args.p_game, level });
    walletFor(uid).bonds += 100;
    db.bond_tx.push({
      id: uuid(),
      uid,
      kind: "reward",
      amount: 100,
      created_at: now(),
      item_name: "Pickle Panic · Level " + level,
    });
    return done(100);
  }
  if (name === "redeem_code") {
    if (!profile) return fail("Sign in to redeem a code.");
    // light brute-force guard: 8 wrong guesses per 10 minutes per account
    const recent = (profile.code_fails || []).filter((t) => t > Date.now() - 600000);
    if (recent.length >= 8) return fail("Too many attempts. Try again in a few minutes.");
    const code = String(args.p_code || "").trim().toUpperCase();
    if (!code) return fail("Enter a code.");
    const reward = CODE_REWARDS[code];
    if (!reward) {
      recent.push(Date.now());
      profile.code_fails = recent;
      return fail("That code isn't valid.");
    }
    const skin = PP_SKINS.find((x) => x.id === reward.skin);
    if (!skin) return fail("That reward is unavailable right now.");
    const owned = profile.owned || (profile.owned = []);
    const skinId = "pp-" + skin.id;
    if (owned.includes(skinId)) return fail("You already own " + skin.name + ".");
    owned.push(skinId);
    return done({ skin_id: skinId, skin_name: skin.name, rarity: skin.rarity || "secret" });
  }
  if (name === "claim_daily") {
    if (!profile) return fail("Sign in to claim a reward.");
    const day = date.toISOString().slice(0, 10);
    let daily = db.daily_rewards.find((row) => row.uid === uid);
    if (daily && String(daily.last_claim).slice(0, 10) >= day)
      return fail("Today's reward has already been claimed.");
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextDay =
      daily && String(daily.last_claim).slice(0, 10) === yesterday ? (+daily.day % 7) + 1 : 1;
    const amount = DAILY[nextDay - 1];
    if (daily) Object.assign(daily, { day: nextDay, last_claim: day });
    else db.daily_rewards.push({ uid, day: nextDay, last_claim: day });
    walletFor(uid).bonds += amount;
    db.bond_tx.push({
      id: uuid(),
      uid,
      kind: "daily",
      amount,
      created_at: now(),
      item_name: "Day " + nextDay,
    });
    return done(amount);
  }
  if (name === "charge_creation") {
    if (!profile) return fail("Sign in to upload items.");
    if (!canUpload(ctx)) return fail("You can't upload items.", "403");
    const kind = args.p_kind,
      F = FEE[kind],
      price = Math.trunc(+args.p_price);
    if (!F) return fail("Invalid item type.");
    if (!(price >= F.min && price <= MAXP)) return fail("Invalid price.");
    const wallet = walletFor(uid);
    if (wallet.bonds < F.fee) return fail("You do not have enough Picklecoins for the creation fee.");
    wallet.bonds -= F.fee;
    const id = uuid();
    db.pendingCreations.push({
      id,
      uid,
      fee: F.fee,
      kind,
      name: String(args.p_name || "").slice(0, 60),
      price,
    });
    return done(id);
  }
  if (name === "refund_creation") {
    const pending = db.pendingCreations.find((item) => item.id === args.p_tx && item.uid === uid);
    if (pending) {
      walletFor(pending.uid).bonds += pending.fee;
      db.pendingCreations = db.pendingCreations.filter((item) => item.id !== pending.id);
    }
    return done(true);
  }
  if (name === "finish_creation") {
    const pending = db.pendingCreations.find((item) => item.id === args.p_tx && item.uid === uid);
    if (!pending) return fail("Creation transaction not found.");
    const face = db.faces.find((row) => row.id === pending.faceId);
    if (!face) return fail("Uploaded item not found.");
    face.price = pending.price;
    db.bond_tx.push({
      id: uuid(),
      uid,
      kind: "creation",
      amount: -pending.fee,
      gross: pending.price,
      item_id: args.p_item,
      item_name: pending.name,
      other_name: pending.kind,
      created_at: now(),
    });
    db.pendingCreations = db.pendingCreations.filter((item) => item.id !== pending.id);
    return done(true);
  }
  if (name === "buy_item") {
    if (!profile) return fail("Sign in to buy items.");
    const item = itemFor(args.p_item);
    if (!item) return fail("Item not found.");
    if (item.cat === "skins") return fail("Skins can only be obtained from Pickle Jars.");
    const price = item.price,
      owned = profile.owned || [];
    if (owned.includes(args.p_item)) return ok({ name: item.name, price: 0 });
    const wallet = walletFor(uid);
    if (wallet.bonds < price) return fail("You do not have enough Picklecoins.");
    wallet.bonds -= price;
    profile.owned = [...owned, args.p_item];
    const seller = db.profiles.find(
      (row) => String(row.username).toLowerCase() === String(item.by || "").toLowerCase(),
    );
    db.bond_tx.push({
      id: uuid(),
      uid,
      kind: "purchase",
      amount: -price,
      gross: price,
      item_id: args.p_item,
      item_name: item.name,
      other_name: item.by || "chime",
      created_at: now(),
    });
    if (seller && seller.id !== uid && price)
      db.bond_tx.push({
        id: uuid(),
        uid: seller.id,
        kind: "sale",
        amount: Math.floor(price * 0.8),
        gross: price,
        item_id: args.p_item,
        item_name: item.name,
        other_name: profile.username,
        pending_until: new Date(Date.now() + 3600000).toISOString(),
        collected: false,
        created_at: now(),
      });
    return done({ name: item.name, price });
  }
  if (name === "open_jar") {
    if (!profile) return fail("Sign in to open jars.");
    const jarId = args.p_jar;
    const item = itemFor(jarId);
    if (!item || item.cat !== "jars") return fail("Jar not found.");
    const owned = profile.owned || [];
    if (!owned.includes(jarId)) return fail("You do not own this jar.");
    const tier = item.tier || "gold";
    const weights = PP_JAR_WEIGHTS[tier] || {
      common: 50,
      rare: 30,
      epic: 15,
      legendary: 4,
      mythic: 1,
    };
    const unowned = PP_SKINS.filter((s) => !s.noJar && !owned.includes("pp-" + s.id));
    if (!unowned.length) {
      return fail("You already own every skin. Nothing left to get from jars.");
    }
    const byRarity = {};
    unowned.forEach((s) => {
      const r = s.rarity || "common";
      (byRarity[r] = byRarity[r] || []).push(s);
    });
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
      id: uuid(),
      uid,
      kind: "jar_open",
      amount: 0,
      gross: 0,
      item_id: jarId,
      item_name: item.name,
      other_name: skin.name,
      created_at: now(),
    });
    return done({
      skin_id: skinId,
      skin_name: skin.name,
      rarity: skin.rarity || chosenRarity,
      jar: item.name,
    });
  }
  if (name === "collect_pending") {
    if (!profile) return fail("Sign in first.");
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
        walletFor(uid).bonds += +row.amount || 0;
        collected++;
      });
    return done(collected);
  }
  if (name === "game_chat_send") {
    if (!profile) return fail("Sign in first.", "401");
    const text = String(args.p_text || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, 200);
    if (!text) return fail("Empty message.", "INVALID");
    if (tooMany("chat:" + uid, 5, 5000)) return fail("You're chatting too fast.", "429");
    hit("chat:" + uid);
    const row = { id: ++chatSeq, name: profile.username, num: profile.num, text, t: Date.now() };
    CHAT.push(row);
    if (CHAT.length > 100) CHAT.shift();
    return ok(row);
  }
  if (name === "game_chat_since") {
    if (!profile) return fail("Sign in first.", "401");
    const since = +args.p_since || 0;
    return ok({
      last: chatSeq,
      epoch: chatEpoch,
      rows: since > chatSeq ? CHAT.slice(-30) : CHAT.filter((r) => r.id > since),
    });
  }
  if (name === "game_chat_clear") {
    if (!ownerOnly()) return fail("Only owners can clear the chat for everyone.", "403");
    CHAT.length = 0;
    chatEpoch++;
    return ok(true);
  }
  return fail("Unknown action.", "404");
}

module.exports = { context, auth, query, rpc };
