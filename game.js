const WS = 90,
  WSPD = 32,
  GRAV = 392.4,
  JUMP = 100,
  PH = 10.5,
  STEP_H = 3.2,
  CLIMB = 22.4,
  TERM = -400,
  DT = 1 / 120;

const BOXES = [
  { x: -22, z: -18, hw: 5, hd: 5, b: 0, t: 3 },
  { x: -32, z: -18, hw: 5, hd: 5, b: 0, t: 6 },
  { x: -42, z: -18, hw: 5, hd: 5, b: 0, t: 9 },
  { x: 30, z: -30, hw: 9, hd: 9, b: 19, t: 20 },
];

const TRUSS = { x: 30, z: -30 + 9 + 1.6, hw: 2, hd: 2, top: 20 };

function worldMeshes(sc) {
  const lamb = (c) => new THREE.MeshLambertMaterial({ color: c }),
    box = (w, h, d, c, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lamb(c));
      m.position.set(x, y, z);
      sc.add(m);
      return m;
    };
  BOXES.forEach((o, i) => {
    box(o.hw * 2, o.t - o.b, o.hd * 2, i < 3 ? 0x8b9bb0 : 0xc9a46a, o.x, (o.t + o.b) / 2, o.z);
  });
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([i, j]) => box(1.4, 19, 1.4, 0x6b7280, 30 + i * 7.6, 9.5, -30 + j * 7.6));

  const T = TRUSS,
    c = new THREE.MeshLambertMaterial({ color: 0xe08a2e }),
    V = THREE.Vector3,
    h = T.hw * 0.85,
    hd = T.hd * 0.85,
    cs = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  const bar = (a, b, r) => {
    const d = new V().subVectors(b, a),
      m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), c);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
    sc.add(m);
  };
  const P = (i, j, y) => new V(T.x + i * h, y, T.z + j * hd);
  cs.forEach(([i, j]) => bar(P(i, j, 0), P(i, j, T.top), 0.2));
  for (let y = 0; y < T.top; y += 2)
    cs.forEach(([i, j], n) => {
      const [i2, j2] = cs[(n + 1) % 4];
      bar(P(i, j, y), P(i2, j2, y), 0.1);
      bar(P(i, j, y), P(i2, j2, y + 2), 0.09);
      bar(P(i2, j2, y), P(i, j, y + 2), 0.09);
    });
  cs.forEach(([i, j], n) => {
    const [i2, j2] = cs[(n + 1) % 4];
    bar(P(i, j, T.top), P(i2, j2, T.top), 0.1);
  });
}

function nameSprite(n) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const x = c.getContext("2d");
  x.font = "700 64px sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const w = Math.min(500, x.measureText(n).width + 40);
  x.fillStyle = "rgba(0,0,0,.55)";
  x.fillRect(256 - w / 2, 18, w, 92);
  x.fillStyle = "#fff";
  x.fillText(n, 256, 66, w - 30);
  const t = new THREE.CanvasTexture(c),
    sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }),
    );
  sp.scale.set(8, 2, 1);
  sp.position.y = 13.5;
  sp.renderOrder = 10;
  return sp;
}

