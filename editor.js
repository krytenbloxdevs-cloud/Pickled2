let V = null,
  ED = av();

const chip = (v, on, t, l) =>
  `<button class="chip${on ? " on" : ""}" data-${t}="${v}">${l || v}</button>`;

function refresh() {
  viewerSet(ED);
  pfpPrev();
  $("stage").style.background =
    `radial-gradient(circle at 50% 30%,rgba(255,255,255,.4),transparent 65%),${ED.bg}`;
}

function createViewer(el, W, H, visible, lock) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setSize(W, H);
  el.innerHTML = "";
  el.appendChild(r.domElement);
  const v = {
    cam: new THREE.PerspectiveCamera(32, W / H, 0.1, 100),
    s: mkScene(),
    root: null,
    drag: false,
    x: 0,
    ry: 0.4,
    z: 24,
    lock,
    on: false,
    set(a) {
      if (v.root) v.s.remove(v.root);
      v.root = buildAvatar(a);
      v.root.rotation.y = v.ry;
      v.s.add(v.root);
    },
    start() {
      if (v.on) return;
      v.on = true;
      (function loop() {
        if (!visible()) {
          v.on = false;
          return;
        }
        if (!v.drag && !v.lock) v.ry += 0.01;
        if (v.root) v.root.rotation.y = v.ry;
        v.cam.position.set(0, 5.3, v.z);
        v.cam.lookAt(0, 5.1, 0);
        r.render(v.s, v.cam);
        requestAnimationFrame(loop);
      })();
    },
  };
  const cv = r.domElement;
  cv.style.cssText = "width:100%;height:100%;display:block;touch-action:none;cursor:grab";
  cv.onpointerdown = (e) => {
    v.drag = true;
    v.x = e.clientX;
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = (e) => {
    if (v.drag) {
      v.ry += (e.clientX - v.x) * 0.01;
      v.x = e.clientX;
    }
  };
  cv.onpointerup = cv.onpointercancel = () => {
    v.drag = false;
  };
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      v.z = Math.max(12, Math.min(32, v.z + e.deltaY * 0.02));
    },
    { passive: false },
  );
  const bar = document.createElement("div");
  bar.className = "vbar";
  bar.innerHTML =
    '<button class="vb" data-zoom="-2">' +
    ic("plus") +
    '</button><button class="vb" data-zoom="2">' +
    ic("minus") +
    '</button><button class="vb"></button>';
  const lb = bar.lastChild,
    upd = () => {
      lb.innerHTML = ic(v.lock ? "lock" : "unlock") + (v.lock ? "Locked" : "Spinning");
    };
  upd();
  bar.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.view) {
      v.ry = +d.view;
      v.lock = true;
    } else if (d.zoom) v.z = Math.max(12, Math.min(32, v.z + +d.zoom));
    else v.lock = !v.lock;
    upd();
  };
  el.appendChild(bar);
  return v;
}

let PV = null;

function viewerSet(a) {
  if (V) V.set(a);
}

function startViewer() {
  try {
    if (!V)
      V = createViewer(
        $("edAv"),
        300,
        440,
        () => !$("v-avatar").classList.contains("hidden") && !$("app").classList.contains("hidden"),
        true,
      );
    V.set(ED);
    V.start();
  } catch (e) {
    $("edAv").textContent = "3D preview needs WebGL.";
  }
}

function startProfile(u) {
  const a = av(u.avatar),
    el = $("pAv");
  $("pfHero").style.setProperty("--pc", a.bg || colorFor(u.name));
  try {
    if (!PV)
      PV = createViewer(
        el,
        252,
        342,
        () =>
          !$("v-profile").classList.contains("hidden") && !$("app").classList.contains("hidden"),
        false,
      );
    PV.set(a);
    PV.start();
  } catch (e) {
    drawAv(el, a, u.name);
  }
}

function initEditor(cur) {
  ED = av(cur.avatar);
  if (!ED.bg) ED.bg = colorFor(cur.name);
  $("avMsg").textContent = "";
  startViewer();
  renderEd();
}

