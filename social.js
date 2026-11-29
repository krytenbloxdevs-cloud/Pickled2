function ftiles(l) {
  return l
    .map(
      (u) =>
        `<div class="ftile" data-go="${u.name}"><div class="pfp sq" data-pf="${u.name}"></div>${u.name}${crown(u.name)}</div>`,
    )
    .join("");
}

function blockDlg(k) {
  const t = users()[k];
  modal(
    "Block " + t.name + "?",
    '<p class="muted">They will not be able to see your account, and you will not see theirs. You can unblock them in Settings.</p>',
    "Block",
    () => {
      const a = users(),
        mk = session(),
        me = a[mk];
      me.blocked = [...new Set([...(me.blocked || []), k])];
      [
        [me, k],
        [a[k], mk],
      ].forEach(([x, y]) =>
        ["friends", "out", "inn"].forEach((f) => (x[f] = (x[f] || []).filter((z) => z !== y))),
      );
      saveUsers(a);
      go("home");
      route();
      toast("User blocked");
    },
  );
}

function reportDlg(k) {
  const t = users()[k];
  modal(
    "Report " + t.name,
    '<select id="rr"><option>Spam</option><option>Harassment</option><option>Inappropriate content</option><option>Impersonation</option><option>Other</option></select><textarea id="rt" maxlength="500" placeholder="What happened? (optional)"></textarea>',
    "Submit report",
    (m) => {
      const r = J("bv_reports", []);
      r.push({
        id: Date.now(),
        from: users()[session()].id,
        to: t.id,
        reason: m.querySelector("#rr").value,
        text: m.querySelector("#rt").value.trim(),
        t: Date.now(),
        open: true,
      });
      store.set("bv_reports", JSON.stringify(r));
      toast("Report sent to the admins");
    },
  );
}

let chatWith = null;

const ckey = (a, b) => [a, b].sort((x, y) => x - y).join("-");

function chatFriends(cur) {
  const all = users();
  return (cur.friends || []).map((k) => all[k]).filter((x) => x && !hid(cur, x));
}

function openChat(cur, id) {
  const fr = chatFriends(cur);
  chatWith =
    fr.find((x) => String(x.id) === id) ||
    fr.find((x) => chatWith && x.id === chatWith.id) ||
    fr[0] ||
    null;
  renderChat();
}

function renderChat() {
  const cur = users()[session()];
  if (!cur) return;
  const fr = chatFriends(cur),
    box = $("chmsgs");
  $("chlist").innerHTML = fr.length
    ? fr
        .map(
          (f) =>
            `<button class="${chatWith && chatWith.id === f.id ? "on" : ""}" data-chat="${f.id}">${f.name}${crown(f.name)}</button>`,
        )
        .join("")
    : '<p class="muted">No friends yet.</p>';
  box.innerHTML = "";
  if (!chatWith) {
    box.innerHTML = '<p class="muted">Add a friend to start chatting.</p>';
    return;
  }
  (CH[ckey(cur.id, chatWith.id)] || []).forEach((m) => {
    const d = document.createElement("div");
    d.className = "msg" + (m.f === cur.id ? " me" : "");
    d.textContent = m.m;
    box.append(d);
  });
  box.scrollTop = box.scrollHeight;
}

$("chIn").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("chSend").click();
});

setInterval(() => {
  if (!$("v-chat").classList.contains("hidden")) renderChat();
}, 2500);

