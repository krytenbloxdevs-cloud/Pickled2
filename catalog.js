const RARITY_ORDER = { common: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
const RARITY_LABEL = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
};
const RARITY_COLOR = {
  common: "#9e9e9e",
  rare: "#3498db",
  epic: "#9b59b6",
  legendary: "#f1c40f",
  mythic: "#e91e63",
};

const mkBase = () => [
  ...Object.entries(FACES)
    .filter(([k, f]) => !f.hidden)
    .map(([k, f], i) => ({
      id: k,
      n: f.n || (f.num ? 6000 + f.num : 5002 + i),
      name: f.name,
      cat: "faces",
      type: "Face",
      price: f.up ? +f.price || 0 : 0,
      t: f.num ? 100 + f.num : i + 1,
      desc: "A face for your avatar.",
      by: f.up ? f.by || "owen" : "chime",
    })),
  ...Object.entries(ACCDEF)
    .filter(([k]) => k[0] !== "_")
    .map(([k, d]) => ({
      id: k,
      n: 6000 + d.num,
      name: d.name,
      cat: "accessories",
      type: "Accessory",
      price: +d.price || 0,
      t: 100 + d.num,
      desc: "An accessory for your avatar.",
      by: d.by || "owen",
    })),
  ...(window.PP_SKINS || []).map((s, i) => ({
    id: "pp-" + s.id,
    n: 7001 + i,
    name: s.name,
    cat: "skins",
    type: "Skin",
    price: 0,
    buyable: false,
    rarity: s.rarity || "common",
    t: 200 + i,
    desc:
      "Recolor your character. Obtained from Pickle Jars. Equip it to change your 3D model colour in games and on your profile.",
    by: "chime",
    color: s.color,
  })),
  ...(window.PP_JARS || []).map((j, i) => ({
    id: j.id,
    n: 8001 + i,
    name: j.name,
    cat: "jars",
    type: "Jar",
    price: j.price,
    buyable: true,
    t: 300 + i,
    desc: j.desc,
    by: "chime",
    color: j.color,
    tier: j.tier,
  })),
];

let OV = J("bv_items", {}),
  OVLOCAL = true;

let ITEMS = [],
  ITEM = {};

function loadItems() {
  const ov = OV;
  ITEMS = mkBase().map((i) => ({ ...i, ...(ov[i.id] || {}) }));
  ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
  window.BOUNDED_ITEMS = ITEM;
}

loadItems();

const CATS = [
  ["all", "All items", "grid"],
  ["accessories", "Accessories", "gem"],
  ["faces", "Faces", "smile"],
  ["jars", "Pickle Jars", "box"],
];

const catList = (editor) => {
  // Catalog never lists skins (jar-only). Avatar editor still needs a Skins tab for owned skins.
  const base = editor
    ? [
        ...CATS.filter(([k]) => k !== "jars"),
        ["skins", "Skins", "shirt"],
      ]
    : CATS;
  return base.filter(
    ([k]) =>
      (k !== "accessories" || ITEMS.some((i) => i.cat === "accessories")) &&
      (k !== "skins" || ITEMS.some((i) => i.cat === "skins")) &&
      (k !== "jars" || ITEMS.some((i) => i.cat === "jars")),
  );
};

const CAT = { cat: "all", q: "", sort: "new", own: false };

// The default face comes with every account.
const owned = (u, id) => id === "none" || (u.owned || []).includes(id);

const isOn = (a, i) =>
  i.cat === "faces"
    ? a.face === i.id
    : i.cat === "skins"
      ? a.skin === i.id
      : i.cat === "jars"
        ? false
        : (a.acc || []).includes(i.id);

const RIG = {
  torso: "#6a9a3a",
  legL: "#4f7a2b",
  legR: "#4f7a2b",
};