function renderEd() {
  renderItems();
  refresh();
  $("pyaw").value = Math.round((ED.pyaw * 180) / Math.PI);
  $("pz").value = Math.round(ED.pz * 100);
  $("py").value = Math.round(ED.py * 100);
  $("px").value = Math.round(ED.px * 100);
}

$("v-avatar").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (b.id === "avSave") {
    const a = users();
    a[session()].avatar = { ...ED };
    SNAP.clear();
    pfp($("mePfp"), a[session()].name);
    $("avMsg").style.color = "var(--accent)";
    $("avMsg").textContent = "Saving…";
    saveUsers(a).then((r) => {
      const bad = r && r.error;
      $("avMsg").style.color = bad ? "#e5484d" : "var(--accent)";
      $("avMsg").textContent = bad ? "Couldn't save: " + r.error.message : "Saved!";
    });
    return;
  }
  if (b.id === "avReset") {
    ED = av();
    ED.bg = colorFor(users()[session()].name);
  } else if (d.tab) {
    document
      .querySelectorAll(".tabp")
      .forEach((x) => x.classList.toggle("hidden", x.id !== "tab-" + d.tab));
    document.querySelectorAll(".tabs .tab").forEach((x) => x.classList.toggle("on", x === b));
  } else if (d.icat) ICAT = d.icat;
  else if (d.item) toggleItem(ED, d.item);
  else return;
  $("avMsg").textContent = "";
  renderEd();
};

const exportAll = () =>
  JSON.stringify({
    bv: 2,
    users: users(),
    items: J("bv_items", {}),
    chats: J("bv_chats", {}),
    reports: J("bv_reports", []),
  });

function importAll(t) {
  const d = JSON.parse(t);
  if (!d.users) throw 0;
  saveUsers(Object.assign(users(), d.users));
  if (d.items) store.set("bv_items", JSON.stringify({ ...J("bv_items", {}), ...d.items }));
  if (d.chats) store.set("bv_chats", JSON.stringify({ ...J("bv_chats", {}), ...d.chats }));
  if (d.reports) store.set("bv_reports", JSON.stringify(d.reports));
  loadItems();
  return Object.keys(d.users).length;
}

$("bkGo").onclick = () => {
  try {
    msg("bkErr", "Restored " + importAll($("bkIn").value) + " account(s). You can log in now.", 1);
  } catch (e) {
    msg("bkErr", "That backup code is not valid.");
  }
};

$("sBkGo").onclick = () => {
  try {
    msg("sBkMsg", "Restored " + importAll($("sBkIn").value) + " account(s).", 1);
  } catch (e) {
    msg("sBkMsg", "That backup code is not valid.");
  }
};

$("sBkExp").onclick = () => {
  const t = exportAll(),
    o = $("sBkOut");
  o.value = t;
  o.classList.remove("hidden");
  o.select();
  if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {});
  msg("sBkMsg", "Backup code ready. Keep it somewhere safe.", 1);
};

function purge(k) {
  const a = users();
  delete a[k];
  Object.values(a).forEach((x) =>
    ["friends", "out", "inn", "blocked"].forEach(
      (f) => (x[f] = (x[f] || []).filter((y) => y !== k)),
    ),
  );
  saveUsers(a);
}

function renderSettings(cur) {
  ["setMsg", "pwMsg", "sBkMsg"].forEach((i) => ($(i).textContent = ""));
  $("newName").value = cur.name;
  const all = users();
  $("blkList").innerHTML = (cur.blocked || []).length
    ? cur.blocked
        .map((k) => all[k])
        .filter(Boolean)
        .map(
          (u) =>
            `<div class="prow" style="cursor:default"><div class="pn"><b>${u.name}</b></div><button class="ghost" data-unb="${u.name.toLowerCase()}">Unblock</button></div>`,
        )
        .join("")
    : '<p class="muted">You have not blocked anyone.</p>';
}
