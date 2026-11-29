const DEF = {
  torso: "#6a9a3a",
  legL: "#4f7a2b",
  legR: "#4f7a2b",
  bg: "",
  face: "none",
  pyaw: 0,
  pz: 1,
  py: 0,
  px: 0,
};

const av = (a) => {
  const o = Object.assign({}, DEF, a || {});
  if (a && a.legs && !a.legL) o.legL = o.legR = a.legs;
  // Equipped catalog skin recolors the 3D model (torso + legs).
  if (o.skin && typeof ITEM !== "undefined" && ITEM[o.skin] && ITEM[o.skin].color) {
    const c = ITEM[o.skin].color;
    o.torso = c;
    o.legL = o.legR = isRainbow(c) ? "rainbow" : shade(c, -0.22);
  }
  return o;
};

const HTEX = {};

const PK = { R: 2.35, y0: 3.2, y1: 10.5, hip: 4.0, legZ: 1.0, faceY: 7.4, faceS: 4.4 };

// Full spectrum (matches the reference gradient)
const RAINBOW_STOPS = ["#ff0000", "#ff7a00", "#ffee00", "#00e676", "#00bcd4", "#2979ff", "#7c4dff", "#e040fb"];

const isRainbow = (c) => c === "rainbow" || c === "#rainbow" || c === "#ff00ff";

// ---- Chime: white pickle with red & blue paint splotches ----
const CHIME_COLOR = "#f4f6ff";
const isChime = (c) => c === CHIME_COLOR || c === "chime";
function paintChime(x, W, H, seed, avoid) {
  // Fewer, smaller splotches; `avoid` = {x,y,w,h} keeps the face area clean.
  let s = seed || 7;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cols = ["#e53935", "#1e5eff"];
  const u = Math.min(W, H);
  const n = Math.max(4, Math.round((W * H) / 52000));
  const clear = (px, py, r) => !avoid || Math.abs(px - avoid.x) > avoid.w / 2 + r * 2.4 || Math.abs(py - avoid.y) > avoid.h / 2 + r * 2.4;
  const blob = (px, py, r, col) => {
    x.fillStyle = col;
    x.beginPath(); x.ellipse(px, py, r, r * (0.8 + rnd() * 0.3), rnd() * 3, 0, 7); x.fill();
    const lobes = 4 + ((rnd() * 3) | 0);
    for (let k = 0; k < lobes; k++) {
      const a = rnd() * 6.283, d = r * (0.55 + rnd() * 0.45), lr = r * (0.3 + rnd() * 0.3);
      x.beginPath(); x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, lr, 0, 7); x.fill();
    }
    const dw = Math.max(1.5, r * 0.2), len = r * (0.8 + rnd() * 1.0);
    x.fillRect(px - dw / 2, py, dw, len);
    x.beginPath(); x.arc(px, py + len, dw * 0.8, 0, 7); x.fill();
    const specks = 3 + ((rnd() * 3) | 0);
    for (let k = 0; k < specks; k++) {
      const a = rnd() * 6.283, d = r * (1.3 + rnd() * 0.8), sr = Math.max(0.8, r * (0.05 + rnd() * 0.08));
      x.beginPath(); x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, sr, 0, 7); x.fill();
    }
    x.fillStyle = "rgba(255,255,255,0.35)"; // wet-paint gloss
    x.beginPath(); x.ellipse(px - r * 0.25, py - r * 0.3, r * 0.3, r * 0.18, -0.5, 0, 7); x.fill();
  };
  let placed = 0, tries = 0;
  while (placed < n && tries++ < n * 12) {
    const px = rnd() * W, py = rnd() * H, r = u * (0.035 + rnd() * 0.05);
    if (!clear(px, py, r)) continue;
    const col = cols[placed % 2];
    [-W, 0, W].forEach((off) => { if (off === 0 || Math.abs(px + off - W / 2) > W / 2 - r * 3) blob(px + off, py, r, col); });
    placed++;
  }
}
function chimeCanvas(w, h, seed) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = CHIME_COLOR; x.fillRect(0, 0, w, h);
  paintChime(x, w, h, seed || 11);
  return c;
}