const newAnim = () => ({
  t: Math.random() * 20,
  ph: 0,
  ph2: 0,
  wW: 0,
  wA: 0,
  wC: 0,
  u: 0,
  sp: 0,
  vyS: 0,
  dp: 0,
  dv: 0,
  wasAir: false,
  lastVy: 0,
  lA: 0,
  rA: 0,
  lL: 0,
  rL: 0,
  sx: 0,
  ln: 0,
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function animRig(U, dt, s) {
  const rig = U.rig,
    A = U.an;
  if (!rig || !A || !(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  const e = (r) => 1 - Math.exp(-dt * r),
    L = rig.limbs;
  A.t += dt;
  const trail = rig.body && rig.body.userData.skinTrail;
  if (trail && typeof SkinTrail !== "undefined") SkinTrail.update(trail, dt);
  const wT = !s.air && !s.climb ? clamp01(s.spd / 5) : 0,
    aT = s.air && !s.climb ? 1 : 0,
    cT = s.climb ? 1 : 0;
  A.wW += (wT - A.wW) * e(13);
  A.wA += (aT - A.wA) * e(15);
  A.wC += (cT - A.wC) * e(14);
  const wI = Math.max(0, 1 - A.wW - A.wA - A.wC),
    tot = wI + A.wW + A.wA + A.wC,
    i = wI / tot,
    w = A.wW / tot,
    a = A.wA / tot,
    c = A.wC / tot;
  A.u += (Math.max(-1, Math.min(1, s.vy / 60)) - A.u) * e(10);
  if (A.wW > 0.01) A.ph += s.spd * dt * 0.24;
  const br = Math.sin(A.t * 1.7),
    iLA = 0.05 * br + 0.03,
    iRA = 0.05 * Math.sin(A.t * 1.7 + 0.7) + 0.03,
    iSp = 0.08 + 0.015 * br;
  const sa = 0.55 + 0.45 * clamp01(s.spd / WSPD),
    sn = Math.sin(A.ph),
    wL = 0.7 * sa * sn,
    wA_ = 0.62 * sa * sn;
  const az = 2.15 + 0.35 * A.u,
    aSp = 0.75 - 0.2 * A.u,
    aLL = 0.5 + 0.15 * A.u,
    aRL = -0.3 - 0.1 * A.u;
  if (c > 0.01) A.ph2 += Math.abs(s.cvy || 0) * dt * 0.22;
  const sc = clamp01(Math.abs(s.cvy || 0) / 6),
    s2 = Math.sin(A.ph2) * sc,
    cLL = 0.45 * s2 + 0.15,
    cRL = -0.45 * s2 + 0.15;
  const tLA = i * iLA + w * -wA_ + a * az + c * (2.65 + 0.5 * s2),
    tRA = i * iRA + w * wA_ + a * az + c * (2.65 - 0.5 * s2);
  const tLL = w * wL + a * aLL + c * cLL,
    tRL = w * -wL + a * aRL + c * cRL;
  const tSp = i * iSp + w * 0.05 + a * aSp + c * 0.12,
    tLn = w * 0.07 + a * -0.04;
  const k = e(30);
  A.lA += (tLA - A.lA) * k;
  A.rA += (tRA - A.rA) * k;
  A.lL += (tLL - A.lL) * k;
  A.rL += (tRL - A.rL) * k;
  A.sx += (tSp - A.sx) * k;
  A.ln += (tLn - A.ln) * k;
  if (s.air && !s.climb) A.lastVy = s.vy;
  if (A.wasAir && !s.air && !s.climb && A.lastVy < -25) A.dv = -Math.min(26, -A.lastVy * 0.14);
  A.wasAir = !!(s.air && !s.climb);
  A.dv += (-260 * A.dp - 20 * A.dv) * dt;
  A.dp = Math.max(-1.1, Math.min(0.3, A.dp + A.dv * dt));
  if (rig.fbx) {
    const W = rig.walk,
      t = W ? ((((A.ph / (2 * Math.PI)) % 1) + 1) % 1) * W.dur : 0;
    poseMale(rig.fbx, A, W ? w : 0, W, t);
  }
  if (L.LeftArm) {
    L.LeftArm.rotation.z = A.lA;
    L.LeftArm.rotation.x = A.sx * Math.cos(A.lA);
  }
  if (L.RightArm) {
    L.RightArm.rotation.z = A.rA;
    L.RightArm.rotation.x = -A.sx * Math.cos(A.rA);
  }
  if (L.LeftLeg) L.LeftLeg.rotation.z = A.lL;
  if (L.RightLeg) L.RightLeg.rotation.z = A.rL;
  const plant = (4 * Math.min(Math.cos(A.lL), Math.cos(A.rL)) - 4) * 0.6 * (1 - clamp01(a + c));
  rig.lean.rotation.x = A.ln;
  rig.lean.position.y = plant + i * 0.06 * br + A.dp;
}

function mkPlayer(n, a, label) {
  const g = new THREE.Group(),
    r = buildAvatar(a);
  g.add(r);
  g.userData.rig = r.userData.rig;
  g.userData.an = newAnim();
  if (label) g.add(nameSprite(n));
  return g;
}

const angLerp = (a, b, t) => {
  let d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return a + d * t;
};

const hitBox = (o, x, z, y) =>
  Math.abs(x - o.x) < o.hw + 1.2 && Math.abs(z - o.z) < o.hd + 1.2 && y < o.t - 0.5 && y + PH > o.b;

const topAt = (x, z, y) => {
  let h = 0;
  for (const o of BOXES)
    if (
      Math.abs(x - o.x) < o.hw + 0.6 &&
      Math.abs(z - o.z) < o.hd + 0.6 &&
      o.t <= y + 0.6 &&
      o.t > h
    )
      h = o.t;
  return h;
};

function startGame(cur) {
  if (G) return;
  const el = $("wcv"),
    me = cur.name.toLowerCase();
  const g = (G = {
    me,
    name: cur.name,
    keys: {},
    others: {},
    online: {},
    last: performance.now(),
    lastSend: 0,
    dirty: true,
    ready: false,
    px: 0,
    pz: 20,
    py: 0,
    vy: 0,
    ry: 0,
    yaw: 0,
    pitch: 0.35,
    dist: 34,
    frames: 0,
    t0: performance.now(),
    lock: false,
    climbing: false,
    noClimb: 0,
    joy: { x: 0, y: 0 },
    jumpReq: false,
    jumpPress: false,
    jumpBuf: 0,
    jumpHeld: false,
    vx: 0,
    vz: 0,
    cvy: 0,
    acc: 0,
    wasG: true,
  });
  $("loadScr").style.opacity = 1;
  $("loadScr").classList.remove("hidden");
  $("loadTxt").textContent = "Loading " + ((gameById("hangout") || {}).name || "Hangout") + "…";
  $("tabList").classList.add("hidden");
  $("xhair").classList.add("hidden");
  $("lockBtn").textContent = "Shift lock: off";
  const r = (g.r = new THREE.WebGLRenderer({ antialias: true }));
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.innerHTML = "";
  el.appendChild(r.domElement);
  r.domElement.style.cssText = "width:100%;height:100%;display:block";
  const sc = (g.sc = mkScene());
  sc.background = new THREE.Color(0x7ec8f0);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WS * 2, WS * 2),
    new THREE.MeshLambertMaterial({ color: 0x3cb35a }),
  );
  ground.rotation.x = -Math.PI / 2;
  sc.add(ground);
  const grid = new THREE.GridHelper(WS * 2, 24, 0x2a8a45, 0x2a8a45);
  grid.position.y = 0.02;
  sc.add(grid);
  worldMeshes(sc);
  const cam = (g.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 600));
  g.me3 = mkPlayer(cur.name, cur.avatar, false);
  sc.add(g.me3);
  const cv = r.domElement;
  let drag = false,
    lx = 0,
    ly = 0;
  const pv = $("v-play");
  cv.oncontextmenu = pv.oncontextmenu = (e) => {
    e.preventDefault();
    return false;
  };
  pv.style.userSelect = pv.style.webkitUserSelect = "none";
  const look = (dx, dy) => {
    g.yaw -= dx * 0.006;
    g.pitch = Math.max(0.05, Math.min(1.4, g.pitch + dy * 0.005));
  };
  const locked = () => document.pointerLockElement === cv;
  cv.onpointerdown = (e) => {
    drag = true;
    lx = e.clientX;
    ly = e.clientY;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
  };
  cv.onpointermove = (e) => {
    if (locked()) {
      look(e.movementX * 0.5, e.movementY * 0.5);
      return;
    }
    if (!drag) return;
    look(e.clientX - lx, e.clientY - ly);
    lx = e.clientX;
    ly = e.clientY;
  };
  cv.onpointerup = cv.onpointercancel = () => {
    drag = false;
  };
  const zoom = (d) => {
    g.dist = Math.max(10, Math.min(70, g.dist + d));
  };
  cv.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY * 0.04);
  };
  $("zIn").onclick = () => zoom(-5);
  $("zOut").onclick = () => zoom(5);
  const setLock = (on) => {
    g.lock = on;
    $("xhair").classList.toggle("hidden", !on);
    $("lockBtn").textContent = "Shift lock: " + (on ? "on" : "off");
    if (on) {
      try {
        const p = cv.requestPointerLock && cv.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    } else if (locked()) document.exitPointerLock();
  };
  g.plc = () => {
    if (g.lock && !locked() && !g.coarse) setLock(false);
  };
  document.addEventListener("pointerlockchange", g.plc);
  $("lockBtn").onclick = () => setLock(!g.lock);
  g.coarse = matchMedia("(pointer:coarse)").matches;
  $("touchUI").classList.toggle("hidden", !g.coarse);
  const joy = $("joy"),
    jk = $("joyK");
  const jm = (e) => {
    const b = joy.getBoundingClientRect(),
      x = (e.clientX - b.left - 60) / 50,
      y = (e.clientY - b.top - 60) / 50,
      m = Math.hypot(x, y),
      k = m > 1 ? 1 / m : 1;
    g.joy = { x: x * k, y: y * k };
    jk.style.left = 40 + g.joy.x * 40 + "px";
    jk.style.top = 40 + g.joy.y * 40 + "px";
  };
  joy.onpointerdown = (e) => {
    joy.setPointerCapture(e.pointerId);
    jm(e);
  };
  joy.onpointermove = (e) => {
    if (joy.hasPointerCapture(e.pointerId)) jm(e);
  };
  joy.onpointerup = joy.onpointercancel = () => {
    g.joy = { x: 0, y: 0 };
    jk.style.left = "40px";
    jk.style.top = "40px";
  };
  $("jumpBtn").onpointerdown = () => {
    g.jumpReq = true;
    g.jumpHeld = true;
  };
  $("jumpBtn").onpointerup = $("jumpBtn").onpointercancel = () => {
    g.jumpHeld = false;
  };
  const list = () => {
    const ks = Object.keys(g.online).sort();
    $("arenaCount").textContent = ks.length;
    $("tabRows").innerHTML = ks
      .map((k) => {
        const n = g.online[k];
        return `<div class="prow" style="cursor:default;padding:6px 10px"><span class="pfp sm" id="tp-${esc(k)}"></span><span class="pn"><b>${esc(n)}${k === me ? " (you)" : ""}</b></span></div>`;
      })
      .join("");
    ks.forEach((k) => {
      const e = document.getElementById("tp-" + k);
      if (e) pfp(e, g.online[k]);
    });
  };
  $("tabBtn").onclick = () => $("tabList").classList.toggle("hidden");
  g.ch = sb.channel("bounded-hangout-main", {
    config: { broadcast: { self: false }, presence: { key: me } },
  });
  g.ch
    .on("broadcast", { event: "pos" }, ({ payload: p }) => {
      const o = g.others[p && p.k];
      if (!o) return;
      o.x = p.x;
      o.y = p.y;
      o.z = p.z;
      o.r = p.r;
      o.cl = p.cl;
    })
    .on("presence", { event: "sync" }, () => {
      const st = g.ch.presenceState();
      g.online = {};
      for (const k in st) {
        const d = st[k][0] || {};
        g.online[k] = d.n || k;
        if (k === me) continue;
        const sig = JSON.stringify([d.n, d.a]),
          o = g.others[k];
        if (o && o.sig !== sig) {
          const p = o.m.position.clone(),
            ry = o.m.rotation.y;
          sc.remove(o.m);
          o.m = mkPlayer(d.n || k, d.a, true);
          o.m.position.copy(p);
          o.m.rotation.y = ry;
          o.sig = sig;
          sc.add(o.m);
        }
        if (!g.others[k]) {
          const m = mkPlayer(d.n || k, d.a, true);
          sc.add(m);
          g.others[k] = { m, x: 0, y: 0, z: 0, r: 0, init: false, sig };
        }
      }
      for (const k in g.others)
        if (!g.online[k]) {
          sc.remove(g.others[k].m);
          delete g.others[k];
        }
      list();
      g.dirty = true;
    })
    .subscribe((s) => {
      if (G !== g) return;
      if (s === "SUBSCRIBED") {
        g.ready = true;
        g.ch.track({ n: cur.name, a: cur.avatar || {} });
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
        g.ready = true;
        g.failed = true;
        $("arenaMsg").textContent = "Couldn't connect to the game server.";
      }
    });
  const chatIn = $("chatIn"),
    chatLog = $("chatLog");
  chatLog.innerHTML = "";
  chatIn.value = "";
  g.chatSince = 0;
  const chatAdd = (m, sys) => {
    const d = document.createElement("div");
    if (sys) d.className = "sys";
    else {
      if (String(m.name).toLowerCase() === me) d.className = "me";
      const b = document.createElement("b");
      b.textContent = m.name + ":";
      d.append(b);
    }
    d.append(document.createTextNode(sys ? m : m.text));
    chatLog.append(d);
    while (chatLog.children.length > 60) chatLog.firstChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight;
  };
  const chatPoll = async () => {
    if (g.chatBusy || document.hidden) return;
    g.chatBusy = true;
    const r = await sb.rpc("game_chat_since", { p_since: g.chatSince });
    g.chatBusy = false;
    if (G !== g) return;
    if (r.error || !r.data) {
      if (!g.chatWarned) {
        g.chatWarned = true;
        chatAdd("Chat isn't available right now.", 1);
      }
      return;
    }
    g.chatWarned = false;
    if (g.chatEpoch !== undefined && r.data.epoch !== g.chatEpoch) chatLog.innerHTML = "";
    g.chatEpoch = r.data.epoch;
    g.chatSince = r.data.last;
    r.data.rows.forEach((m) => chatAdd(m));
  };
  chatPoll();
  g.chatTimer = setInterval(chatPoll, 2500);
  chatIn.onfocus = () => {
    for (const k in g.keys) g.keys[k] = false;
  };
  chatIn.onkeydown = async (e) => {
    e.stopPropagation();
    if (e.key === "Escape") return chatIn.blur();
    if (e.key !== "Enter") return;
    const text = chatIn.value.trim();
    chatIn.value = "";
    chatIn.blur();
    if (!text) return;
    if (text.toLowerCase() === "/clear") {
      chatLog.innerHTML = "";
      return;
    }
    if (text.toLowerCase() === "/clearall") {
      const c = await sb.rpc("game_chat_clear");
      if (G !== g) return;
      if (c.error) chatAdd(c.error.message || "Couldn't clear the chat.", 1);
      else {
        chatLog.innerHTML = "";
        chatPoll();
      }
      return;
    }
    const r = await sb.rpc("game_chat_send", { p_text: text });
    if (G !== g) return;
    if (r.error) chatAdd(r.error.message || "Couldn't send that.", 1);
    else chatPoll();
  };
  g.kd = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "enter" || k === "/") {
      e.preventDefault();
      chatIn.focus();
      if (k === "/") chatIn.value = "/";
      return;
    }
    if (k === "tab") {
      e.preventDefault();
      $("tabList").classList.toggle("hidden");
      return;
    }
    if (k === "shift") {
      if (!e.repeat) setLock(!g.lock);
      return;
    }
    if (k === "i") {
      zoom(-5);
      return;
    }
    if (k === "o") {
      zoom(5);
      return;
    }
    if (k === " ") {
      e.preventDefault();
      g.jumpReq = true;
      g.keys[" "] = true;
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
      g.keys[k] = true;
      e.preventDefault();
    }
  };
  g.ku = (e) => {
    g.keys[e.key.toLowerCase()] = false;
  };
  addEventListener("keydown", g.kd);
  addEventListener("keyup", g.ku);
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const stepPhys = (dt, ix, iz, cy, sy) => {
    const T = TRUSS;
    g.noClimb = Math.max(0, g.noClimb - dt);
    g.jumpBuf = Math.max(0, g.jumpBuf - dt);
    const jp = g.jumpPress;
    g.jumpPress = false;
    let dx = 0,
      dz = 0;
    if (ix || iz) {
      dx = ix * cy + iz * sy;
      dz = -ix * sy + iz * cy;
    }
    let mag = Math.hypot(dx, dz);
    if (mag > 1) {
      dx /= mag;
      dz /= mag;
      mag = 1;
    }
    const jh = !!(g.keys[" "] || g.jumpHeld);
    const ddx = g.px - T.x,
      ddz = g.pz - T.z,
      alongX = Math.abs(ddx) > Math.abs(ddz),
      nxn = alongX ? Math.sign(ddx || 1) : 0,
      nzn = alongX ? 0 : Math.sign(ddz || 1);
    const into = -(dx * nxn + dz * nzn),
      side = -dx * nzn + dz * nxn;
    const nearT =
      Math.abs(g.px - T.x) < T.hw + 1.6 && Math.abs(g.pz - T.z) < T.hd + 1.6 && g.py < T.top;
    const fl0 = topAt(g.px, g.pz, g.py),
      grounded = g.py <= fl0 + 0.05 && g.vy <= 0;
    if (!g.climbing && !g.mount && nearT && g.noClimb <= 0 && (into > 0.25 || !grounded)) {
      g.climbing = true;
      g.vy = 0;
      g.vx = g.vz = 0;
      g.cvy = 0;
    }
    if (g.climbing) {
      if (jp) {
        g.climbing = false;
        g.vy = JUMP * 0.8;
        g.vx = nxn * WSPD * 0.7;
        g.vz = nzn * WSPD * 0.7;
        g.noClimb = 0.4;
        g.jumpBuf = 0;
        g.dirty = true;
        return;
      }
      const tv = Math.abs(into) < 0.15 ? 0 : into * CLIMB,
        e = 1 - Math.exp(-dt * 12);
      g.cvy += (tv - g.cvy) * (1 - Math.exp(-dt * 14));
      g.py += g.cvy * dt;
      g.vy = 0;
      const ts = Math.abs(side) < 0.15 ? 0 : side * CLIMB * 0.6;
      g.px += -nzn * ts * dt;
      g.pz += nxn * ts * dt;
      if (alongX) {
        g.px += (T.x + nxn * (T.hw + 0.95) - g.px) * e;
        g.pz += (T.z + clampN(g.pz - T.z, -T.hd * 0.8, T.hd * 0.8) - g.pz) * e;
        g.pz = clampN(g.pz, T.z - T.hd * 1.1, T.z + T.hd * 1.1);
      } else {
        g.pz += (T.z + nzn * (T.hd + 0.95) - g.pz) * e;
        g.px += (T.x + clampN(g.px - T.x, -T.hw * 0.8, T.hw * 0.8) - g.px) * e;
        g.px = clampN(g.px, T.x - T.hw * 1.1, T.x + T.hw * 1.1);
      }
      g.ry = angLerp(g.ry, Math.atan2(T.x - g.px, T.z - g.pz), Math.min(1, dt * 14));
      g.dirty = true;
      if (g.py >= T.top) {
        g.py = T.top;
        g.climbing = false;
        g.noClimb = 0.4;
        g.mount = { t: 0, fx: g.px, fz: g.pz, tx: clampN(g.px, T.x - 6, T.x + 6), tz: T.z - 3.6 };
      } else if (g.py <= 0) {
        g.py = 0;
        g.climbing = false;
        g.noClimb = 0.4;
      } else if (!nearT) {
        g.climbing = false;
      }
      return;
    }
    if (g.mount) {
      const m = g.mount;
      m.t += dt / 0.3;
      const q = Math.min(1, m.t),
        sm = q * q * (3 - 2 * q);
      g.px = m.fx + (m.tx - m.fx) * sm;
      g.pz = m.fz + (m.tz - m.fz) * sm;
      g.py = T.top;
      g.vy = 0;
      g.vx = g.vz = 0;
      g.dirty = true;
      if (q >= 1) g.mount = null;
      return;
    }
    const k = 1 - Math.exp(-dt * (grounded ? 22 : 9));
    g.vx += (dx * WSPD - g.vx) * k;
    g.vz += (dz * WSPD - g.vz) * k;
    if (!mag && Math.abs(g.vx) + Math.abs(g.vz) < 0.05) g.vx = g.vz = 0;
    const nx = clampN(g.px + g.vx * dt, -WS, WS),
      nz = clampN(g.pz + g.vz * dt, -WS, WS);
    const stepUp = (o, x, z) =>
      grounded &&
      o.t - g.py > 0.01 &&
      o.t - g.py <= STEP_H &&
      !BOXES.some((q) => q !== o && hitBox(q, x, z, o.t));
    const bx = BOXES.find((o) => hitBox(o, nx, g.pz, g.py));
    if (!bx) g.px = nx;
    else if (stepUp(bx, nx, g.pz)) {
      g.px = nx;
      g.py = bx.t;
    } else g.vx = 0;
    const bz = BOXES.find((o) => hitBox(o, g.px, nz, g.py));
    if (!bz) g.pz = nz;
    else if (stepUp(bz, g.px, nz)) {
      g.pz = nz;
      g.py = bz.t;
    } else g.vz = 0;
    if (mag > 0.1 && !g.lock) g.ry = angLerp(g.ry, Math.atan2(dx, dz), Math.min(1, dt * 14));
    if (mag > 0.05 || Math.abs(g.vx) + Math.abs(g.vz) > 0.5) g.dirty = true;
    const fl = topAt(g.px, g.pz, g.py);
    let og = g.py <= fl + 0.05 && g.vy <= 0;
    if (!og && g.wasG && g.vy <= 0 && g.py > fl && g.py - fl <= STEP_H * 0.6) {
      g.py = fl;
      og = true;
    }
    if (og && (g.jumpBuf > 0 || jh)) {
      g.vy = JUMP;
      g.jumpBuf = 0;
    }
    if (!og || g.vy > 0) {
      const v0 = g.vy;
      g.vy = Math.max(TERM, g.vy - GRAV * dt);
      const ny = g.py + ((v0 + g.vy) / 2) * dt;
      if (g.vy <= 0 && ny <= fl) {
        g.py = fl;
        g.vy = 0;
        og = true;
      } else {
        og = false;
        g.py = ny;
        if (
          g.vy > 0 &&
          BOXES.some(
            (o) =>
              Math.abs(g.px - o.x) < o.hw + 0.6 &&
              Math.abs(g.pz - o.z) < o.hd + 0.6 &&
              g.py + PH >= o.b &&
              g.py + PH - v0 * dt < o.b + 0.01 &&
              o.b > 0,
          )
        )
          g.vy = 0;
      }
      g.dirty = true;
    } else g.py = fl;
    g.wasG = og;
  };
  const frame = (t) => {
    if (G !== g) return;
    const dt = Math.min(0.05, (t - g.last) / 1000);
    g.last = t;
    const W = el.clientWidth,
      H = el.clientHeight;
    if (W && H && (g.W !== W || g.H !== H)) {
      g.W = W;
      g.H = H;
      r.setSize(W, H, false);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
    }
    const K = g.keys;
    let ix = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0) + g.joy.x,
      iz = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0) + g.joy.y;
    const cy = Math.cos(g.yaw),
      sy = Math.sin(g.yaw);
    if (g.jumpReq) {
      g.jumpBuf = 0.1;
      g.jumpPress = true;
      g.jumpReq = false;
    }
    g.acc += dt;
    let n = 0;
    while (g.acc >= DT && n < 8) {
      stepPhys(DT, ix, iz, cy, sy);
      g.acc -= DT;
      n++;
    }
    if (n >= 8) g.acc = 0;
    if (g.lock) g.ry = angLerp(g.ry, g.yaw + Math.PI, Math.min(1, dt * 20));
    g.me3.position.set(g.px, g.py, g.pz);
    g.me3.rotation.y = g.ry;
    animRig(g.me3.userData, dt, {
      spd: Math.hypot(g.vx, g.vz),
      vy: g.vy,
      air: !g.wasG && !g.climbing && !g.mount,
      climb: g.climbing,
      cvy: g.cvy,
    });
    const k = 1 - Math.exp(-dt * 12);
    for (const id in g.others) {
      const o = g.others[id],
        p = o.m.position;
      let fresh = false;
      if (!o.init && (o.x || o.z || o.r || o.y)) {
        p.set(o.x, o.y, o.z);
        o.m.rotation.y = o.r;
        o.init = true;
        fresh = true;
      }
      const x0 = p.x,
        y0 = p.y,
        z0 = p.z;
      p.x += (o.x - p.x) * k;
      p.y += (o.y - p.y) * k;
      p.z += (o.z - p.z) * k;
      o.m.rotation.y = angLerp(o.m.rotation.y, o.r, k);
      const U = o.m.userData,
        an = U.an;
      if (an && o.init && !fresh && dt > 0) {
        const ks = 1 - Math.exp(-dt * 10);
        an.sp += (Math.hypot(p.x - x0, p.z - z0) / dt - an.sp) * ks;
        an.vyS += ((p.y - y0) / dt - an.vyS) * ks;
        const cl = !!o.cl;
        animRig(U, dt, {
          spd: an.sp,
          vy: an.vyS,
          air: !cl && Math.abs(an.vyS) > 20,
          climb: cl,
          cvy: cl ? an.vyS : 0,
        });
      }
    }
    if (g.ready && !g.failed && t - g.lastSend > 100 && (g.dirty || t - g.lastSend > 1000)) {
      g.lastSend = t;
      g.dirty = false;
      g.ch.send({
        type: "broadcast",
        event: "pos",
        payload: {
          k: g.me,
          x: +g.px.toFixed(2),
          y: +g.py.toFixed(2),
          z: +g.pz.toFixed(2),
          r: +g.ry.toFixed(2),
          cl: g.climbing ? 1 : 0,
        },
      });
    }
    const cp = Math.cos(g.pitch),
      sp2 = Math.sin(g.pitch),
      sh = g.lock ? Math.min(3, g.dist / 6) : 0,
      fx = g.px + cy * sh,
      fz = g.pz - sy * sh,
      d = g.dist;
    if (g.camY === undefined) g.camY = g.py;
    g.camY += (g.py - g.camY) * (1 - Math.exp(-dt * 10));
    cam.position.set(
      fx + Math.sin(g.yaw) * cp * d,
      Math.max(1, g.camY + 6 + sp2 * d),
      fz + Math.cos(g.yaw) * cp * d,
    );
    cam.lookAt(fx, g.camY + 6, fz);
    if (typeof updateLightningBolts === 'function') updateLightningBolts(sc, 0.016);
    r.render(sc, cam);
    if (!g.shown && g.ready && ++g.frames > 5 && t - g.t0 > 900) {
      g.shown = true;
      const L = $("loadScr");
      L.style.opacity = 0;
      setTimeout(() => {
        if (G === g) L.classList.add("hidden");
      }, 400);
    }
    g.raf = requestAnimationFrame(frame);
  };
  g.raf = requestAnimationFrame(frame);
}