// Skins are previewed with the real 3D pickle model, not a flat drawing.
const thumb = (i, m) =>
  i.cat === "skins"
    ? snap(
        { ...RIG, torso: i.color, legL: shade(i.color, -0.22), legR: shade(i.color, -0.22), face: "none" },
        m === "itemL" ? "skinL" : "skin",
      )
    : i.cat === "jars"
      ? (typeof snapJar === "function" ? snapJar(i.tier || "gold", m === "itemL") : "")
      : i.cat === "accessories"
        ? accThumb(i.id, m || "item")
        : snap({ ...RIG, face: i.id }, m || "item");

const tile = (i) =>
  `<div class="tile" style="background:var(--tile) url(${thumb(i)}) center/cover"></div>`;

function applySkinColors(a, color) {
  if (!color) return a;
  a.torso = color;
  a.legL = a.legR = (typeof isRainbow === "function" && isRainbow(color)) ? "rainbow" : shade(color, -0.22);
  return a;
}

function toggleItem(a, id) {
  const i = ITEM[id];
  if (!i) return;
  if (i.cat === "faces") a.face = id;
  else if (i.cat === "skins") {
    if (a.skin === id) {
      a.skin = "";
      a.torso = DEF.torso;
      a.legL = DEF.legL;
      a.legR = DEF.legR;
    } else {
      a.skin = id;
      applySkinColors(a, i.color);
    }
  } else {
    const s = a.acc || [];
    a.acc = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
  }
}

function buildItems(u) {
  const a = av(u.avatar),
    w = ITEMS.filter((i) => isOn(a, i)),
    bi = ($("bondsIc") || {}).src;
  $("pItemsN").textContent = w.length;
  $("pItems").innerHTML = w.length
    ? w
        .map(
          (i) =>
            `<div class="card2 item" data-ig="${i.n}">${tile(i)}<div class="nm">${esc(i.name)}</div><div class="pf-pr">${i.price ? (bi ? `<img src="${bi}" alt="">` : "") + i.price : "Free"}</div></div>`,
        )
        .join("")
    : '<p class="muted">Not wearing any items yet.</p>';
  $("pItems").scrollLeft = 0;
}

$("pMore").onclick = () => {
  const o = $("pBio").classList.toggle("open");
  $("pMore").textContent = o ? "less" : "more";
};

$("pfNext").onclick = () => $("pItems").scrollBy({ left: 320, behavior: "smooth" });

function renderCatalog() {
  const u = users()[session()];
  if (canUpload(u)) {
    $("badgeBox").classList.toggle("hidden", !isOwner(u));
    if (isOwner(u)) renderBList();
    renderFList();
    renderAList();
  }
  if (CAT.cat === "skins") CAT.cat = "all";
  $("ccats").innerHTML = catList().map(
    ([k, l, e]) =>
      `<button class="${CAT.cat === k ? "on" : ""}" data-cat="${k}">${ic(e)}${l}</button>`,
  ).join("");
  const L = ITEMS.filter(
    (i) =>
      i.cat !== "skins" && // skins only come from jars — never listed in catalog
      (CAT.cat === "all" || i.cat === CAT.cat) &&
      i.name.toLowerCase().includes(CAT.q) &&
      (!CAT.own || owned(u, i.id)) &&
      (!i.hidden || isStaff(u)),
  );
  L.sort(
    CAT.sort === "az"
      ? (a, b) => a.name.localeCompare(b.name)
      : CAT.sort === "pl"
        ? (a, b) => a.price - b.price
        : CAT.sort === "ph"
          ? (a, b) => b.price - a.price
          : (a, b) => b.t - a.t,
  );
  $("cgrid").innerHTML = L.length
    ? L.map((i) => {
        let sub = "";
        if (i.cat === "skins") {
          const r = i.rarity || "common";
          sub = owned(u, i.id)
            ? `Owned · <span style="color:${RARITY_COLOR[r]}">${RARITY_LABEL[r]}</span>`
            : `<span style="color:${RARITY_COLOR[r]}">${RARITY_LABEL[r]}</span> · Jar only`;
        } else if (i.cat === "jars") {
          sub = owned(u, i.id) ? "Owned · Open to claim" : bn(i.price);
        } else {
          sub = owned(u, i.id) ? "Owned" : i.price ? bn(i.price) : "Free";
        }
        return `<div class="card2 item" data-ig="${i.n}">${tile(i)}<div class="nm">${i.name}</div><div class="muted">${sub}</div></div>`;
      }).join("")
    : '<p class="muted">No items found.</p>';
}

