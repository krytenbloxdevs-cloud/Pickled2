document.documentElement.style.setProperty("--bondimg", 'url("' + BADGE_IMG.bonds + '")');

const bn = (n) => `<span class="bn" title="Picklecoins">${(+n || 0).toLocaleString()}</span>`;

const FEE = { face: { fee: 50, min: 10 }, accessory: { fee: 200, min: 50 } },
  MAXP = 1000000;

const DAILY_R = [10, 20, 35, 60, 90, 140, 250];

let TX = [],
  DAILY = null,
  ECO = true,
  DOK = true,
  PEND = [],
  COLLECTING = false,
  NEXTC = 0,
  DSHOWN = false;

const TIMER =
  '<svg class="timer" viewBox="0 0 24 24" aria-label="Pending"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>';

const utcDay = () => new Date().toISOString().slice(0, 10);

const nextMidnight = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

const bondsVisible = () =>
  !$("v-bonds").classList.contains("hidden") && !$("app").classList.contains("hidden");

function niceErr(e) {
  return (e && e.message) || "Something went wrong.";
}

function fmtLeft(ms) {
  ms = Math.max(0, ms);
  const s = Math.floor(ms / 1000),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    c = s % 60;
  return h
    ? `${h}h ${String(m).padStart(2, "0")}m`
    : m
      ? `${m}m ${String(c).padStart(2, "0")}s`
      : `${c}s`;
}

function resetEco() {
  TX = [];
  DAILY = null;
  PEND = [];
  DSHOWN = false;
  ECO = true;
  DOK = true;
  $("bondsPill").classList.remove("gift");
}

function paintBuy(it, own, on, face) {
  const B = $("ibtn"),
    bal = +BONDS || 0,
    pr = +it.price || 0,
    exclusive = face || it.cat === "skins",
    isJar = it.cat === "jars",
    isSkin = it.cat === "skins";
  if (isSkin && !own) {
    // Skins cannot be bought directly — only from jars.
    B.innerHTML = "Jar only";
    B.disabled = true;
    const r = it.rarity || "common";
    const rColor = (typeof RARITY_COLOR !== "undefined" && RARITY_COLOR[r]) || "#999";
    const rLabel = (typeof RARITY_LABEL !== "undefined" && RARITY_LABEL[r]) || r;
    $("ibal").innerHTML = `Rarity: <span style="color:${rColor}">${rLabel}</span> · Obtain from Pickle Jars`;
    return;
  }
  if (!own) {
    const short = pr > bal;
    if (isJar) {
      B.innerHTML = short ? "Not enough Picklecoins" : pr ? `Buy & Open · ${bn(pr)}` : "Get & Open";
      B.disabled = short;
      $("ibal").innerHTML = pr
        ? `Your balance: ${bn(bal)}` + (short ? ` · you need ${bn(pr - bal)} more` : " · opens instantly for a skin you don't own")
        : "Opens instantly for a skin you don't own";
    } else {
      B.innerHTML = short ? "Not enough Picklecoins" : pr ? `Buy for ${bn(pr)}` : "Get";
      B.disabled = short;
      $("ibal").innerHTML = pr
        ? `Your balance: ${bn(bal)}` + (short ? ` · you need ${bn(pr - bal)} more` : "")
        : "";
    }
  } else if (isJar) {
    B.textContent = "Open Jar";
    B.disabled = false;
    $("ibal").textContent = "Open for a random skin you don't already own.";
  } else {
    // Faces stay equipped (always one face); skins can be unequipped back to default.
    B.textContent = on
      ? it.cat === "skins"
        ? "Unequip"
        : exclusive
          ? "Equipped"
          : "Unequip"
      : "Equip";
    B.disabled = on && face;
    $("ibal").textContent =
      it.cat === "skins"
        ? on
          ? "This skin is applied to your character model."
          : "Equip to recolor your 3D character in games and on your profile."
        : "";
  }
}

const cPrice = (k) => Math.trunc(+$(k === "face" ? "fPrice" : "aPrice").value);

function createOk(k) {
  const F = FEE[k],
    p = cPrice(k);
  return p >= F.min && p <= MAXP && (+BONDS || 0) >= F.fee;
}