// ---- Cob Clan: corn-yellow pickle covered in kernels ----
var COB_COLOR = "#f6c944";
function isCob(c) { return c === COB_COLOR || c === "cob"; }
function paintCob(x, W, H) {
  const cw = Math.max(6, W / 40), ch = cw * 1.12;
  for (let r = 0; r * ch < H + ch; r++) {
    for (let q = 0; q * cw < W + cw; q++) {
      const cx = (q + (r % 2 ? 0.5 : 0)) * cw + cw / 2, cy = r * ch + ch / 2;
      const g = x.createRadialGradient(cx - cw * 0.15, cy - ch * 0.2, 0.5, cx, cy, cw * 0.62);
      g.addColorStop(0, "#fff0a0"); g.addColorStop(0.55, COB_COLOR); g.addColorStop(1, "#c98f12");
      x.fillStyle = g;
      x.beginPath(); x.ellipse(cx, cy, cw * 0.47, ch * 0.47, 0, 0, 7); x.fill();
    }
  }
}
function cobCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = "#c98f12"; x.fillRect(0, 0, w, h);
  paintCob(x, w, h);
  return c;
}

function rainbowGradient(ctx, w, h, vertical) {
  const g = vertical
    ? ctx.createLinearGradient(0, 0, 0, h)
    : ctx.createLinearGradient(0, 0, w, 0);
  const n = RAINBOW_STOPS.length - 1;
  RAINBOW_STOPS.forEach((col, i) => g.addColorStop(i / n, col));
  return g;
}

function rainbowTex(w, h, vertical) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = rainbowGradient(x, w, h, vertical);
  x.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function shade(hex, k) {
  if (isRainbow(hex)) return "rainbow";
  if (isChime(hex)) return "chime";
  if (isCob(hex)) return "cob";
  const n = parseInt(String(hex).replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function faceCanvas(a) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d"),
    id = FACES[a.face] ? a.face : "none",
    f = FACES[id];
  if (f.draw) f.draw(x);
  else if (FIMG[id]) x.drawImage(FIMG[id], 0, 0, 512, 512);
  return c;
}

// The pickle's skin: base colour, bumps, and the face painted on the front (u = 0.25).
function headTex(a) {
  const k = a.torso + a.face;
  if (HTEX[k]) return HTEX[k];
  if (Object.keys(HTEX).length > 40) for (const x in HTEX) delete HTEX[x];
  const W = 1024,
    H = 512,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  if (isRainbow(a.torso)) {
    x.fillStyle = rainbowGradient(x, W, H, false);
    x.fillRect(0, 0, W, H);
  } else {
    x.fillStyle = a.torso;
    x.fillRect(0, 0, W, H);
  }
  let seed = 4242;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const patterned = isRainbow(a.torso) || isChime(a.torso) || isCob(a.torso),
    dark = patterned ? "rgba(0,0,0,0.12)" : shade(a.torso, -0.2),
    light = patterned ? "rgba(255,255,255,0.22)" : shade(a.torso, 0.18);
  const faceW = (PK.faceS / (2 * Math.PI * PK.R)) * W,
    faceH = (PK.faceS / (PK.y1 - PK.y0)) * H,
    fy = (1 - (PK.faceY - PK.y0) / (PK.y1 - PK.y0)) * H;
  if (isChime(a.torso)) paintChime(x, W, H, 21, { x: W * 0.25, y: fy, w: faceW, h: faceH });
  if (isCob(a.torso)) paintCob(x, W, H);
  for (let i = 0; i < 260; i++) {
    const px = rnd() * W,
      py = rnd() * H,
      r = 2 + rnd() * 3.5;
    if (Math.abs(px - W * 0.25) < faceW * 0.62 && Math.abs(py - fy) < faceH * 0.62) continue;
    x.fillStyle = dark;
    x.beginPath();
    x.ellipse(px, py, r, r * 0.8, 0, 0, 7);
    x.fill();
    x.fillStyle = light;
    x.beginPath();
    x.ellipse(px - r * 0.3, py - r * 0.35, r * 0.45, r * 0.35, 0, 0, 7);
    x.fill();
  }
  x.drawImage(faceCanvas(a), W * 0.25 - faceW / 2, fy - faceH / 2, faceW, faceH);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return (HTEX[k] = t);
}

const IC = {
  game: '<rect x="3" y="8" width="18" height="10" rx="4"/><path d="M8 11v4M6 13h4"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="14" r="1"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z"/>',
  cog: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9zM2 9h20"/>',
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c3 0 5 2 5 5"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  store: '<path d="M4 9l1.5-5h13L20 9M4 9h16M5 9v11h14V9M9 20v-6h6v6"/>',
  shirt: '<path d="M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3c-1 2-3 2-4 2s-3 0-4-2z"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9v1M15 9v1"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
};

const ic = (n) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

const FACETEX = {};

const FACES = {};

FACES.none = {
  name: "Default",
  n: 5001,
  draw(x) {
    x.fillStyle = x.strokeStyle = "#1a1a1a";
    x.lineWidth = 18;
    x.lineCap = "round";
    [150, 362].forEach((ex) => {
      x.beginPath();
      x.ellipse(ex, 140, 16, 38, 0, 0, 7);
      x.fill();
    });
    x.beginPath();
    x.arc(256, 215, 120, 0.22 * Math.PI, 0.78 * Math.PI);
    x.stroke();
  },
};

for (const k in FACEDATA) FACES[k] = { name: FACEDATA[k].n, img: FACEDATA[k].u };

const preload = () =>
  Promise.all([
    ...Object.keys(FACEDATA).map(
      (k) =>
        new Promise((r) => {
          const im = new Image();
          im.onload = im.onerror = () => {
            FIMG[k] = im;
            r();
          };
          im.src = FACEDATA[k].u;
        }),
    ),
  ]);

function faceTex(id) {
  id = FACES[id] ? id : "none";
  if (!FACETEX[id]) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d"),
      f = FACES[id];
    if (f.draw) f.draw(x);
    else if (FIMG[id]) x.drawImage(FIMG[id], 0, 0, 512, 512);
    FACETEX[id] = new THREE.CanvasTexture(c);
  }
  return FACETEX[id];
}