$("cq").oninput = (e) => {
  CAT.q = e.target.value.toLowerCase();
  renderCatalog();
};

$("csort").onchange = (e) => {
  CAT.sort = e.target.value;
  renderCatalog();
};

$("cown").onchange = (e) => {
  CAT.own = e.target.checked;
  renderCatalog();
};

$("ccats").onclick = (e) => {
  const b = e.target.closest("[data-cat]");
  if (b) {
    CAT.cat = b.dataset.cat;
    renderCatalog();
  }
};

let IV = null,
  tryOn = false,
  curItem = null;

function renderItem(id) {
  curItem = ITEMS.find((i) => String(i.n) === id);
  if (!curItem || (curItem.hidden && !isStaff(users()[session()]))) {
    go("catalog");
    return;
  }
  tryOn = false;
  paintItem();
}

function paintItem() {
  const it = curItem,
    u = users()[session()],
    own = owned(u, it.id),
    on = isOn(av(u.avatar), it),
    face = it.cat === "faces";
  $("iname").textContent = it.name;
  {
    const by = (users()[it.by || "chime"] || {}).name || it.by || "Chime";
    $("iby").textContent = by;
    $("iby").dataset.go = by;
    $("ibyb").innerHTML = crown(by);
  }
  $("idesc").textContent = it.desc;
  $("itype").textContent = it.type;
  if (it.cat === "skins") {
    const r = it.rarity || "common";
    $("iprice").innerHTML = `<span style="color:${RARITY_COLOR[r] || "#999"}">${RARITY_LABEL[r] || r}</span>`;
  } else {
    $("iprice").innerHTML = it.price ? bn(it.price) : "Free";
  }
  paintBuy(it, own, on, face);
  const oddsBtn = $("iodds");
  if (oddsBtn) oddsBtn.classList.toggle("hidden", it.cat !== "jars");
  $("itry").textContent = tryOn ? "View item" : "Try On";
  $("itry").classList.toggle("hidden", it.cat === "jars");
  $("iadm").classList.toggle("hidden", !isAdmin(u));
  $("iEdit").classList.toggle("hidden", !isStaff(u));
  if (isAdmin(u)) {
    $("ien").value = it.name;
    $("ied").value = it.desc;
    $("iep").value = it.price;
    $("iet").value = it.type;
    $("ieh").checked = !!it.hidden;
  }

  // Jars: always show live 3D model preview (not the flat avatar try-on).
  if (it.cat === "jars") {
    if (typeof hideJarPreview === "function") hideJarPreview();
    $("iimg").classList.add("hidden");
    $("ilive").classList.remove("hidden");
    if (typeof showJarPreview === "function") {
      try {
        showJarPreview($("ilive"), it.tier || "gold");
      } catch (e) {
        console.error(e);
      }
    } else {
      // Fallback to snapshot when available
      const url = typeof snapJar === "function" ? snapJar(it.tier || "gold", true) : "";
      $("iimg").style.background = url
        ? `var(--tile) url(${url}) center/contain no-repeat`
        : "var(--tile)";
      $("iimg").classList.remove("hidden");
      $("ilive").classList.add("hidden");
    }
  } else {
    if (typeof hideJarPreview === "function") hideJarPreview();
    $("iimg").style.background = `var(--tile) url(${thumb(it, "itemL")}) center/contain no-repeat`;
    $("iimg").classList.toggle("hidden", tryOn);
    $("ilive").classList.toggle("hidden", !tryOn);
    if (tryOn)
      try {
        if (!IV)
          IV = createViewer(
            $("ilive"),
            420,
            440,
            () =>
              !$("v-item").classList.contains("hidden") &&
              !$("app").classList.contains("hidden") &&
              !$("ilive").classList.contains("hidden"),
            false,
          );
        const a = { ...av(u.avatar) };
        if (face) a.face = it.id;
        else if (it.cat === "skins") {
          a.skin = it.id;
          applySkinColors(a, it.color);
        } else if (it.cat === "accessories")
          a.acc = [...(a.acc || []).filter((x) => x !== it.id), it.id];
        IV.set(a);
        IV.start();
      } catch (e) {}
  }
}

