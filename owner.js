let BONDS = null;

function setBonds(n) {
  n = +n || 0;
  $("bondsN").textContent = n.toLocaleString();
  if (BONDS !== null && n > BONDS) {
    const d = document.createElement("div");
    d.className = "bpop";
    d.innerHTML = `<img src="${BADGE_IMG.bonds}" alt=""><span>+${(n - BONDS).toLocaleString()} Picklecoins</span>`;
    document.body.append(d);
    setTimeout(() => d.remove(), 3300);
  }
  BONDS = n;
  try {
    bondsChanged();
  } catch (e) {}
}

async function kickBanned() {
  try {
    await sb.auth.signOut();
  } catch (e) {}
  ME = null;
  CACHE = {};
  CH = {};
  BONDS = null;
  go("login");
  route();
  $("lerr").textContent = "Your account has been banned.";
}

setInterval(async () => {
  const me = ME && CACHE[ME];
  if (!me || document.hidden) return;
  const [w, b] = await Promise.all([
    sb.from("wallets").select("bonds").eq("uid", me.uid).maybeSingle(),
    sb.from("bans").select("uid").eq("uid", me.uid).maybeSingle(),
  ]);
  if (b && b.data) return kickBanned();
  if (w && w.data) setBonds(w.data.bonds);
  ecoPoll();
}, 8000);

const byUid = (uid) => Object.values(users()).find((x) => x.uid === uid);

async function ownerRpc(fn, args, okMsg) {
  const r = await sb.rpc(fn, args);
  if (r.error) {
    toast("Failed: " + r.error.message);
    return false;
  }
  await refreshData();
  toast(okMsg);
  return true;
}

async function setBadge(uid, badge, on) {
  if (!isOwner(users()[session()])) return false;
  const r = on
    ? await sb.from("user_badges").upsert({ uid, badge }, { onConflict: "uid,badge" })
    : await sb.from("user_badges").delete().eq("uid", uid).eq("badge", badge);
  if (r.error) {
    msg("bMsg", "Couldn't update: " + r.error.message);
    toast("Couldn't update: " + r.error.message);
    return false;
  }
  return true;
}

function badgeDlg(uid) {
  const u = byUid(uid);
  if (!u) return;
  const rows = BADGE_ORDER.map(
    (k) =>
      `<label style="display:flex;align-items:center;gap:10px;margin:8px 0;cursor:pointer"><input type="checkbox" data-bk="${k}" ${(u.badges || []).includes(k) ? "checked" : ""} style="width:auto;margin:0"><img src="${BADGE_IMG[k]}" alt="" style="width:22px;height:22px">${BADGES[k]}</label>`,
  ).join("");
  modal(
    "Badges for " + esc(u.name),
    rows +
      '<p class="muted" style="margin-top:8px;font-size:.85rem">Contributor and Admin can also upload faces and accessories.</p>',
    "Save",
    (m) => {
      const have = new Set(u.badges || []),
        want = [...m.querySelectorAll("[data-bk]")]
          .filter((x) => x.checked)
          .map((x) => x.dataset.bk),
        add = want.filter((k) => !have.has(k)),
        del = [...have].filter((k) => !want.includes(k));
      (async () => {
        let err = null;
        if (add.length) {
          const r = await sb.from("user_badges").upsert(
            add.map((badge) => ({ uid: u.uid, badge })),
            { onConflict: "uid,badge" },
          );
          err = r.error;
        }
        if (!err && del.length) {
          const r = await sb.from("user_badges").delete().eq("uid", u.uid).in("badge", del);
          err = r.error;
        }
        if (err) return toast("Couldn't update: " + err.message);
        await refreshData();
        toast("Badges updated");
        route();
      })();
      return "";
    },
  );
}

async function giveBonds(uid, n) {
  if (
    await ownerRpc(
      "give_bonds",
      { target: uid, amount: n },
      (n > 0 ? "Gave " : "Took ") + Math.abs(n).toLocaleString() + " Picklecoins",
    )
  )
    route();
}

async function setBondsTo(uid, n) {
  if (
    await ownerRpc(
      "set_bonds",
      { target: uid, amount: n },
      "Balance set to " + n.toLocaleString() + " Picklecoins",
    )
  )
    route();
}