const LIMB = {
  LeftLeg: [0, PK.hip, -PK.legZ],
  RightLeg: [0, PK.hip, PK.legZ],
};

// Where accessories attach (in the avatar's body frame: +x forward, +y up, +z sideways).
const MALE_BOX = {
  Head: { c: new THREE.Vector3(0, 8.6, 0), m: 3.6 },
  Torso: { c: new THREE.Vector3(0, 6.9, 0), m: 5 },
  LeftLeg: { c: new THREE.Vector3(0, 2, -PK.legZ), m: 3.5 },
  RightLeg: { c: new THREE.Vector3(0, 2, PK.legZ), m: 3.5 },
};

let PK_GEO = null;

function pickleGeo() {
  if (PK_GEO) return PK_GEO;
  const pts = [],
    n = 36,
    p = 2.4;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      e = Math.pow(Math.abs(2 * t - 1), p);
    pts.push(
      new THREE.Vector2(PK.R * Math.pow(Math.max(0, 1 - e), 1 / p), PK.y0 + t * (PK.y1 - PK.y0)),
    );
  }
  return (PK_GEO = new THREE.LatheGeometry(pts, 40));
}

function skinMat(color) {
  if (isCob(color)) {
    const t = new THREE.CanvasTexture(cobCanvas(128, 256));
    t.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map: t });
  }
  if (isChime(color)) {
    const t = new THREE.CanvasTexture(chimeCanvas(128, 256, 5));
    t.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map: t });
  }
  if (isRainbow(color)) {
    return new THREE.MeshLambertMaterial({ map: rainbowTex(128, 256, true) });
  }
  return new THREE.MeshLambertMaterial({ color });
}

function legMesh(color) {
  const g = new THREE.Group(),
    m = skinMat(color),
    len = PK.hip - 0.35,
    leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, len, 10), m),
    foot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m);
  leg.position.y = -len / 2;
  foot.scale.set(0.95, 0.38, 0.6);
  foot.position.set(0.35, -PK.hip + 0.38, 0);
  g.add(leg, foot);
  return g;
}

// Arms hang from the sides of the pickle. The pivot is the shoulder, so rotation.z swings
// the arm forward/back and rotation.x spreads it outwards (side = -1 left, +1 right).
const ARM = { y: 6.6, z: 2.6, len: 2.7 };

function armMesh(color) {
  const g = new THREE.Group(),
    m = skinMat(color),
    arm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, ARM.len, 10), m),
    hand = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), m),
    shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), m);
  arm.position.y = -ARM.len / 2;
  hand.position.y = -ARM.len - 0.05;
  g.add(arm, hand, shoulder);
  return g;
}