function createErr(k, p) {
  const F = FEE[k];
  if (!(p >= F.min)) return `The minimum price for a ${k} is ${F.min} Picklecoins.`;
  if (p > MAXP) return `The maximum price is ${MAXP.toLocaleString()} Picklecoins.`;
  if ((+BONDS || 0) < F.fee) return `You need ${F.fee} Picklecoins to make a ${k}.`;
  return "";
}

function updFees() {
  [
    ["face", "fFee"],
    ["accessory", "aFee"],
  ].forEach(([k, id]) => {
    const el = $(id);
    if (!el) return;
    const F = FEE[k],
      p = cPrice(k) || 0,
      bal = +BONDS || 0;
    el.innerHTML =
      `Making a ${k} costs ${bn(F.fee)} · minimum price ${bn(F.min)}.` +
      (p >= F.min
        ? ` You earn ${bn(Math.floor((p * 80) / 100))} per sale (20% tax), paid out 1 hour after the sale.`
        : "") +
      `<br>Your balance: ${bn(bal)}` +
      (bal < F.fee ? ` <span class="bad">· you need ${bn(F.fee - bal)} more</span>` : "");
  });
}

async function createItem(kind, price, name, row) {
  const c = await sb.rpc("charge_creation", { p_kind: kind, p_price: price, p_name: name });
  if (c.error) return { err: niceErr(c.error) };
  const tx = c.data,
    undo = async (why) => {
      await sb.rpc("refund_creation", { p_tx: tx });
      return { err: why + " Your Picklecoins were refunded." };
    };
  const r = await sb.from("faces").insert(row).select("id").single();
  if (r.error || !r.data)
    return undo("Upload failed: " + ((r.error && r.error.message) || "no id returned") + ".");
  const id = (kind === "face" ? "u" : "g") + r.data.id,
    f = await sb.rpc("finish_creation", { p_tx: tx, p_item: id });
  if (f.error) {
    await sb.from("faces").delete().eq("id", r.data.id);
    return undo("Couldn't finish: " + f.error.message + ".");
  }
  return { ok: true, id };
}

async function loadEco() {
  const me = users()[session()];
  if (!me) return;
  const [t, d] = await Promise.all([
    sb
      .from("bond_tx")
      .select("*")
      .eq("uid", me.uid)
      .order("created_at", { ascending: false })
      .limit(300),
    sb.from("daily_rewards").select("*").eq("uid", me.uid).maybeSingle(),
  ]);
  ECO = !t.error;
  if (!t.error) {
    TX = t.data || [];
    PEND = TX.filter((x) => x.kind === "sale" && !x.collected);
  }
  DOK = !d.error;
  if (!d.error) DAILY = d.data || null;
  updGift();
}

function bondsChanged() {
  const u = users()[session()],
    it = typeof curItem !== "undefined" && curItem;
  if (it && u && !$("v-item").classList.contains("hidden"))
    paintBuy(it, owned(u, it.id), isOn(av(u.avatar), it), it.cat === "faces");
  updFees();
  if (typeof PF !== "undefined") {
    updUp();
    updA();
  }
  if (bondsVisible()) paintBonds();
}

function dailyState() {
  const d = DAILY,
    t = utcDay();
  if (!d || !d.last_claim) return { done: 0, next: 1, can: true };
  if (String(d.last_claim) >= t)
    return { done: d.day, next: d.day >= 7 ? 1 : d.day + 1, can: false };
  return d.day >= 7 ? { done: 0, next: 1, can: true } : { done: d.day, next: d.day + 1, can: true };
}

const updGift = () => $("bondsPill").classList.toggle("gift", !!ME && DOK && dailyState().can);

async function collectNow() {
  if (COLLECTING) return;
  COLLECTING = true;
  NEXTC = Date.now() + 6000;
  try {
    const r = await sb.rpc("collect_pending");
    if (!r.error) {
      if ((+r.data || 0) > 0) await refreshData();
      await loadEco();
      if (bondsVisible()) paintBonds();
    }
  } catch (e) {
  } finally {
    COLLECTING = false;
  }
}