$("itry").onclick = () => {
  tryOn = !tryOn;
  paintItem();
};

function pickRandomSkinFromJar(tier) {
  const weights = (window.PP_JAR_WEIGHTS && window.PP_JAR_WEIGHTS[tier]) || {
    common: 50,
    rare: 30,
    epic: 15,
    legendary: 4,
    mythic: 1,
  };
  const skins = window.PP_SKINS || [];
  const byRarity = {};
  skins.forEach((s) => {
    const r = s.rarity || "common";
    (byRarity[r] = byRarity[r] || []).push(s);
  });
  const entries = Object.entries(weights).filter(([r]) => (byRarity[r] || []).length);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  let chosenRarity = entries[0][0];
  for (const [r, w] of entries) {
    roll -= w;
    if (roll <= 0) {
      chosenRarity = r;
      break;
    }
  }
  const pool = byRarity[chosenRarity] || skins;
  return pool[Math.floor(Math.random() * pool.length)];
}


function jarOddsHtml(tier) {
  const weights = (window.PP_JAR_WEIGHTS && window.PP_JAR_WEIGHTS[tier]) || {
    common: 50, rare: 30, epic: 15, legendary: 4, mythic: 1,
  };
  const skins = (window.PP_SKINS || []).filter((s) => !s.noJar);
  const byRarity = {};
  skins.forEach((s) => {
    const r = s.rarity || "common";
    (byRarity[r] = byRarity[r] || []).push(s);
  });
  const order = ["common", "rare", "epic", "legendary", "mythic", "secret"];
  const entries = order
    .filter((r) => weights[r] != null && (byRarity[r] || []).length)
    .map((r) => [r, +weights[r]]);
  const total = entries.reduce((s, [, w]) => s + w, 0) || 1;

  let html = '<p class="muted" style="margin:0 0 12px">Chance to roll each rarity, then a random skin of that rarity.</p>';
  html += '<div style="display:flex;flex-direction:column;gap:12px;max-height:55vh;overflow:auto;text-align:left">';
  entries.forEach(([r, w]) => {
    const pct = ((w / total) * 100).toFixed(1);
    const col = (typeof RARITY_COLOR !== "undefined" && RARITY_COLOR[r]) || "#999";
    const label = (typeof RARITY_LABEL !== "undefined" && RARITY_LABEL[r]) || r;
    const pool = byRarity[r] || [];
    const each = pool.length ? (100 / pool.length).toFixed(1) : "0";
    html += `<div style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--tile)">`;
    html += `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">`;
    html += `<b style="color:${col}">${label}</b><span style="font-weight:800">${pct}%</span>`;
    html += `</div>`;
    html += `<div class="muted" style="font-size:12px;margin-bottom:6px">${pool.length} skin${pool.length===1?"":"s"} · ~${each}% each if this rarity hits</div>`;
    html += `<div style="display:flex;flex-wrap:wrap;gap:6px">`;
    pool.forEach((s) => {
      const swatch = s.swatch
        ? s.swatch
        : s.color === "rainbow" || s.gradient
        ? "linear-gradient(90deg,#ff0000,#ff7a00,#ffee00,#00e676,#00bcd4,#2979ff,#7c4dff,#e040fb)"
        : (s.color || "#6a9a3a");
      html += `<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:999px;background:var(--surface);border:1px solid var(--border);font-size:12px">`;
      html += `<span style="width:12px;height:12px;border-radius:50%;background:${swatch};flex-shrink:0;border:1px solid rgba(0,0,0,.15)"></span>${esc(s.name)}</span>`;
    });
    html += `</div></div>`;
  });
  html += "</div>";
  return html;
}