function buildAvatar(a) {
  a = av(a);
  const root = new THREE.Group(),
    lean = new THREE.Group(),
    body = new THREE.Group();
  body.rotation.y = -Math.PI / 2;
  const limbs = {};
  const pickle = new THREE.Mesh(
    pickleGeo(),
    new THREE.MeshLambertMaterial({ map: headTex(a), side: THREE.DoubleSide }),
  );
  pickle.frustumCulled = false;
  body.add(pickle);
  // Mythic particle auras on the site avatar
  try {
    const sk = (a.skin || "").replace(/^pp-/, "");
    const mythicMap = {
      galaxy: "galaxy", voidstorm: "galaxy",
      rainbow: "rainbow",
      solar: "solar", aurora: "aurora", plasma: "plasma",
      comet: "comet", nebula: "nebula", chronos: "chronos",
      lightning: "lightning", blackhole: "blackhole",
      frost: "frost", meteor: "meteor", prism: "prism",
      shadow: "shadow", nova: "nova", chime: "chime", cyan: "cyan", glitch: "glitch", quake: "quake", bloom: "bloom", firstcode: "firstcode", cobclan: "cobclan",
    };
    let kind = mythicMap[sk];
    if (!kind) {
      if (a.torso === "#4a148c" || a.torso === "#0d1b2a") kind = "galaxy";
      else if (a.torso === "rainbow") kind = "rainbow";
      else if (a.torso === "#ff6d00") kind = "solar";
      else if (a.torso === "#00e5a8") kind = "aurora";
      else if (a.torso === "#d500f9") kind = "plasma";
      else if (a.torso === "#b3e5fc") kind = "comet";
      else if (a.torso === "#e040fb") kind = "nebula";
      else if (a.torso === "#ffd54f") kind = "chronos";
      else if (a.torso === "#ffe566") kind = "lightning";
      else if (a.torso === "#0a0a12") kind = "blackhole";
      else if (a.torso === "#80d8ff") kind = "frost";
      else if (a.torso === "#bf360c") kind = "meteor";
      else if (a.torso === "#e1bee7") kind = "prism";
      else if (a.torso === "#212121") kind = "shadow";
      else if (a.torso === "#fff59d") kind = "nova";
      else if (a.torso === CHIME_COLOR) kind = "chime";
    }
    if (kind === "lightning") {
      // Tiny 3D lightning bolt models (no particle points)
      const field = new THREE.Group();
      field.name = "tinyBolts";
      for (let i = 0; i < 14; i++) {
        const bolt = new THREE.Group();
        const cols = ["#ffffff", "#ffe566", "#fff59d", "#b3e5fc"];
        let x = 0, y = 0, z = 0;
        const segs = 6;
        const len = 0.9 + Math.random() * 0.5;
        for (let s = 0; s < segs; s++) {
          const dx = (Math.random() - 0.5) * 0.35;
          const dy = -(len / segs);
          const dz = (Math.random() - 0.5) * 0.35;
          const segLen = Math.hypot(dx, dy, dz) || 0.1;
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, segLen, 0.06),
            new THREE.MeshBasicMaterial({ color: cols[s % cols.length] }),
          );
          m.position.set(x + dx * 0.5, y + dy * 0.5, z + dz * 0.5);
          const dir = new THREE.Vector3(dx, dy, dz).normalize();
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          bolt.add(m);
          x += dx; y += dy; z += dz;
        }
        const a = (i / 14) * Math.PI * 2;
        const r = PK.R * (1.1 + Math.random() * 0.5);
        bolt.position.set(Math.cos(a) * r, (PK.y1 - PK.y0) * Math.random(), Math.sin(a) * r);
        field.add(bolt);
      }
      field.userData.bolts = field.children.slice();
      field.userData.t = 0;
      body.userData.boltField = field;
      body.add(field);
    }
    // Every mythic/secret skin (lightning included) sheds a world-space trail behind the pickle.
    // In body space the pickle faces +x, so the emitter sits at the back (-x), mid-height.
    if (kind && typeof SkinTrail !== "undefined") {
      const tr = SkinTrail.create(kind, { size: 2.4, color: a.torso, ref: 20 });
      tr.position.set(-PK.R * 0.9, (PK.y0 + PK.y1) / 2, 0);
      body.add(tr);
      body.userData.skinTrail = tr;
    }
  } catch (e) {}
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.42, 0.35, 8),
    isRainbow(a.torso)
      ? new THREE.MeshLambertMaterial({ map: rainbowTex(64, 64, true) })
      : isCob(a.torso)
        ? new THREE.MeshLambertMaterial({ color: "#4d8a28" })
      : isChime(a.torso)
        ? new THREE.MeshLambertMaterial({ color: "#d9dcec" })
        : new THREE.MeshLambertMaterial({ color: shade(a.torso, -0.35) }),
  );
  stem.position.y = PK.y1 + 0.02;
  body.add(stem);
  for (const p in LIMB) {
    const j = new THREE.Group();
    j.position.set(LIMB[p][0], LIMB[p][1], LIMB[p][2]);
    j.add(legMesh(p === "LeftLeg" ? a.legL : a.legR));
    body.add(j);
    limbs[p] = j;
  }
  [
    ["LeftArm", -1],
    ["RightArm", 1],
  ].forEach(([p, side]) => {
    const j = new THREE.Group();
    j.position.set(0, ARM.y, side * ARM.z);
    j.rotation.x = -side * 0.08;
    j.add(armMesh(a.torso));
    body.add(j);
    limbs[p] = j;
  });
  (a.acc || []).forEach((id) => {
    const n = accAttach(id, a.gender);
    if (!n) return;
    const D = ACCDEF[id],
      pv = D && D.p && LIMB[D.p.part];
    if (pv && limbs[D.p.part]) {
      n.position.x -= pv[0];
      n.position.y -= pv[1];
      n.position.z -= pv[2];
      limbs[D.p.part].add(n);
    } else body.add(n);
  });
  lean.add(body);
  root.add(lean);
  root.userData.rig = { lean, body, limbs, fbx: null, walk: null };
  return root;
}