function stopGame() {
  const g = G;
  if (!g) return;
  G = null;
  cancelAnimationFrame(g.raf);
  removeEventListener("keydown", g.kd);
  removeEventListener("keyup", g.ku);
  clearInterval(g.chatTimer);
  document.removeEventListener("pointerlockchange", g.plc);
  try {
    if (document.pointerLockElement) document.exitPointerLock();
  } catch (e) {}
  try {
    sb.removeChannel(g.ch);
  } catch (e) {}
  try {
    g.r.dispose();
    g.r.forceContextLoss();
    g.r.domElement.remove();
  } catch (e) {}
}

function heroFill() {
  const looks = [
    { torso: "#8bb04a", legL: "#4f7a2b", legR: "#4f7a2b" },
    { torso: "#6a9a3a", legL: "#3f6b2a", legR: "#3f6b2a" },
    { torso: "#5c8a4a", legL: "#2f5420", legR: "#2f5420" },
  ];
  const urls = looks
    .map((a) => {
      try {
        return snap(a, "full");
      } catch (e) {
        return "";
      }
    })
    .filter(Boolean);
  document
    .querySelectorAll(".heroAvs")
    .forEach((h) => (h.innerHTML = urls.map((u) => `<img src="${u}" alt="">`).join("")));
}

async function heroAcc() {
  try {
    await loadFaces();
    const ids = Object.keys(ACCDEF)
      .filter((k) => k[0] === "g" && ACC[k])
      .sort(() => Math.random() - 0.5)
      .slice(0, 5);
    if (!ids.length) return;
    const html = ids
      .map((id) => {
        const u = accThumb(id, "item");
        return u
          ? `<i class="acc" title="${esc(ACCDEF[id].name || "")}"><img src="${u}" alt=""></i>`
          : "";
      })
      .join("");
    if (html) document.querySelectorAll(".auth-bg").forEach((b) => (b.innerHTML = html));
  } catch (e) {}
}