async function ecoPoll() {
  const me = ME && CACHE[ME];
  if (!me) return;
  const r = await sb
    .from("bond_tx")
    .select("id,amount,pending_until")
    .eq("uid", me.uid)
    .eq("kind", "sale")
    .eq("collected", false);
  if (r.error) return;
  const before = PEND.length;
  PEND = (r.data || []).map((x) => ({ ...x, kind: "sale", collected: false }));
  if (PEND.some((x) => Date.parse(x.pending_until) <= Date.now())) return collectNow();
  if (PEND.length > before && !bondsVisible())
    toast("Someone bought your item! The payout arrives in 1 hour.");
  if (bondsVisible() && PEND.length !== before) {
    await loadEco();
    paintBonds();
  }
  updGift();
}

setInterval(() => {
  if (!ME || document.hidden) return;
  const now = Date.now();
  document.querySelectorAll("#v-bonds [data-until]").forEach((el) => {
    const l = Date.parse(el.dataset.until) - now;
    el.textContent = l > 0 ? fmtLeft(l) : "paying out…";
  });
  const dc = $("dCount");
  if (dc) {
    const l = nextMidnight() - now;
    if (l <= 0) {
      paintBonds();
      updGift();
    } else dc.textContent = fmtLeft(l);
  }
  if (PEND.some((x) => Date.parse(x.pending_until) <= now) && now > NEXTC) collectNow();
}, 1000);

const dstripHTML = (st) =>
  `<div class="dstrip">${DAILY_R.map((a, i) => {
    const d = i + 1,
      c = d <= st.done ? "done" : st.can && d === st.next ? "next" : "";
    return `<div class="dday ${c}${d === 7 ? " big" : ""}"><small>Day ${d}</small>${bn(a)}</div>`;
  }).join("")}</div>`;

async function claimDaily(btn, errEl) {
  btn.disabled = true;
  const r = await sb.rpc("claim_daily");
  if (r.error) {
    const m = niceErr(r.error);
    if (errEl) errEl.textContent = m;
    else toast(m);
    await loadEco();
    if (bondsVisible()) paintBonds();
    else btn.disabled = false;
    return false;
  }
  await refreshData();
  await loadEco();
  if (bondsVisible()) paintBonds();
  return r.data || true;
}

function dailyPrompt() {
  if (DSHOWN || !ME || !DOK) return;
  const st = dailyState();
  if (!st.can) return;
  DSHOWN = true;
  const m = document.createElement("div");
  m.className = "mdl";
  m.innerHTML = `<div class="mbox wide"><h3 style="margin:0 0 4px">Daily reward</h3><p class="muted" style="margin:0">Claim today's Picklecoins. Day 7 pays ${bn(DAILY_R[6])}!</p>${dstripHTML(st)}<div style="display:flex;gap:8px;margin-top:16px"><button class="primary" id="dpClaim" style="margin:0;width:auto;padding:10px 20px">Claim ${bn(DAILY_R[st.next - 1])}</button><button class="ghost" id="dpLater">Later</button></div><div class="err" id="dpErr" style="text-align:left"></div></div>`;
  document.body.append(m);
  m.querySelector("#dpLater").onclick = () => m.remove();
  m.querySelector("#dpClaim").onclick = async (e) => {
    if (await claimDaily(e.currentTarget, m.querySelector("#dpErr"))) m.remove();
  };
}

async function renderBonds() {
  paintBonds();
  await loadEco();
  paintBonds();
  if (PEND.some((x) => Date.parse(x.pending_until) <= Date.now())) collectNow();
}