function mkScene() {
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x667788, 0.95));
  const d = new THREE.DirectionalLight(0xffffff, 0.8);
  d.position.set(3, 8, 10);
  s.add(d);
  return s;
}

let snapR, snapS;

const SNAP = new Map();

function snap(a, mode) {
  a = av(a);
  const key = mode + JSON.stringify(a);
  if (SNAP.size > 150) SNAP.clear();
  if (SNAP.has(key)) return SNAP.get(key);
  let url = "";
  try {
    const head = mode === "head",
      item = mode[0] === "i",
      skin = mode === "skin" || mode === "skinL",
      W = head ? 192 : skin ? (mode === "skinL" ? 440 : 200) : item ? (mode === "itemL" ? 440 : 200) : 240,
      H = mode === "full" ? 380 : W;
    if (!snapR) {
      snapR = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      snapS = mkScene();
    }
    snapR.setPixelRatio(1);
    snapR.setSize(W, H, false);
    const cy = head ? 7.5 - a.py : skin ? 5.4 : item ? 7.7 : 5.05,
      hh = head ? 2.7 / a.pz : skin ? 6.2 : item ? 2.8 : 5.5,
      hw = (hh * W) / H,
      px = head ? -a.px : 0;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 100);
    cam.position.set(px, cy, 20);
    cam.lookAt(px, cy, 0);
    const r = buildAvatar(a);
    r.rotation.y = head ? a.pyaw : skin ? 0.35 : item ? 0 : 0.35;
    snapS.add(r);
    snapR.render(snapS, cam);
    url = snapR.domElement.toDataURL();
    snapS.remove(r);
  } catch (e) {
    console.error(e);
    url = "";
  }
  SNAP.set(key, url);
  return url;
}

function drawAv(el, a, n) {
  const u = snap(a, "full");
  el.style.background = (a && a.bg) || colorFor(n || "x");
  el.innerHTML = u
    ? `<img src="${u}" style="width:100%;height:100%;object-fit:contain" alt="avatar">`
    : "";
}


window.updateLightningBolts = function (root, dt) {
  if (!root) return;
  root.traverse((o) => {
    if (o.userData && o.userData.bolts) {
      o.userData.t = (o.userData.t || 0) + (dt || 0.016);
      o.userData.bolts.forEach((b, i) => {
        const t = o.userData.t;
        const a = t * (1.2 + i * 0.07) + i;
        const r = PK.R * (1.15 + 0.35 * Math.sin(t * 2 + i));
        b.position.x = Math.cos(a) * r;
        b.position.z = Math.sin(a) * r;
        b.position.y = ((i / 14) * (PK.y1 - PK.y0) + t * 1.5) % (PK.y1 - PK.y0 + 0.5);
        b.rotation.y = a;
        b.visible = Math.sin(t * 14 + i * 3) > -0.4;
      });
    }
  });
};