function showJarOdds(it) {
  if (!it || it.cat !== "jars") return;
  const tier = it.tier || "gold";
  modal(
    (it.name || "Jar") + " — drop rates",
    jarOddsHtml(tier),
    "Close",
    () => {},
  );
  // Hide cancel if present for a simple close dialog
  try {
    const no = $("mno");
    if (no) no.classList.add("hidden");
  } catch (e) {}
}

if ($("iodds")) {
  $("iodds").onclick = () => {
    if (curItem && curItem.cat === "jars") showJarOdds(curItem);
  };
}


async function openOwnedJar(it, B) {
  if (B) B.disabled = true;
  const r = await sb.rpc("open_jar", { p_jar: it.id });
  if (r.error) {
    toast(niceErr(r.error));
    await refreshData();
    paintItem();
    return null;
  }
  await refreshData();
  const d = r.data || {};
  const skinName = d.skin_name || "a skin";
  const rarity = d.rarity || "common";
  const skinId = d.skin_id || "";
  const skinItem = (typeof ITEM !== "undefined" && ITEM[skinId]) || {};
  const skinColor = skinItem.color || "#6a9a3a";
  if (typeof playJarOpenAnimation === "function") {
    await playJarOpenAnimation({
      tier: it.tier || "gold",
      color: skinColor,
      name: skinName,
      rarity,
      skinId: (skinId || "").replace(/^pp-/, ""),
    });
  }
  toast(`Opened ${it.name}! You got ${skinName}${rarity ? ` (${rarity})` : ""}`);
  paintItem();
  return d;
}

$("ibtn").onclick = async () => {
  const B = $("ibtn"),
    it = curItem;
  let u = users()[session()];
  if (!u || !it || B.disabled) return;
  const had = owned(u, it.id);

  // Already owned jar (legacy): still allow open
  if (it.cat === "jars" && had) {
    await openOwnedJar(it, B);
    return;
  }

  if (!had) {
    if (it.cat === "skins") {
      toast("Skins can only be obtained from Pickle Jars");
      return;
    }
    if ((+it.price || 0) > (+BONDS || 0)) return toast("You don't have enough Picklecoins");
    B.disabled = true;
    const r = await sb.rpc("buy_item", { p_item: it.id });
    if (r.error) {
      toast(niceErr(r.error));
      await refreshData();
      return paintItem();
    }
    await refreshData();
    const d = r.data || {};
    // Jars open immediately after purchase — no separate Open click
    if (it.cat === "jars") {
      toast(
        d.price
          ? `Bought ${d.name || it.name} for ${d.price.toLocaleString()} Picklecoins — opening…`
          : `Got ${d.name || it.name} — opening…`,
      );
      await openOwnedJar(it, B);
      return;
    }
    toast(
      d.price
        ? `Bought ${d.name || it.name} for ${d.price.toLocaleString()} Picklecoins`
        : `Got ${d.name || it.name}`,
    );
  }
  const all = users();
  u = all[session()];
  if (!u) return;
  if (it.cat === "jars") {
    paintItem();
    return;
  }
  const c = av(u.avatar);
  if (it.cat === "faces") c.face = it.id;
  else if (it.cat === "skins") {
    if (had && c.skin === it.id) {
      c.skin = "";
      c.torso = DEF.torso;
      c.legL = DEF.legL;
      c.legR = DEF.legR;
    } else {
      c.skin = it.id;
      applySkinColors(c, it.color);
    }
  } else if (it.cat === "accessories") {
    const s = c.acc || [];
    c.acc = had && s.includes(it.id) ? s.filter((x) => x !== it.id) : [...s, it.id];
  }
  u.avatar = c;
  SNAP.clear();
  saveUsers(all);
  pfp($("mePfp"), u.name);
  paintItem();
};

let CPANE = null;