function bondsDlg(uid) {
  const u = byUid(uid);
  if (!u) return;
  modal(
    "Picklecoins for " + esc(u.name),
    `<p class="muted">Current balance: <b>${(+u.bonds || 0).toLocaleString()}</b>.</p><select id="bMode"><option value="add">Add or take away (negative takes away)</option><option value="set">Set balance to exactly</option></select><input id="bAmt2" type="number" step="1" placeholder="Amount">`,
    "Apply",
    (m) => {
      const raw = m.querySelector("#bAmt2").value,
        n = Math.trunc(+raw);
      if (raw === "" || !Number.isFinite(n)) return "Enter a whole number.";
      if (Math.abs(n) > 1e9) return "That's too large.";
      if (m.querySelector("#bMode").value === "set") {
        if (n < 0) return "A balance can't be negative.";
        setBondsTo(u.uid, n);
        return "";
      }
      if (!n) return "Enter a whole number.";
      giveBonds(u.uid, n);
      return "";
    },
  );
}

function banDlg(uid, on) {
  const u = byUid(uid);
  if (!u) return;
  if (!on) {
    ownerRpc("admin_ban", { target: uid, do_ban: false, why: null }, u.name + " was unbanned").then(
      (ok) => {
        if (ok) route();
      },
    );
    return;
  }
  modal(
    "Ban " + esc(u.name) + "?",
    '<p class="muted">They will be signed out and can\'t log back in. You can unban them any time.</p>',
    "Ban",
    () => {
      ownerRpc("admin_ban", { target: uid, do_ban: true, why: null }, u.name + " was banned").then(
        (ok) => {
          if (ok) route();
        },
      );
      return "";
    },
  );
}

function delDlg(uid) {
  const u = byUid(uid);
  if (!u) return;
  modal(
    "Delete " + esc(u.name) + "?",
    '<p class="muted">This permanently deletes their account, friends and messages. It can\'t be undone.</p>',
    "Delete account",
    () => {
      ownerRpc("admin_delete_user", { target: uid }, u.name + " was deleted").then((ok) => {
        if (ok) {
          go("players");
          route();
        }
      });
      return "";
    },
  );
}

function renderBList() {
  const L = Object.values(users()).filter((u) => (u.badges || []).length);
  $("bList").innerHTML = L.length
    ? L.map(
        (u) =>
          `<div class="prow" style="cursor:default"><div class="pn"><b>${esc(u.name)}${crown(u.name)}</b><span class="muted">Player #${u.id}</span></div><button class="ghost" data-obadges="${u.uid}">Manage</button></div>`,
      ).join("")
    : '<p class="muted">No one has a badge yet.</p>';
}

const bTarget = () => {
  const n = $("bName").value.trim().toLowerCase(),
    u = users()[n];
  if (!n) {
    msg("bMsg", "Type a username first.");
    return null;
  }
  if (!u) {
    msg("bMsg", "No player with that username.");
    return null;
  }
  msg("bMsg", "");
  return u;
};

$("bAdd").onclick = async () => {
  const u = bTarget();
  if (!u) return;
  if (await setBadge(u.uid, $("bBadge").value, true)) {
    await refreshData();
    toast("Badge given");
    route();
  }
};

$("bRem").onclick = async () => {
  const u = bTarget();
  if (!u) return;
  if (await setBadge(u.uid, $("bBadge").value, false)) {
    await refreshData();
    toast("Badge removed");
    route();
  }
};

$("bGive").onclick = () => {
  const u = bTarget();
  if (!u) return;
  const n = Math.trunc(+$("bAmt").value);
  if (!n) return msg("bMsg", "Enter a whole number of Picklecoins.");
  $("bAmt").value = "";
  giveBonds(u.uid, n);
};

$("bSet").onclick = () => {
  const u = bTarget();
  if (!u) return;
  const raw = $("bAmt").value,
    n = Math.trunc(+raw);
  if (raw === "" || !Number.isFinite(n) || n < 0)
    return msg("bMsg", "Enter a whole number of Picklecoins, 0 or more.");
  $("bAmt").value = "";
  setBondsTo(u.uid, n);
};