function renderAdmin(cur) {
  const all = users(),
    by = (id) => Object.values(all).find((u) => u.id === id) || { name: "(deleted)" };
  const rp = J("bv_reports", []).filter((r) => r.open);
  $("admRep").innerHTML = rp.length
    ? rp
        .map(
          (r) =>
            `<div class="prow" style="cursor:default;flex-wrap:wrap"><div class="pn"><b>${esc(by(r.from).name)} reported ${esc(by(r.to).name)}</b><span class="muted">${esc(r.reason)} · ${fmt(r.t)}${r.text ? " · " + esc(r.text) : ""}</span></div><button class="ghost" data-adm="view" data-k="${r.to}">View</button><button class="ghost danger" data-adm="banr" data-k="${r.id}">Ban user</button><button class="ghost" data-adm="dis" data-k="${r.id}">Dismiss</button></div>`,
        )
        .join("")
    : '<p class="muted">No open reports.</p>';
  $("admUsers").innerHTML = Object.values(all)
    .sort((a, b) => a.id - b.id)
    .map((u) => {
      const k = u.name.toLowerCase();
      return `<div class="prow" style="cursor:default;flex-wrap:wrap"><div class="pn"><b>${u.name}${u.banned ? " (banned)" : ""}</b><span class="muted">ID ${u.id}</span></div>${k === session() ? "" : `<button class="ghost" data-adm="as" data-k="${k}">Log in as</button><button class="ghost" data-adm="pw" data-k="${k}">Set password</button><button class="ghost${u.banned ? "" : " danger"}" data-adm="ban" data-k="${k}">${u.banned ? "Unban" : "Ban"}</button><button class="ghost danger" data-adm="del" data-k="${k}">Delete</button>`}</div>`;
    })
    .join("");
  $("admItems").innerHTML = ITEMS.map(
    (i) =>
      `<div class="prow" data-ig="${i.n}"><div class="pn"><b>${esc(i.name)}</b><span class="muted">ID ${i.n} · ${esc(i.type)}${i.hidden ? " · hidden" : ""}</span></div><button class="ghost">Edit</button></div>`,
  ).join("");
}

function adminAct(act, k) {
  const cur = users()[session()];
  if (!isAdmin(cur)) return;
  let a = users();
  const rp = J("bv_reports", []);
  if (act === "view") return go("player/" + k);
  if (act === "as") {
    store.set("bv_admin_ret", session());
    store.set("bv_session", k);
    go("home");
    return route();
  }
  if (act === "pw")
    return modal(
      "Set password for " + a[k].name,
      '<input id="npw" type="text" placeholder="New password">',
      "Set",
      (m) => {
        const v = m.querySelector("#npw").value;
        if (v.length < 4) return "At least 4 characters.";
        const b = users();
        b[k].pass = hash(v);
        saveUsers(b);
        toast("Password updated");
      },
    );
  if (act === "ban" || act === "banr") {
    let t = a[k];
    if (act === "banr") {
      const r = rp.find((x) => String(x.id) === k);
      t = Object.values(a).find((u) => u.id === r.to);
      if (r) r.open = false;
      store.set("bv_reports", JSON.stringify(rp));
    }
    if (!t || isAdmin(t)) return toast("Cannot ban that account");
    t.banned = act === "banr" ? true : !t.banned;
    saveUsers(a);
  }
  if (act === "dis") {
    const r = rp.find((x) => String(x.id) === k);
    if (r) r.open = false;
    store.set("bv_reports", JSON.stringify(rp));
  }
  if (act === "del")
    return modal(
      "Delete " + a[k].name + "?",
      '<p class="muted">This permanently deletes the account.</p>',
      "Delete",
      () => {
        if (isAdmin(a[k])) return "Cannot delete admin.";
        purge(k);
        renderAdmin(cur);
      },
    );
  renderAdmin(cur);
}

$("chBtn").onclick = () => go("chat");

$("setBtn").onclick = () => go("settings");

$("admBtn").onclick = () => go("admin");

$("retBtn").onclick = () => {
  store.set("bv_session", store.get("bv_admin_ret"));
  store.del("bv_admin_ret");
  go("admin");
  route();
};

$("ies").onclick = () => {
  if (!isAdmin(users()[session()])) return;
  const it = curItem,
    o = J("bv_items", {});
  o[it.id] = {
    name: $("ien").value.trim() || it.name,
    desc: $("ied").value,
    price: Math.max(0, +$("iep").value || 0),
    type: $("iet").value,
    hidden: $("ieh").checked,
  };
  store.set("bv_items", JSON.stringify(o));
  loadItems();
  curItem = ITEM[it.id];
  paintItem();
  toast("Item saved");
};