function showCpane(k) {
  CPANE = k || null;
  $("chub").classList.toggle("hidden", !!CPANE);
  if (CPANE !== "games") GDRAFT = null;
  if (CPANE !== "items" && MID) closeMI();
  ["face", "acc", "own", "games", "items"].forEach((x) =>
    $("cp-" + x).classList.toggle("hidden", x !== CPANE),
  );
  if (CPANE === "games") renderGames();
  if (CPANE === "items") renderMI();
  if (CPANE === "acc" && AV && PG)
    try {
      AV.start();
    } catch (e) {}
}

function renderCreate(u) {
  const ow = isOwner(u),
    st = isStaff(u);
  $("crGames").classList.toggle("hidden", !st);
  $("crItems").classList.toggle("hidden", !st);
  if ((CPANE === "games" || CPANE === "items") && !st) CPANE = null;
  const ow0 = ow;
  $("crOwn").classList.toggle("hidden", !ow);
  if (CPANE === "own" && !ow) CPANE = null;
  $("badgeBox").classList.toggle("hidden", !ow);
  if (ow) {
    renderBList();
    accPoll(true);
  }
  renderFList();
  renderAList();
  showCpane(CPANE);
  updFees();
}

$("crBtn").onclick = () => go("create");

$("v-create").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cr]");
  if (b && !b.disabled) showCpane(b.dataset.cr);
});

$("catBtn").onclick = () => go("catalog");

$("homeBtn").onclick = () => go("home");

$("profBtn").onclick = () => $("me").onclick();

let ICAT = "all";

function renderItems() {
  const u = users()[session()],
    q = ($("itemQ").value || "").toLowerCase();
  // Avatar editor only lists wearable categories (no jars) and only items you own.
  $("itemCats").innerHTML = catList(true)
    .filter(([k]) => k !== "jars")
    .map(([k, l]) => chip(k, k === ICAT, "icat", l))
    .join("");
  if (ICAT === "jars") ICAT = "all";
  const L = ITEMS.filter(
    (i) =>
      i.cat !== "jars" &&
      (ICAT === "all" || i.cat === ICAT) &&
      i.name.toLowerCase().includes(q) &&
      owned(u, i.id) &&
      (!i.hidden || isStaff(u)),
  );
  $("itemGrid").innerHTML = L.length
    ? L.map((i) => {
        const on = isOn(ED, i),
          faceOnly = i.cat === "faces";
        return `<div class="card2 item">${tile(i)}<div class="nm">${esc(i.name)}</div>${
          on && faceOnly
            ? '<button class="ghost" disabled>Equipped</button>'
            : `<button class="${on ? "ghost" : "primary"}" data-item="${i.id}">${on ? "Unequip" : "Equip"}</button>`
        }</div>`;
      }).join("")
    : '<p class="muted">No owned items yet. Open Pickle Jars or visit the Catalog to get some.</p>';
}

$("itemQ").oninput = renderItems;

function renderHome(cur) {
  renderGameGrid(cur);
  drawAv($("hAv"), cur.avatar, cur.name);
  $("hAv").style.background = "none";
  const all = users(),
    fr = (cur.friends || []).map((k) => all[k]).filter(Boolean);
  $("hFrN").textContent = fr.length;
  $("hFr").innerHTML = fr.length
    ? fr
        .slice(0, 8)
        .map(
          (u) =>
            `<div class="ftile" data-go="${u.name}"><div class="pfp sq" data-pf="${u.name}"></div>${u.name}${crown(u.name)}</div>`,
        )
        .join("") +
      (fr.length > 8
        ? `<div class="ftile" data-go2="friends"><div class="pfp sq" style="background:var(--surface)">+${fr.length - 8}</div>View all</div>`
        : "")
    : '<p class="muted">No friends yet. Find people on the Players page!</p>';
  hydrate($("hFr"));
}

$("plBtn").onclick = () => go("players");

$("frBtn").onclick = () => go("friends");

const rel = (c, k) =>
  (c.friends || []).includes(k)
    ? "friend"
    : (c.out || []).includes(k)
      ? "sent"
      : (c.inn || []).includes(k)
        ? "got"
        : "none";