function paintBonds() {
  const box = $("bondsBody");
  if (!box) return;
  if (!ECO) {
    box.innerHTML =
      '<div class="panel"><h3>Picklecoins data unavailable</h3><p class="muted">Check that browser storage is enabled and has free space.</p></div>';
    return;
  }
  const st = dailyState(),
    L = (k) => TX.filter((x) => x.kind === k),
    pend = TX.filter((x) => x.kind === "sale" && !x.collected),
    sales = TX.filter((x) => x.kind === "sale" && x.collected),
    buys = L("purchase"),
    made = L("creation"),
    daily = L("daily"),
    rewards = L("reward");
  const sum = (a) => a.reduce((t, x) => t + Math.abs(+x.amount || 0), 0);
  const user = (n) => (n ? `<a class="lnk" data-go="${esc(n)}">${esc(n)}</a>` : "Someone");
  const item = (x) => {
    const it = x.item_id && ITEM[x.item_id];
    return it
      ? `<a class="lnk" data-go2="item-${it.n}">${esc(x.item_name || it.name)}</a>`
      : esc(x.item_name || "an item");
  };
  const row = (cls, left, sub, right) =>
    `<div class="txr ${cls}"><div class="txl"><b>${left}</b><span class="muted">${sub}</span></div><div class="txa">${right}</div></div>`;
  const sec = (t, list, fn, empty) =>
    `<div class="tsec"><h3>${t}<span class="pill">${list.length}</span></h3><div class="plist" style="margin:0">${list.length ? list.map(fn).join("") : `<p class="muted">${empty}</p>`}</div></div>`;
  let daily1;
  if (!DOK) daily1 = '<p class="muted">Daily rewards could not be read from browser storage.</p>';
  else
    daily1 =
      `<div class="row" style="justify-content:space-between;gap:12px"><div><h3 style="margin:0">Daily reward</h3><p class="muted" style="margin:4px 0 0">Claim once a day. After day 7 the rewards start over at day 1.</p></div>` +
      (st.can
        ? `<button class="primary" id="dClaim" style="margin:0;width:auto;padding:11px 22px">Claim day ${st.next}: ${bn(DAILY_R[st.next - 1])}</button>`
        : `<button class="ghost" disabled>Next reward in <span id="dCount">${fmtLeft(nextMidnight() - Date.now())}</span></button>`) +
      `</div>${dstripHTML(st)}`;
  box.innerHTML =
    `<div class="bsum"><div><span>Balance</span><b>${bn(BONDS)}</b></div><div><span>Pending</span><b>${TIMER}${bn(sum(pend.map((x) => ({ amount: x.amount }))))}</b></div><div><span>Earned from sales</span><b>${bn(sum(sales))}</b></div><div><span>Spent</span><b>${bn(sum(buys) + sum(made))}</b></div></div>` +
    `<div class="panel">${daily1}</div>` +
    sec(
      "Pending sales",
      pend,
      (x) =>
        row(
          "pend",
          `${user(x.other_name)} bought ${item(x)}`,
          `Price ${bn(x.gross)} · you get ${bn(x.amount)} after 20% tax · pays out in <span data-until="${esc(x.pending_until)}">${fmtLeft(Date.parse(x.pending_until) - Date.now())}</span>`,
          `${TIMER}+${bn(x.amount)}`,
        ),
      "No pending sales. When someone buys your item, the Picklecoins wait here for 1 hour.",
    ) +
    sec(
      "Sales",
      sales,
      (x) =>
        row(
          "in",
          `${user(x.other_name)} bought ${item(x)}`,
          `Price ${bn(x.gross)} · 20% tax taken · ${fmt(x.created_at)}`,
          `+${bn(x.amount)}`,
        ),
      "You haven't sold anything yet.",
    ) +
    sec(
      "Purchases",
      buys,
      (x) =>
        row(
          "out",
          `You bought ${item(x)}`,
          `From ${user(x.other_name)} · ${fmt(x.created_at)}`,
          `−${bn(Math.abs(x.amount))}`,
        ),
      "You haven't bought anything yet.",
    ) +
    sec(
      "Creations",
      made,
      (x) =>
        row(
          "out",
          `You made a ${esc(String(x.other_name || "item").toLowerCase())}: ${item(x)}`,
          `Listed for ${bn(x.gross)} · ${fmt(x.created_at)}`,
          `−${bn(Math.abs(x.amount))}`,
        ),
      "Making a face costs 50 Picklecoins and an accessory costs 200 Picklecoins.",
    ) +
    sec(
      "Game rewards",
      rewards,
      (x) =>
        row(
          "in",
          esc(x.item_name || "Game reward"),
          fmt(x.created_at),
          `+${bn(x.amount)}`,
        ),
      "Finish levels in Pickle Panic, win races in Pickle Racers and pickle humans in Pickle Hungry to earn Picklecoins.",
    ) +
    sec(
      "Daily rewards",
      daily,
      (x) =>
        row(
          "in",
          "Daily reward",
          `${esc(x.item_name || "")} · ${fmt(x.created_at)}`,
          `+${bn(x.amount)}`,
        ),
      "No daily rewards claimed yet.",
    );
}

$("v-bonds").addEventListener("click", (e) => {
  const b = e.target.closest("#dClaim");
  if (b) claimDaily(b);
});

$("bondsPill").onclick = () => go("bonds");