function actBtns(cur, k) {
  const r = rel(cur, k),
    b = (t, a, c) => `<button class="${c}" data-fa="${a}" data-t="${k}">${t}</button>`;
  return r === "friend"
    ? b("Remove Friend", "remove", "ghost danger")
    : r === "sent"
      ? b("Cancel Request", "cancel", "ghost")
      : r === "got"
        ? b("Accept", "accept", "primary") + b("Decline", "decline", "ghost")
        : b("Add Friend", "add", "primary");
}

function prow(u, cur) {
  const me = u.name.toLowerCase() === cur.name.toLowerCase();
  return `<div class="prow" data-go="${u.name}"><div class="pfp sm" data-pf="${u.name}"></div><div class="pn"><b>${u.name}${crown(u.name)}${me ? " (you)" : ""}</b><span class="muted">ID #${u.id}</span></div>${me ? "" : actBtns(cur, u.name.toLowerCase())}</div>`;
}

const hydrate = (el) => el.querySelectorAll("[data-pf]").forEach((p) => pfp(p, p.dataset.pf));

function renderPlayers(cur) {
  const all = Object.values(users())
    .filter((u) => !hid(cur, u))
    .sort((a, b) => a.id - b.id);
  $("pcount").textContent = all.length + (all.length === 1 ? " player" : " players");
  $("plist").innerHTML = all.map((u) => prow(u, cur)).join("");
  hydrate($("plist"));
}

function renderFriends(cur) {
  const all = users(),
    inn = (cur.inn || []).map((k) => all[k]).filter(Boolean),
    fr = (cur.friends || []).map((k) => all[k]).filter(Boolean);
  $("freqWrap").classList.toggle("hidden", !inn.length);
  $("freq").innerHTML = inn.map((u) => prow(u, cur)).join("");
  $("flist").innerHTML = fr.length
    ? fr.map((u) => prow(u, cur)).join("")
    : '<p class="muted">No friends yet. Find people on the Players page!</p>';
  hydrate($("freq"));
  hydrate($("flist"));
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-fa]");
  if (b) {
    friendAct(b.dataset.fa, b.dataset.t);
    return;
  }
  const ii = e.target.closest("[data-ig]");
  if (ii) {
    go("item-" + ii.dataset.ig);
    return;
  }
  const g = e.target.closest("[data-go2]");
  if (g) {
    go(g.dataset.go2);
    return;
  }
  const r = e.target.closest("[data-go]");
  if (r) {
    const t = users()[r.dataset.go.toLowerCase()];
    if (t) go("player/" + t.id);
    return;
  }
  const ch = e.target.closest("[data-chat]");
  if (ch) {
    go("chat-" + ch.dataset.chat);
    return;
  }
  const bl = e.target.closest("[data-blk]");
  if (bl) {
    blockDlg(bl.dataset.blk);
    return;
  }
  const rp = e.target.closest("[data-rep]");
  if (rp) {
    reportDlg(rp.dataset.rep);
    return;
  }
  const o1 = e.target.closest("[data-obadges]");
  if (o1) {
    badgeDlg(o1.dataset.obadges);
    return;
  }
  const o2 = e.target.closest("[data-obonds]");
  if (o2) {
    bondsDlg(o2.dataset.obonds);
    return;
  }
  const o3 = e.target.closest("[data-oban]");
  if (o3) {
    banDlg(o3.dataset.oban, o3.dataset.on === "1");
    return;
  }
  const o4 = e.target.closest("[data-odel]");
  if (o4) {
    delDlg(o4.dataset.odel);
    return;
  }
  const ub = e.target.closest("[data-unb]");
  if (ub) {
    const a = users(),
      me = a[session()];
    me.blocked = (me.blocked || []).filter((x) => x !== ub.dataset.unb);
    saveUsers(a);
    renderSettings(me);
    return;
  }
  const ad = e.target.closest("[data-adm]");
  if (ad) adminAct(ad.dataset.adm, ad.dataset.k);
});
