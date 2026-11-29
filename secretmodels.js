/* Secret-skin models: detailed, shaded, glowing, animated.
 *
 *   SecretModels.gun(kind)  -> Group facing +x, userData.muzzle at the tip   (Hungry)
 *   SecretModels.car(kind)  -> Group facing +z, hull top ≈ y 0.95            (Racers)
 *   SecretModels.tick(g, t, dt)  call every frame to animate (safe on anything)
 *
 * kinds: lightning, blackhole, frost, meteor, prism, shadow, nova.
 * gun()/car() return null for any other kind so callers can fall back.
 * Needs THREE r128 and a lit scene (uses Phong materials + unlit glow parts).
 */
(function (G) {
  "use strict";

  const SECRET = ["lightning", "blackhole", "frost", "meteor", "prism", "shadow", "nova", "chime", "cyan", "glitch", "quake", "bloom", "firstcode", "cobclan"];
  const TAU = Math.PI * 2;

  // ---------- textures ----------
  const TEX = {};
  function cvs(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return [c, c.getContext("2d")];
  }
  function glowTex() {
    if (TEX.glow) return TEX.glow;
    const [c, x] = cvs(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.5)");
    g.addColorStop(0.65, "rgba(255,255,255,0.1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (TEX.glow = new THREE.CanvasTexture(c));
  }
  // accretion-disc look: hot white inner edge → orange → magenta → violet → clear, with swirl streaks
  function discTex(innerRatio) {
    const key = "disc" + innerRatio;
    if (TEX[key]) return TEX[key];
    const [c, x] = cvs(256, 256);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    const r = innerRatio;
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(Math.max(0, r - 0.01), "rgba(0,0,0,0)");
    g.addColorStop(r, "#fff8e1");
    g.addColorStop(r + (1 - r) * 0.18, "#ffab40");
    g.addColorStop(r + (1 - r) * 0.5, "#e040fb");
    g.addColorStop(r + (1 - r) * 0.8, "#4a148c");
    g.addColorStop(1, "rgba(30,0,60,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const rad = 128 * (r + Math.random() * (1 - r) * 0.9), a0 = Math.random() * TAU;
      x.strokeStyle = "rgba(255,255,255," + (0.05 + Math.random() * 0.12) + ")";
      x.lineWidth = 1 + Math.random() * 2;
      x.beginPath(); x.arc(128, 128, rad, a0, a0 + 0.4 + Math.random() * 1.2); x.stroke();
    }
    return (TEX[key] = new THREE.CanvasTexture(c));
  }

  // ---------- materials / small builders ----------
  function mat(color, o) {
    o = o || {};
    return new THREE.MeshPhongMaterial({
      color, emissive: o.em || 0x000000, shininess: o.sh == null ? 70 : o.sh,
      specular: o.spec == null ? 0x555555 : o.spec, flatShading: !!o.flat,
      transparent: o.op != null && o.op < 1, opacity: o.op == null ? 1 : o.op,
      side: o.side || THREE.FrontSide,
    });
  }
  const glow = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: op != null && op < 1, opacity: op == null ? 1 : op });
  function add(color, op) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op == null ? 0.5 : op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }
  function mesh(geo, m, x, y, z) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x || 0, y || 0, z || 0);
    return o;
  }
  function halo(color, size, op, normal) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex(), color, transparent: true, opacity: op == null ? 0.8 : op, depthWrite: false,
      blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending,
    }));
    s.scale.set(size, size, 1);
    return s;
  }
  // thin glowing bar between two points
  function bar(a, b, w, material) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), material);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
  }
  // jagged lightning arc between two points; call .update() to re-roll the zigzag
  function arc(a, b, segs, w) {
    const grp = new THREE.Group();
    const core = glow("#ffffff"), halo2 = add("#ffe566", 0.55);
    const bars = [];
    for (let i = 0; i < segs; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(w, 1, w), core);
      const h = new THREE.Mesh(new THREE.BoxGeometry(w * 3.2, 1, w * 3.2), halo2);
      grp.add(c, h);
      bars.push([c, h]);
    }
    const p = [], up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion();
    function update(amp) {
      amp = amp == null ? 0.22 : amp;
      p.length = 0;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, e = i === 0 || i === segs ? 0 : 1;
        p.push(new THREE.Vector3().lerpVectors(a, b, t).add(
          new THREE.Vector3((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp).multiplyScalar(e)));
      }
      for (let i = 0; i < segs; i++) {
        d.subVectors(p[i + 1], p[i]);
        const len = d.length() || 0.01;
        q.setFromUnitVectors(up, d.normalize());
        bars[i].forEach((m) => {
          m.position.copy(p[i]).addScaledVector(d, len * 0.5);
          m.quaternion.copy(q);
          m.scale.y = len;
        });
      }
    }
    update();
    grp.userData.update = update;
    grp.userData.a = a; grp.userData.b = b; grp.userData.points = p;
    return grp;
  }
  // radiating star: bright core + rays; userData.spin for tick
  function star(size, c1, c2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.5 * size, 16, 12), glow("#fffde7")));
    const rays = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const long = i % 2 === 0;
      const ray = mesh(new THREE.ConeGeometry(0.14 * size, (long ? 2.1 : 1.4) * size, 5), glow(long ? c1 : c2, 0.95));
      const a = (i / 10) * TAU;
      ray.position.set(Math.cos(a) * (long ? 1.0 : 0.75) * size, Math.sin(a) * (long ? 1.0 : 0.75) * size, 0);
      ray.rotation.z = a - Math.PI / 2;
      rays.add(ray);
    }
    g.add(rays);
    g.add(halo(c1, 3.4 * size, 0.55));
    g.userData.rays = rays;
    return g;
  }
  function nozzle(color, glowColor, r) {
    r = r || 0.3;
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(r, r * 1.25, 0.7, 14).rotateX(Math.PI / 2), mat("#1b1b22", { sh: 80 })));
    g.add(mesh(new THREE.TorusGeometry(r * 1.05, 0.05, 8, 18), glow(color), 0, 0, -0.34));
    const disc = mesh(new THREE.CircleGeometry(r * 0.85, 16).rotateY(Math.PI), glow(glowColor), 0, 0, -0.36);
    g.add(disc, halo(glowColor, r * 5, 0.7));
    g.children[g.children.length - 1].position.z = -0.6;
    return g;
  }
  // extruded top-down hull. half = [[x,z],…] right side from nose (x≈0) to tail (x≈0)
  function hull(half, depth, top, material, bevel, flat) {
    const s = new THREE.Shape();
    s.moveTo(half[0][0], half[0][1]);
    for (let i = 1; i < half.length; i++) s.lineTo(half[i][0], half[i][1]);
    for (let i = half.length - 2; i >= 1; i--) s.lineTo(-half[i][0], half[i][1]);
    s.closePath();
    const b = bevel == null ? 0.08 : bevel;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: flat ? 1 : 3, curveSegments: 8,
    });
    geo.rotateX(Math.PI / 2); // shape-y → world z, extrusion → down
    geo.translate(0, top, 0);
    if (!flat) geo.computeVertexNormals();
    material.flatShading = !!flat;
    return new THREE.Mesh(geo, material);
  }
  // seat tub: rails + seat back so the driver looks like they're sitting in it
  function cockpit(color, trim) {
    const g = new THREE.Group();
    const m = mat(color, { sh: 90 });
    [-1, 1].forEach((s) => {
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.34, 2.3), m, s * 0.98, 1.02, -0.15));
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.06, 2.3), glow(trim), s * 0.98, 1.21, -0.15));
    });
    g.add(mesh(new THREE.BoxGeometry(1.9, 0.9, 0.2), m, 0, 1.3, -1.15));
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.06, 0.05), glow(trim), 0, 1.78, -1.15));
    return g;
  }
  function underglow(color, w, l, op) {
    const m = mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), add(color, op == null ? 0.4 : op), 0, 0.15, 0);
    m.scale.set(w, 1, l);
    return m;
  }
  function eachMat(root, fn) {
    root.traverse((o) => { if (o.material) fn(o.material, o); });
  }
  function lumpy(geo, amp, seed) {
    const p = geo.attributes.position, v = new THREE.Vector3();
    const map = {};
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = v.x.toFixed(3) + "," + v.y.toFixed(3) + "," + v.z.toFixed(3);
      if (map[k] == null) map[k] = 1 - amp + ((Math.sin(seed + v.x * 7.3) * Math.cos(seed + v.y * 5.1 + v.z * 3.7) + 1) / 2) * amp * 2;
      v.multiplyScalar(map[k]);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // =====================================================================
  //                               GUNS  (+x)
  // =====================================================================
  const GUN = {
    lightning() {
      const g = new THREE.Group();
      const dark = mat("#1b1f36", { sh: 100, spec: 0x888899 });
      g.add(mesh(new THREE.BoxGeometry(1.5, 0.5, 0.46), dark, 0.75, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(1.3, 0.07, 0.5), glow("#ffe566"), 0.8, 0.26, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.6, 12).rotateZ(Math.PI / 2), mat("#9aa0b8", { sh: 120 }), 2.0, 0, 0));
      for (let i = 0; i < 4; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.3 - i * 0.02, 0.06, 8, 18).rotateY(Math.PI / 2), glow(i % 2 ? "#ffffff" : "#ffe566"), 1.45 + i * 0.36, 0, 0);
        g.add(ring);
      }
      g.add(mesh(new THREE.SphereGeometry(0.22, 14, 10), glow("#ffffff"), 2.95, 0, 0));
      const h = halo("#ffe566", 1.5, 0.8); h.position.set(2.95, 0, 0); g.add(h);
      const arcs = [0, 1, 2].map((i) => {
        const a = arc(new THREE.Vector3(1.5 + i * 0.4, 0.3 * (i % 2 ? 1 : -1), 0.1), new THREE.Vector3(2.95, 0, 0), 5, 0.035);
        g.add(a);
        return a;
      });
      g.userData.tick = (t) => {
        h.scale.setScalar(1.3 + Math.sin(t * 25) * 0.25);
        arcs.forEach((a, i) => { a.visible = Math.sin(t * 22 + i * 2.3) > -0.35; if (Math.random() < 0.3) a.userData.update(0.25); });
      };
      return [g, 3.25];
    },
    blackhole() {
      const g = new THREE.Group();
      g.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.6, 14).rotateZ(Math.PI / 2), mat("#0b0714", { sh: 120, em: 0x120626 }), 0.8, 0, 0));
      [0.3, 0.7, 1.1].forEach((x) => g.add(mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 20).rotateY(Math.PI / 2), glow("#7c4dff"), x, 0, 0)));
      g.add(mesh(new THREE.SphereGeometry(0.46, 20, 16), glow("#000000"), 1.95, 0, 0));
      const photon = mesh(new THREE.TorusGeometry(0.54, 0.04, 8, 36).rotateY(Math.PI / 2), glow("#ffe082"), 1.95, 0, 0);
      const disc = mesh(new THREE.RingGeometry(0.58, 1.25, 48).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({
        map: discTex(0.46), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }), 1.95, 0, 0);
      const h = halo("#7c4dff", 2.6, 0.55); h.position.set(1.95, 0, 0);
      g.add(photon, disc, h);
      g.userData.tick = (t) => { disc.rotation.x = t * 2.4; photon.rotation.x = -t * 1.2; h.scale.setScalar(2.4 + Math.sin(t * 3) * 0.25); };
      return [g, 2.75];
    },
    frost() {
      const g = new THREE.Group();
      const ice = mat("#9ad9ff", { sh: 160, spec: 0xffffff, op: 0.88, em: 0x0b3d6b, flat: true });
      g.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.7, 6).rotateZ(Math.PI / 2), ice, 0.85, 0, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 6).rotateZ(Math.PI / 2), add("#e1f5fe", 0.8), 0.9, 0, 0));
      const shards = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU, s = mesh(new THREE.ConeGeometry(0.17, 1.25, 5).rotateZ(-Math.PI / 2), mat("#d6f4ff", { sh: 200, spec: 0xffffff, op: 0.92, em: 0x2a6f9e, flat: true }), 2.1, 0, 0);
        s.position.y = Math.cos(a) * 0.22; s.position.z = Math.sin(a) * 0.22;
        s.rotation.y = Math.sin(a) * 0.22; s.rotation.z = -Math.PI / 2 * 0 + Math.cos(a) * 0.22;
        shards.add(s);
      }
      g.add(shards);
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.1, 0.55 + i * 0.12, 5).rotateX(Math.PI), ice, 0.5 + i * 0.5, -0.4, 0));
      const core = mesh(new THREE.OctahedronGeometry(0.28, 0), glow("#ffffff"), 1.8, 0, 0);
      const h = halo("#80d8ff", 1.8, 0.7); h.position.set(2.0, 0, 0);
      g.add(core, h);
      g.userData.tick = (t) => { core.rotation.x = t * 2; core.rotation.y = t * 1.3; h.scale.setScalar(1.6 + Math.sin(t * 4) * 0.2); shards.rotation.x = Math.sin(t * 1.5) * 0.06; };
      return [g, 2.85];
    },
    meteor() {
      const g = new THREE.Group();
      const rock = mesh(lumpy(new THREE.IcosahedronGeometry(0.75, 1), 0.16, 3), mat("#3b2a24", { sh: 6, flat: true, spec: 0x221100 }), 0.9, 0, 0);
      rock.scale.set(1.55, 0.78, 0.82);
      g.add(rock);
      const lava = glow("#ff8a1f");
      [[0.4, 0.5, 0.2, 0.7], [1.0, 0.55, -0.2, -0.5], [1.5, 0.35, 0.3, 1.1], [0.8, -0.2, 0.55, 0.2], [1.3, 0.2, -0.5, -1]].forEach(([x, y, z, r]) => {
        const c = mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), lava, x, y, z);
        c.rotation.z = r; c.rotation.y = r * 0.7; g.add(c);
      });
      const mouth = mesh(new THREE.SphereGeometry(0.34, 14, 10), glow("#ffab00"), 2.0, 0, 0);
      const h = halo("#ff6d00", 2.2, 0.85); h.position.set(2.0, 0, 0);
      g.add(mouth, h);
      const chips = [0, 1, 2].map((i) => { const c = mesh(new THREE.DodecahedronGeometry(0.13, 0), mat("#4e342e", { flat: true, sh: 4 })); g.add(c); return c; });
      g.userData.tick = (t) => {
        h.scale.setScalar(2.0 + Math.sin(t * 9) * 0.3);
        chips.forEach((c, i) => { const a = t * 2.5 + i * 2.1; c.position.set(1.0 + Math.cos(a * 0.7) * 0.2, Math.sin(a) * 0.75, Math.cos(a) * 0.75); c.rotation.set(a, a * 1.3, 0); });
      };
      return [g, 2.35];
    },
    prism() {
      const g = new THREE.Group();
      g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.0, 3).rotateZ(Math.PI / 2), mat("#f3eaff", { sh: 220, spec: 0xffffff, op: 0.72, em: 0x221133, flat: true }), 1.0, 0, 0));
      const coreMat = glow("#ff4081");
      g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 8).rotateZ(Math.PI / 2), coreMat, 1.0, 0, 0));
      const cry = new THREE.Group();
      const parts = [];
      for (let i = 0; i < 2; i++) {
        const c = mesh(new THREE.ConeGeometry(0.34, 0.85, 4).rotateZ(i ? Math.PI / 2 : -Math.PI / 2), glow("#ffffff", 0.92), i ? 2.15 : 2.95, 0, 0);
        parts.push(c); cry.add(c);
      }
      cry.position.x = 0; g.add(cry);
      const h = halo("#ffffff", 1.9, 0.7); h.position.set(2.55, 0, 0); g.add(h);
      const col = new THREE.Color();
      g.userData.tick = (t) => {
        col.setHSL((t * 0.25) % 1, 1, 0.6); coreMat.color.copy(col); h.material.color.copy(col);
        parts.forEach((p, i) => p.material.color.setHSL((t * 0.25 + i * 0.5) % 1, 1, 0.65));
        cry.rotation.x = t * 2.2;
      };
      return [g, 3.15];
    },
    shadow() {
      const g = new THREE.Group();
      g.add(mesh(new THREE.ConeGeometry(0.4, 1.9, 10).rotateZ(-Math.PI / 2), mat("#09060e", { sh: 20, em: 0x1a0830 }), 0.95, 0, 0));
      g.add(mesh(new THREE.SphereGeometry(0.34, 14, 10), mat("#0d0814", { sh: 30, em: 0x240a44 }), 0.1, 0, 0));
      const eye = mesh(new THREE.SphereGeometry(0.15, 10, 8), glow("#e1bee7"), 1.1, 0.22, 0.2);
      const eye2 = eye.clone(); eye2.position.z = -0.2;
      const h = halo("#b388ff", 1.3, 0.8); h.position.set(1.1, 0.22, 0);
      const smoke = halo("#05030a", 3.2, 0.5, true); smoke.position.set(1.0, 0, 0);
      g.add(eye, eye2, h, smoke);
      const chains = [0, 1, 2, 3].map((k) => {
        const c = [];
        for (let i = 0; i < 6; i++) {
          const s = mesh(new THREE.SphereGeometry(0.2 - i * 0.025, 8, 6), glow(i % 2 ? "#1a0a2e" : "#05030a", 0.9));
          g.add(s); c.push(s);
        }
        return c;
      });
      g.userData.tick = (t) => {
        h.scale.setScalar(1.2 + Math.sin(t * 6) * 0.2);
        chains.forEach((c, k) => c.forEach((s, i) => {
          const ph = t * 2.5 + k * 1.6 + i * 0.6, spread = k * 1.57;
          s.position.set(1.5 + i * 0.28 * 0.8, Math.sin(ph) * 0.14 * (i + 1) * 0.7 + 0.1, Math.cos(spread) * 0.3 + Math.cos(ph) * 0.12 * (i + 1) * 0.7);
        }));
      };
      return [g, 2.25];
    },
    nova() {
      const g = new THREE.Group();
      const gold = mat("#e8b84a", { sh: 140, spec: 0xfff1b0, em: 0x3a2a00 });
      g.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.4, 16).rotateZ(Math.PI / 2), gold, 0.7, 0, 0));
      [0.2, 0.7, 1.2].forEach((x) => g.add(mesh(new THREE.TorusGeometry(0.37, 0.05, 8, 20).rotateY(Math.PI / 2), glow("#fff3b0"), x, 0, 0)));
      const st = star(0.62, "#ffca28", "#ff9800");
      st.position.set(2.0, 0, 0); g.add(st);
      const orbit = mesh(new THREE.TorusGeometry(0.95, 0.03, 6, 40), glow("#ffe082", 0.8), 2.0, 0, 0);
      g.add(orbit);
      g.userData.tick = (t) => { st.userData.rays.rotation.z = t * 2; st.scale.setScalar(1 + Math.sin(t * 6) * 0.08); orbit.rotation.x = t * 1.5; orbit.rotation.y = t * 0.9; };
      return [g, 2.95];
    },
  };

  function gun(kind) {
    if (!GUN[kind]) return null;
    const out = GUN[kind]();
    const g = out[0];
    const muzzle = new THREE.Object3D();
    muzzle.position.set(out[1], 0, 0);
    g.add(muzzle);
    g.userData.muzzle = muzzle;
    g.userData.secretModel = kind;
    return g;
  }

  // =====================================================================
  //                            CARS  (+z forward)
  // =====================================================================
  const CAR = {
    lightning() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.9], [0.45, 2.3], [0.95, 1.0], [1.05, -0.6], [1.4, -1.9], [0.7, -2.35], [0, -2.0]], 0.45, 0.95,
        mat("#141a33", { sh: 110, spec: 0x9999aa, em: 0x070a1c })));
      g.add(cockpit("#1d2447", "#ffe566"));
      [-1, 1].forEach((s) => {
        g.add(bar(new THREE.Vector3(s * 0.72, 0.99, 1.7), new THREE.Vector3(s * 0.95, 0.99, -1.6), 0.07, glow("#ffe566")));
        const wing = mesh(new THREE.BoxGeometry(0.1, 1.0, 1.4), mat("#0f1430", { sh: 100 }), s * 1.35, 1.35, -1.9);
        wing.rotation.z = -s * 0.3; wing.rotation.x = 0.25;
        g.add(wing, mesh(new THREE.BoxGeometry(0.12, 0.06, 1.4), glow("#ffe566"), s * 1.5, 1.82, -1.9).rotateZ(-s * 0.3));
        const coil = new THREE.Group();
        coil.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.9, 10), mat("#2a2f55", { sh: 100 }), 0, 0.2, 0));
        for (let i = 0; i < 3; i++) coil.add(mesh(new THREE.TorusGeometry(0.22 - i * 0.02, 0.05, 6, 14).rotateX(Math.PI / 2), glow(i % 2 ? "#fff" : "#ffe566"), 0, 0.0 + i * 0.28, 0));
        coil.add(mesh(new THREE.SphereGeometry(0.24, 14, 10), glow("#ffffff"), 0, 0.82, 0));
        const h = halo("#ffe566", 1.5, 0.85); h.position.y = 0.82; coil.add(h);
        coil.position.set(s * 1.25, 1.0, -1.55);
        g.add(coil);
      });
      const a1 = arc(new THREE.Vector3(-1.25, 1.82, -1.55), new THREE.Vector3(1.25, 1.82, -1.55), 8, 0.05);
      const a2 = arc(new THREE.Vector3(-1.25, 1.82, -1.55), new THREE.Vector3(1.25, 1.82, -1.55), 8, 0.04);
      g.add(a1, a2);
      [-1, 1].forEach((s) => { g.add(mesh(new THREE.BoxGeometry(0.4, 0.08, 0.1), glow("#fff7b0"), s * 0.45, 0.98, 2.62)); const n = nozzle("#ffe566", "#fff59d"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });
      const ug = underglow("#ffe566", 1.2, 2.2, 0.35); g.add(ug);
      g.userData.tick = (t) => {
        a1.visible = Math.sin(t * 20) > -0.5; a2.visible = Math.sin(t * 17 + 2) > -0.3;
        if (Math.random() < 0.4) a1.userData.update(0.3);
        if (Math.random() < 0.4) a2.userData.update(0.4);
        ug.material.opacity = 0.3 + Math.sin(t * 12) * 0.12;
      };
      return g;
    },
    blackhole() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.7], [0.7, 2.2], [1.15, 0.8], [1.15, -1.0], [0.8, -2.2], [0, -2.5]], 0.5, 0.95,
        mat("#07050f", { sh: 140, spec: 0x7755aa, em: 0x15072c }), 0.14));
      g.add(cockpit("#120a24", "#b388ff"));
      const spinG = new THREE.Group();
      const disc = mesh(new THREE.RingGeometry(1.55, 3.1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
        map: discTex(0.5), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }), 0, 0.72, 0);
      spinG.add(disc);
      g.add(spinG);
      g.add(mesh(new THREE.SphereGeometry(0.48, 20, 16), glow("#000000"), 0, 0.98, 2.35));
      const photon = mesh(new THREE.TorusGeometry(0.58, 0.04, 8, 32), glow("#ffe082"), 0, 0.98, 2.35);
      g.add(photon);
      const ph = halo("#7c4dff", 2.4, 0.6); ph.position.set(0, 0.98, 2.35); g.add(ph);
      const lens = mesh(new THREE.TorusGeometry(1.0, 0.06, 8, 40), glow("#7c4dff", 0.85), 0, 1.4, -2.5);
      g.add(lens);
      [-1, 1].forEach((s) => { const n = nozzle("#7c4dff", "#d1a8ff"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });
      const ug = underglow("#7c4dff", 1.5, 2.6, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        spinG.rotation.y = t * 1.6; photon.rotation.z = t * 2; lens.rotation.z = -t * 1.4;
        ph.scale.setScalar(2.2 + Math.sin(t * 3) * 0.25); ug.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.1;
      };
      return g;
    },
    frost() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.0], [0.5, 2.2], [1.0, 0.6], [1.1, -1.2], [0.6, -2.3], [0, -1.9]], 0.5, 0.95,
        mat("#8fd3ff", { sh: 170, spec: 0xffffff, op: 0.9, em: 0x0b3d6b }), 0.1, true));
      const inner = hull([[0, 2.5], [0.4, 1.8], [0.8, 0.5], [0.9, -1.0], [0.45, -1.9], [0, -1.5]], 0.3, 0.9, add("#e1f5fe", 0.55), 0, false);
      g.add(inner);
      g.add(cockpit("#6bb8e8", "#e1f5fe"));
      const crystals = [];
      const cm = () => mat("#d6f4ff", { sh: 220, spec: 0xffffff, op: 0.92, em: 0x2a6f9e, flat: true });
      [-1, 1].forEach((s) => {
        [[1.15, 1.3, 0.9, 0.5], [1.25, 0.4, 1.2, 0.55], [1.3, -0.6, 1.4, 0.6], [1.15, -1.5, 1.1, 0.5]].forEach(([x, z, h, r], i) => {
          const c = mesh(new THREE.ConeGeometry(r * 0.38, h, 5), cm(), s * x, 1.15 + h * 0.15, z);
          c.rotation.z = -s * 0.35; c.rotation.x = (i % 2 ? 1 : -1) * 0.1;
          g.add(c); crystals.push(c);
        });
        g.add(mesh(new THREE.BoxGeometry(0.06, 0.12, 4.0), mat("#e1f5fe", { sh: 200 }), s * 0.85, 0.3, 0));
      });
      [[0, -2.1, 1.7, 0.5], [-0.5, -2.0, 1.2, 0.35], [0.5, -2.0, 1.3, 0.38]].forEach(([x, z, h, r]) => {
        const c = mesh(new THREE.ConeGeometry(r * 0.5, h, 5), cm(), x, 1.5, z); c.rotation.x = -0.35; g.add(c); crystals.push(c);
      });
      for (let i = -1; i <= 1; i++) { const ic = mesh(new THREE.ConeGeometry(0.14, 0.9 - Math.abs(i) * 0.2, 5).rotateX(Math.PI / 2), cm(), i * 0.4, 0.75, 3.0); g.add(ic); }
      [-1, 1].forEach((s) => { const n = nozzle("#80d8ff", "#e1f5fe"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });
      const ug = underglow("#80d8ff", 1.3, 2.4, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        crystals.forEach((c, i) => { c.material.emissiveIntensity = 0.7 + Math.sin(t * 3 + i) * 0.4; });
        ug.material.opacity = 0.35 + Math.sin(t * 2) * 0.1;
      };
      return g;
    },
    meteor() {
      const g = new THREE.Group();
      const body = mesh(lumpy(new THREE.IcosahedronGeometry(1.5, 2), 0.1, 7), mat("#3b2a24", { sh: 6, flat: true, spec: 0x221100 }), 0, 0.5, 0);
      body.scale.set(1.0, 0.27, 1.75);
      g.add(body);
      g.add(cockpit("#4a3228", "#ff8a1f"));
      const lava = glow("#ff8a1f"), veins = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + Math.random() * 0.3, rx = 0.9 + Math.random() * 0.25, rz = 1.5 + Math.random() * 0.4;
        const v = mesh(new THREE.BoxGeometry(0.5 + Math.random() * 0.4, 0.05, 0.05), lava, Math.cos(a) * rx, 0.74 - Math.abs(Math.cos(a)) * 0.12, Math.sin(a) * rz);
        v.rotation.y = -a + Math.PI / 2 + (Math.random() - 0.5); g.add(v); veins.push(v);
      }
      [[-1.1, 0.95, 0.9], [1.15, 0.9, 0.2], [-0.9, 0.95, -1.4], [0.8, 0.95, -1.5], [0.2, 0.95, 2.0]].forEach(([x, y, z], i) => {
        const r = mesh(new THREE.DodecahedronGeometry(0.28 + (i % 2) * 0.1, 0), mat("#4e342e", { flat: true, sh: 4 }), x, y, z);
        r.rotation.set(i, i * 2, 0); g.add(r);
      });
      const core = mesh(new THREE.SphereGeometry(0.5, 14, 10), glow("#ffab00"), 0, 0.7, -2.3);
      const ch = halo("#ff6d00", 3.0, 0.8); ch.position.set(0, 0.7, -2.3);
      g.add(core, ch);
      [-1, 1].forEach((s) => { const n = nozzle("#ff6d00", "#ffd740"); n.position.set(s * 0.7, 0.62, -2.05); g.add(n); });
      const ug = underglow("#ff6d00", 1.3, 2.4, 0.45); g.add(ug);
      const chips = [0, 1, 2, 3].map((i) => { const c = mesh(new THREE.DodecahedronGeometry(0.2, 0), mat("#4e342e", { flat: true, sh: 4 })); g.add(c); return c; });
      g.userData.tick = (t) => {
        ch.scale.setScalar(2.8 + Math.sin(t * 8) * 0.4); ug.material.opacity = 0.4 + Math.sin(t * 6) * 0.12;
        veins.forEach((v, i) => { v.material.color.setRGB(1, 0.45 + 0.25 * Math.sin(t * 4 + i), 0.05); });
        chips.forEach((c, i) => { const a = t * 1.4 + i * 1.57; c.position.set(Math.cos(a) * 2.3, 0.9 + Math.sin(t * 3 + i) * 0.2, Math.sin(a) * 3.0); c.rotation.set(a * 2, a, 0); });
      };
      return g;
    },
    prism() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.0], [0.8, 1.2], [1.1, -0.6], [0.7, -2.3], [0, -2.0]], 0.5, 0.95,
        mat("#f2e9ff", { sh: 230, spec: 0xffffff, op: 0.8, em: 0x201433 }), 0.1, true));
      g.add(cockpit("#d9c9f5", "#ffffff"));
      const edges = [];
      [-1, 1].forEach((s) => {
        const pts = [[0.8, 1.2], [1.1, -0.6], [0.7, -2.3]];
        for (let i = 0; i < pts.length - 1; i++) {
          for (let k = 0; k < 3; k++) {
            const t0 = k / 3, t1 = (k + 1) / 3 - 0.03;
            const a = new THREE.Vector3(s * (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t0), 1.0, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t0);
            const b = new THREE.Vector3(s * (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t1), 1.0, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t1);
            const e = bar(a, b, 0.09, glow("#ffffff")); g.add(e); edges.push(e);
          }
        }
        const n = nozzle("#ffffff", "#ffffff"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n);
      });
      const nose = mesh(new THREE.ConeGeometry(0.4, 1.1, 3).rotateX(Math.PI / 2), glow("#ffffff", 0.9), 0, 0.95, 3.0);
      g.add(nose);
      const cry = new THREE.Group(), crystals = [];
      for (let i = 0; i < 5; i++) {
        const c = mesh(new THREE.ConeGeometry(0.3, 1.5, 3), glow("#ffffff", 0.92), 0, 0, 0);
        c.rotation.z = 0.45; c.rotation.y = (i / 5) * TAU; c.position.y = 0.2;
        cry.add(c); crystals.push(c);
      }
      cry.position.set(0, 1.7, -1.85); g.add(cry);
      const ch = halo("#ffffff", 2.6, 0.7); ch.position.set(0, 1.7, -1.85); g.add(ch);
      const ug = underglow("#ffffff", 1.3, 2.4, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        cry.rotation.y = t * 1.6;
        edges.forEach((e, i) => e.material.color.setHSL((t * 0.3 + i / edges.length) % 1, 1, 0.62));
        crystals.forEach((c, i) => c.material.color.setHSL((t * 0.3 + i / 5) % 1, 1, 0.65));
        const col = new THREE.Color().setHSL((t * 0.3) % 1, 1, 0.6);
        ch.material.color.copy(col); ug.material.color.copy(col); nose.material.color.copy(col);
        nose.rotation.z = t * 2;
      };
      return g;
    },
    shadow() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.1], [0.4, 2.4], [1.0, 0.9], [1.55, -1.2], [0.9, -1.5], [0.6, -2.4], [0, -2.0]], 0.35, 0.9,
        mat("#08060d", { sh: 25, spec: 0x332244, em: 0x170a2a }), 0.1));
      g.add(cockpit("#0d0814", "#b388ff"));
      [-1, 1].forEach((s) => {
        g.add(bar(new THREE.Vector3(s * 0.4, 0.95, 2.4), new THREE.Vector3(s * 1.0, 0.95, 0.9), 0.07, glow("#b388ff")));
        g.add(bar(new THREE.Vector3(s * 1.0, 0.95, 0.9), new THREE.Vector3(s * 1.55, 0.95, -1.2), 0.07, glow("#b388ff")));
        const eye = mesh(new THREE.BoxGeometry(0.5, 0.06, 0.12), glow("#e1bee7"), s * 0.3, 0.98, 2.55);
        eye.rotation.y = s * 0.35; g.add(eye);
        const fin = mesh(new THREE.BoxGeometry(0.06, 1.1, 1.0), mat("#0a0610", { sh: 20, em: 0x1a0a30 }), s * 0.75, 1.4, -2.0);
        fin.rotation.z = -s * 0.2; g.add(fin);
        g.add(mesh(new THREE.BoxGeometry(0.07, 0.05, 1.0), glow("#b388ff"), s * 0.85, 1.95, -2.0));
        const n = nozzle("#b388ff", "#e1bee7"); n.position.set(s * 0.55, 0.7, -2.1); g.add(n);
      });
      const eh = halo("#b388ff", 1.6, 0.7); eh.position.set(0, 1.0, 2.6); g.add(eh);
      const smoke = halo("#05030a", 6.0, 0.55, true); smoke.position.y = 0.3; g.add(smoke);
      const chains = [0, 1, 2, 3].map((k) => {
        const c = [];
        for (let i = 0; i < 7; i++) { const s = mesh(new THREE.SphereGeometry(0.22 - i * 0.025, 8, 6), glow(i % 2 ? "#1a0a2e" : "#05030a", 0.85)); g.add(s); c.push(s); }
        return c;
      });
      g.userData.tick = (t) => {
        eh.scale.setScalar(1.5 + Math.sin(t * 5) * 0.25); smoke.scale.setScalar(6 + Math.sin(t * 2) * 0.5);
        chains.forEach((c, k) => c.forEach((s, i) => {
          const ph = t * 3 + k * 1.5 + i * 0.55;
          s.position.set((k - 1.5) * 0.45 + Math.sin(ph) * 0.12 * (i + 1) * 0.6, 0.9 + Math.cos(ph) * 0.08 * (i + 1), -2.2 - i * 0.34);
        }));
      };
      return g;
    },
    nova() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.8], [0.75, 2.0], [1.1, 0.4], [1.1, -1.2], [0.7, -2.3], [0, -2.1]], 0.45, 0.95,
        mat("#fff4d6", { sh: 140, spec: 0xfff1b0, em: 0x3a2a00 }), 0.12));
      g.add(cockpit("#e8b84a", "#fff3b0"));
      [-1, 1].forEach((s) => {
        g.add(bar(new THREE.Vector3(s * 0.75, 0.99, 2.0), new THREE.Vector3(s * 1.1, 0.99, 0.4), 0.08, glow("#ffca28")));
        g.add(bar(new THREE.Vector3(s * 1.1, 0.99, 0.4), new THREE.Vector3(s * 1.1, 0.99, -1.2), 0.08, glow("#ffca28")));
        const wing = mesh(new THREE.BoxGeometry(1.2, 0.05, 1.1), mat("#ffb300", { sh: 120, em: 0x6a4500 }), s * 1.85, 0.95, -0.3);
        wing.rotation.z = s * 0.12; g.add(wing);
        g.add(mesh(new THREE.BoxGeometry(1.05, 0.02, 0.95), glow("#ffe082"), s * 1.85, 0.99, -0.3).rotateZ(s * 0.12));
        const n = nozzle("#ff9800", "#ffe082"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n);
      });
      const st = star(0.8, "#ffca28", "#ff9800");
      st.position.set(0, 1.85, -1.75); g.add(st);
      const orbit = mesh(new THREE.TorusGeometry(1.05, 0.035, 6, 44), glow("#ffe082", 0.85), 0, 1.85, -1.75);
      g.add(orbit);
      const ug = underglow("#ffca28", 1.3, 2.4, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        st.userData.rays.rotation.z = t * 2; st.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
        orbit.rotation.x = t * 1.4; orbit.rotation.y = t * 0.8;
        ug.material.opacity = 0.35 + Math.sin(t * 5) * 0.1;
      };
      return g;
    },
  };

  // ---------------------------- MYTHIC CARS ----------------------------
  function gearMesh(r, teeth, thick, color, hubColor) {
    const g = new THREE.Group(), m = mat(color, { sh: 120, spec: 0xffeeaa });
    g.add(mesh(new THREE.CylinderGeometry(r, r, thick, 28), m));
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU;
      const t = mesh(new THREE.BoxGeometry(r * 0.26, thick, r * 0.2), m, Math.cos(a) * (r + r * 0.1), 0, Math.sin(a) * (r + r * 0.1));
      t.rotation.y = -a; g.add(t);
    }
    g.add(mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.28, thick * 1.4, 14), mat(hubColor, { sh: 160 })));
    g.add(mesh(new THREE.TorusGeometry(r * 0.62, r * 0.05, 6, 24).rotateX(Math.PI / 2), glow(hubColor)));
    return g;
  }
  function galaxyTex() {
    if (TEX.galaxy) return TEX.galaxy;
    const [c, x] = cvs(256, 256);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#d1a8ff"); g.addColorStop(0.18, "#7c4dff"); g.addColorStop(0.55, "#2a0a55"); g.addColorStop(1, "#0d0221");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 160; i++) {
      const t = i / 160, a = arm * 2.094 + t * 5.5, r = 10 + t * 112;
      x.fillStyle = "rgba(" + (150 + Math.random() * 100 | 0) + "," + (120 + Math.random() * 80 | 0) + ",255," + (0.15 + Math.random() * 0.35) + ")";
      x.beginPath(); x.arc(128 + Math.cos(a) * r + (Math.random() - 0.5) * 14, 128 + Math.sin(a) * r + (Math.random() - 0.5) * 14, 1 + Math.random() * 3.5, 0, TAU); x.fill();
    }
    for (let i = 0; i < 90; i++) { x.fillStyle = "rgba(255,255,255," + (0.4 + Math.random() * 0.6) + ")"; x.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
    return (TEX.galaxy = new THREE.CanvasTexture(c));
  }
  function ribbonTex(stops) {
    const [c, x] = cvs(32, 128);
    const g = x.createLinearGradient(0, 0, 0, 128);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    x.fillStyle = g; x.fillRect(0, 0, 32, 128);
    const m = x.createLinearGradient(0, 0, 32, 0);
    m.addColorStop(0, "rgba(0,0,0,0.9)"); m.addColorStop(0.5, "rgba(0,0,0,0)"); m.addColorStop(1, "rgba(0,0,0,0.9)");
    x.globalCompositeOperation = "destination-out"; x.fillStyle = m; x.fillRect(0, 0, 32, 128);
    return new THREE.CanvasTexture(c);
  }
  const rearNozzles = (g, c1, c2) => [-1, 1].forEach((s) => { const n = nozzle(c1, c2); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });

  Object.assign(CAR, {
    galaxy() {
      const g = new THREE.Group();
      const lathe = new THREE.LatheGeometry([[0.01, 0.55], [1.0, 0.55], [1.8, 0.68], [2.25, 0.85], [2.1, 0.96], [1.6, 0.97], [0.01, 0.97]].map((p) => new THREE.Vector2(p[0], p[1])), 48);
      g.add(mesh(lathe, mat("#1a0a3a", { sh: 150, spec: 0x9977ff, em: 0x12062a })));
      const top = mesh(new THREE.CircleGeometry(1.62, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: galaxyTex() }), 0, 0.975, 0);
      g.add(top);
      g.add(mesh(new THREE.TorusGeometry(2.17, 0.07, 8, 56).rotateX(Math.PI / 2), glow("#b388ff"), 0, 0.88, 0));
      g.add(cockpit("#24104a", "#b388ff"));
      const lights = [];
      for (let i = 0; i < 16; i++) { const l = mesh(new THREE.SphereGeometry(0.09, 8, 6), glow("#ffffff")); g.add(l); lights.push(l); }
      rearNozzles(g, "#b388ff", "#e1bee7");
      g.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), mat("#2a0a55", { sh: 150, em: 0x4a148c }), 0, 0.5, 2.0));
      const ug = underglow("#7c4dff", 2.0, 2.0, 0.45); g.add(ug);
      const h = halo("#b388ff", 7, 0.3); h.position.y = 0.7; g.add(h);
      g.userData.tick = (t) => {
        top.rotation.y = t * 0.35;
        lights.forEach((l, i) => { const a = (i / 16) * TAU + t * 0.6; l.position.set(Math.cos(a) * 2.2, 0.9, Math.sin(a) * 2.2); l.material.color.setHSL(0.7 + 0.1 * Math.sin(t * 3 + i), 1, 0.4 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6 - i * 0.8))); });
        ug.material.opacity = 0.38 + Math.sin(t * 2) * 0.1;
      };
      return g;
    },
    rainbow() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.0], [0.55, 2.3], [1.0, 0.8], [1.05, -1.2], [0.8, -2.4], [0, -2.2]], 0.45, 0.95, mat("#101014", { sh: 150, spec: 0xaaaaaa, em: 0x050508 }), 0.1));
      g.add(cockpit("#1b1b24", "#ffffff"));
      const strips = [];
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 8; i++) {
          const z = 2.0 - i * 0.5;
          const b = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.42), glow("#ffffff"), s * (0.98 + Math.min(0.1, i * 0.012)), 0.88, z);
          g.add(b); strips.push(b);
        }
      });
      const spine = [];
      for (let i = 0; i < 7; i++) { const b = mesh(new THREE.BoxGeometry(0.3, 0.14, 0.5), glow("#ffffff"), 0, 1.0, 1.0 + i * 0.28); g.add(b); spine.push(b); }
      const wing = mesh(new THREE.BoxGeometry(2.8, 0.1, 0.55), glow("#ffffff"), 0, 1.75, -2.2);
      g.add(wing, mesh(new THREE.BoxGeometry(0.1, 0.9, 0.2), mat("#1b1b24"), -0.9, 1.3, -2.2), mesh(new THREE.BoxGeometry(0.1, 0.9, 0.2), mat("#1b1b24"), 0.9, 1.3, -2.2));
      g.add(mesh(new THREE.ConeGeometry(0.4, 1.4, 4).rotateX(Math.PI / 2), mat("#101014", { sh: 150 }), 0, 0.82, 3.25));
      rearNozzles(g, "#ffffff", "#ffffff");
      const ug = underglow("#ffffff", 1.4, 2.5, 0.45); g.add(ug);
      g.userData.tick = (t) => {
        strips.forEach((b, i) => b.material.color.setHSL(((t * 0.35 - (i % 8) * 0.08) % 1 + 1) % 1, 1, 0.58));
        spine.forEach((b, i) => b.material.color.setHSL(((t * 0.35 + i * 0.1) % 1), 1, 0.6));
        wing.material.color.setHSL((t * 0.35) % 1, 1, 0.6);
        ug.material.color.setHSL((t * 0.35) % 1, 1, 0.55);
      };
      return g;
    },
    solar() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.9], [0.6, 2.2], [1.05, 0.7], [1.1, -1.1], [0.75, -2.3], [0, -2.0]], 0.45, 0.95, mat("#ff7a1a", { sh: 120, spec: 0xffddaa, em: 0x7a2a00 }), 0.12));
      g.add(cockpit("#d45a00", "#ffe082"));
      [-1, 1].forEach((s) => g.add(bar(new THREE.Vector3(s * 0.75, 0.99, 2.0), new THREE.Vector3(s * 1.05, 0.99, -1.5), 0.09, glow("#ffe082"))));
      const sun = new THREE.Group(), spikes = [];
      sun.add(mesh(new THREE.TorusGeometry(0.95, 0.1, 10, 36), glow("#ffca28")));
      sun.add(mesh(new THREE.CircleGeometry(0.85, 30), glow("#ff9800", 0.55)));
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU, c = mesh(new THREE.ConeGeometry(0.13, i % 2 ? 0.55 : 0.85, 5), glow(i % 2 ? "#ffab00" : "#ffe082"), Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0);
        c.rotation.z = a - Math.PI / 2; sun.add(c); spikes.push(c);
      }
      sun.position.set(0, 2.0, -1.75); g.add(sun);
      const sh = halo("#ff9800", 4.2, 0.6); sh.position.set(0, 2.0, -1.8); g.add(sh);
      [-1, 1].forEach((s) => { for (let i = 0; i < 3; i++) { const f = mesh(new THREE.ConeGeometry(0.2 - i * 0.04, 1.4 - i * 0.2, 6).rotateX(-Math.PI / 2), glow(i ? "#ffe082" : "#ff6d00", 0.85), s * 1.3, 0.75, -0.2 - i * 0.7); g.add(f); } });
      rearNozzles(g, "#ff6d00", "#ffd740");
      const ug = underglow("#ff6d00", 1.3, 2.4, 0.5); g.add(ug);
      g.userData.tick = (t) => {
        sun.rotation.z = t * 0.9;
        spikes.forEach((c, i) => { c.scale.y = 0.8 + 0.4 * Math.sin(t * 9 + i * 1.3); });
        sh.scale.setScalar(4 + Math.sin(t * 7) * 0.4); ug.material.opacity = 0.42 + Math.sin(t * 8) * 0.12;
      };
      return g;
    },
    aurora() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.0], [0.5, 2.3], [0.95, 0.8], [1.0, -1.2], [0.6, -2.3], [0, -2.0]], 0.45, 0.95, mat("#0a6b66", { sh: 170, spec: 0xaaffee, op: 0.92, em: 0x053a3a }), 0.1));
      g.add(cockpit("#0d8f86", "#80ffe0"));
      const rib = [];
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 3; i++) {
          const p = mesh(new THREE.PlaneGeometry(3.4, 1.7 - i * 0.25, 1, 1), new THREE.MeshBasicMaterial({ map: ribbonTex(["rgba(0,229,168,0)", "#00e5a8", "#00bcd4", "#b388ff", "rgba(179,136,255,0)"]), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 - i * 0.1 }), s * (1.35 + i * 0.15), 1.5 + i * 0.12, -0.2);
          p.rotation.y = Math.PI / 2; p.userData.i = i; p.userData.s = s; g.add(p); rib.push(p);
        }
        const fin = mesh(new THREE.ConeGeometry(0.2, 1.3, 4), mat("#9ff5e4", { sh: 200, spec: 0xffffff, op: 0.9, em: 0x1a8a7a, flat: true }), s * 1.05, 1.1, -1.9);
        fin.rotation.x = -0.9; g.add(fin);
      });
      rearNozzles(g, "#00e5a8", "#b9fff0");
      const ug = underglow("#00e5a8", 1.3, 2.5, 0.45); g.add(ug);
      g.userData.tick = (t) => {
        rib.forEach((p) => { const u = p.userData; p.rotation.x = Math.sin(t * 1.6 + u.i + u.s) * 0.18; p.rotation.z = Math.sin(t * 2.1 + u.i * 1.4) * 0.12; p.scale.y = 1 + Math.sin(t * 2.6 + u.i) * 0.15; p.position.y = 1.5 + u.i * 0.12 + Math.sin(t * 1.8 + u.i) * 0.08; });
        ug.material.color.setHSL(0.45 + 0.15 * Math.sin(t), 1, 0.55);
      };
      return g;
    },
    plasma() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.9], [0.55, 2.2], [1.0, 0.7], [1.05, -1.1], [0.7, -2.3], [0, -2.0]], 0.45, 0.95, mat("#2a0a3a", { sh: 150, spec: 0xff88ff, em: 0x2a0640 }), 0.1));
      g.add(cockpit("#3d0f55", "#ff6ef7"));
      [-1, 1].forEach((s) => { g.add(bar(new THREE.Vector3(s * 0.7, 0.99, 2.1), new THREE.Vector3(s * 1.0, 0.99, -1.7), 0.08, glow("#ff6ef7"))); const n = nozzle("#e040fb", "#ffb0ff"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });
      const reactor = new THREE.Group();
      reactor.add(mesh(new THREE.SphereGeometry(0.42, 18, 14), glow("#ffd1ff")));
      const rings = [0, 1, 2].map((i) => { const r = mesh(new THREE.TorusGeometry(0.75 + i * 0.12, 0.05, 8, 36), glow(i % 2 ? "#e040fb" : "#7c4dff")); r.rotation.set(i * 1.05, i * 0.7, 0); reactor.add(r); return r; });
      reactor.position.set(0, 1.95, -1.8); g.add(reactor);
      const h = halo("#e040fb", 3.6, 0.75); h.position.set(0, 1.95, -1.8); g.add(h);
      const arcs = [0, 1, 2].map((i) => { const a = arc(new THREE.Vector3(0, 1.95, -1.8), new THREE.Vector3(Math.cos(i * 2.1) * 1.0, 1.95 + Math.sin(i * 2.1) * 0.9, -1.8 + Math.sin(i * 1.3) * 0.6), 5, 0.04); a.children.forEach((m) => { if (m.material && m.material.color) m.material.color.set(m.material.blending === THREE.AdditiveBlending ? "#e040fb" : "#ffffff"); }); g.add(a); return a; });
      const ug = underglow("#e040fb", 1.3, 2.4, 0.45); g.add(ug);
      g.userData.tick = (t) => {
        rings.forEach((r, i) => { r.rotation.x += 0.03 * (i + 1); r.rotation.y += 0.025 * (3 - i); });
        h.scale.setScalar(3.4 + Math.sin(t * 9) * 0.5);
        arcs.forEach((a, i) => { a.visible = Math.sin(t * 18 + i * 2) > -0.3; if (Math.random() < 0.35) a.userData.update(0.3); });
        ug.material.opacity = 0.4 + Math.sin(t * 5) * 0.1;
      };
      return g;
    },
    comet() {
      const g = new THREE.Group();
      g.add(hull([[0, 3.0], [0.5, 2.7], [0.95, 1.6], [1.1, 0.0], [0.9, -1.4], [0.45, -2.3], [0, -2.1]], 0.45, 0.95, mat("#cfeeff", { sh: 180, spec: 0xffffff, em: 0x2a5a80 }), 0.14));
      g.add(cockpit("#a8dcff", "#ffffff"));
      const head = mesh(new THREE.SphereGeometry(0.55, 18, 14), glow("#ffffff"), 0, 0.95, 2.75);
      const hh = halo("#b3e5fc", 3.0, 0.8); hh.position.set(0, 0.95, 2.75);
      g.add(head, hh);
      const tail = new THREE.Group();
      [[1.0, 6.0, "#4fc3f7", 0.22], [0.7, 4.6, "#81d4fa", 0.34], [0.38, 3.2, "#ffffff", 0.6]].forEach(([r, h, c, o]) => {
        const cone = mesh(new THREE.ConeGeometry(r, h, 14, 1, true).rotateX(-Math.PI / 2), add(c, o));
        cone.rotation.y = Math.PI; cone.position.z = -2.4 - h / 2 + 0.4; tail.add(cone);
      });
      tail.position.y = 0.9; g.add(tail);
      const spark = [];
      for (let i = 0; i < 18; i++) { const s = halo("#ffffff", 0.38, 0.9); s.userData = { z: Math.random(), a: Math.random() * TAU, r: Math.random() }; g.add(s); spark.push(s); }
      [-1, 1].forEach((s) => { const n = nozzle("#81d4fa", "#ffffff"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); });
      const ug = underglow("#81d4fa", 1.2, 2.4, 0.4); g.add(ug);
      g.userData.tick = (t, dt) => {
        tail.scale.set(1 + Math.sin(t * 14) * 0.05, 1 + Math.sin(t * 17) * 0.06, 1 + Math.sin(t * 11) * 0.08);
        hh.scale.setScalar(2.8 + Math.sin(t * 8) * 0.3);
        spark.forEach((s) => { const u = s.userData; u.z += (dt || 0.016) * 0.9; if (u.z > 1) { u.z = 0; u.a = Math.random() * TAU; u.r = Math.random(); } s.position.set(Math.cos(u.a) * u.r * (0.4 + u.z) * 0.9, 0.9 + Math.sin(u.a) * u.r * (0.4 + u.z) * 0.9, -2.3 - u.z * 5); s.material.opacity = 0.9 * (1 - u.z); });
      };
      return g;
    },
    nebula() {
      const g = new THREE.Group();
      const puffM = (c, e) => mat(c, { sh: 40, spec: 0xffccff, em: e });
      const puffs = [];
      const spec = [[0, 0.72, 0, 1.45, "#7b2cbf", 0x2a0a4a, 2.0], [-1.0, 0.8, 1.3, 0.8, "#c2185b", 0x4a0a2a, 1.0], [1.0, 0.8, 1.3, 0.8, "#c2185b", 0x4a0a2a, 1.0], [-1.15, 0.8, -0.4, 0.85, "#9c27b0", 0x3a0a4a, 1.0], [1.15, 0.8, -0.4, 0.85, "#9c27b0", 0x3a0a4a, 1.0], [-0.9, 0.82, -1.8, 0.75, "#e040fb", 0x4a1060, 1.0], [0.9, 0.82, -1.8, 0.75, "#e040fb", 0x4a1060, 1.0], [0, 0.7, 2.2, 0.8, "#ea80fc", 0x5a2070, 1.0], [0, 0.7, -2.2, 0.7, "#ce93d8", 0x4a2060, 1.0]];
      spec.forEach(([x, y, z, r, c, e, sy], i) => { const p = mesh(new THREE.SphereGeometry(r, 18, 14), puffM(c, e), x, y, z); p.scale.set(1, 0.55, sy > 1 ? 1.5 : 1); p.userData = { x, y, z, i, r }; g.add(p); puffs.push(p); });
      g.add(cockpit("#7b2cbf", "#ffb0ff"));
      const gl = halo("#e040fb", 8, 0.3); gl.position.y = 0.8; g.add(gl);
      const stars = [];
      for (let i = 0; i < 14; i++) { const s = halo(i % 2 ? "#ffffff" : "#ffd1ff", 0.5, 0.95); s.userData = { a: Math.random() * TAU, r: 1.2 + Math.random() * 1.3, y: 0.7 + Math.random() * 1.6, p: Math.random() * 6, z: (Math.random() - 0.5) * 3.6 }; g.add(s); stars.push(s); }
      rearNozzles(g, "#e040fb", "#ffd1ff");
      const ug = underglow("#e040fb", 1.5, 2.6, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        puffs.forEach((p) => { const u = p.userData; const k = 1 + Math.sin(t * 1.7 + u.i * 1.3) * 0.05; p.scale.x = k; p.position.y = u.y + Math.sin(t * 1.3 + u.i) * 0.04; });
        stars.forEach((s) => { const u = s.userData; s.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.p) * 0.2, u.z + Math.sin(u.a + t * 0.5) * 0.2); s.material.opacity = 0.9 * (0.5 + 0.5 * Math.sin(t * 5 + u.p)); });
        ug.material.opacity = 0.38 + Math.sin(t * 2.4) * 0.1;
      };
      return g;
    },
    chronos() {
      const g = new THREE.Group();
      const brass = mat("#b8862b", { sh: 140, spec: 0xfff1b0, em: 0x2a1a00 });
      const body = mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.45, 40), brass, 0, 0.72, 0);
      body.scale.z = 1.35; g.add(body);
      const rim = mesh(new THREE.TorusGeometry(1.95, 0.09, 8, 48).rotateX(Math.PI / 2), glow("#ffd54f"), 0, 0.96, 0);
      rim.scale.z = 1.35; g.add(rim);
      g.add(cockpit("#8a6420", "#ffe082"));
      const face = new THREE.Group();
      face.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 32), mat("#fff3cf", { sh: 80 })));
      face.add(mesh(new THREE.TorusGeometry(0.85, 0.06, 6, 32).rotateX(Math.PI / 2), glow("#ffca28")));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, tk = mesh(new THREE.BoxGeometry(0.05, 0.05, i % 3 ? 0.12 : 0.2), glow("#5d4037"), Math.sin(a) * 0.68, 0.06, Math.cos(a) * 0.68); tk.rotation.y = a; face.add(tk); }
      const hourH = mesh(new THREE.BoxGeometry(0.06, 0.05, 0.45), glow("#3e2723"), 0, 0.09, 0.22), minH = mesh(new THREE.BoxGeometry(0.04, 0.05, 0.7), glow("#3e2723"), 0, 0.11, 0.35);
      const hp = new THREE.Group(), mp = new THREE.Group(); hp.add(hourH); mp.add(minH); face.add(hp, mp);
      face.position.set(0, 0.99, 1.45); face.rotation.x = -0.15; g.add(face);
      const gears = [-1, 1].map((s) => { const gr = gearMesh(0.75, 12, 0.16, "#d4a017", "#fff1b0"); gr.rotation.z = Math.PI / 2; gr.position.set(s * 2.05, 1.05, -0.1); g.add(gr); return gr; });
      const gears2 = [-1, 1].map((s) => { const gr = gearMesh(0.45, 9, 0.14, "#ffca28", "#fff1b0"); gr.rotation.z = Math.PI / 2; gr.position.set(s * 2.05, 1.05, 1.15); g.add(gr); return gr; });
      rearNozzles(g, "#ffd54f", "#fff3b0");
      const ug = underglow("#ffca28", 1.6, 2.4, 0.4); g.add(ug);
      g.userData.tick = (t) => {
        gears.forEach((gr, i) => { gr.rotation.x = t * 1.2 * (i ? -1 : 1); }); gears2.forEach((gr, i) => { gr.rotation.x = -t * 1.9 * (i ? -1 : 1); });
        mp.rotation.y = -t * 1.5; hp.rotation.y = -t * 0.125; ug.material.opacity = 0.35 + Math.sin(t * 3) * 0.1;
      };
      return g;
    },
    voidstorm() {
      const g = new THREE.Group();
      g.add(hull([[0, 2.9], [0.55, 2.2], [1.05, 0.7], [1.1, -1.1], [0.75, -2.3], [0, -2.0]], 0.45, 0.95, mat("#0d1b2a", { sh: 140, spec: 0x66aaff, em: 0x05101c }), 0.1));
      g.add(cockpit("#14283f", "#7c9dff"));
      [-1, 1].forEach((s) => { g.add(bar(new THREE.Vector3(s * 0.75, 0.99, 2.0), new THREE.Vector3(s * 1.05, 0.99, -1.6), 0.08, glow("#80d8ff"))); });
      const storm = new THREE.Group();
      const rings = [0, 1, 2].map((i) => { const r = mesh(new THREE.TorusGeometry(1.1 + i * 0.4, 0.05, 8, 48).rotateX(Math.PI / 2), glow(i % 2 ? "#80d8ff" : "#7c4dff", 0.85), 0, i * 0.18, 0); storm.add(r); return r; });
      storm.position.set(0, 1.6, -1.9); g.add(storm);
      const cloud = halo("#0a1020", 4.5, 0.6, true); cloud.position.set(0, 1.6, -1.9); g.add(cloud);
      const ch = halo("#7c4dff", 3.4, 0.5); ch.position.set(0, 1.6, -1.9); g.add(ch);
      const arcs = [0, 1, 2, 3].map((i) => { const a = arc(new THREE.Vector3(0, 1.6, -1.9), new THREE.Vector3(Math.cos(i * 1.57) * 1.5, 1.6 + Math.sin(i * 2.3) * 0.5, -1.9 + Math.sin(i * 1.57) * 1.5), 5, 0.04); a.children.forEach((m) => { if (m.material && m.material.blending === THREE.AdditiveBlending) m.material.color.set("#80d8ff"); }); g.add(a); return a; });
      rearNozzles(g, "#80d8ff", "#e0f7ff");
      const ug = underglow("#7c4dff", 1.3, 2.4, 0.42); g.add(ug);
      g.userData.tick = (t) => {
        rings.forEach((r, i) => { r.rotation.y = t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1); r.rotation.x = Math.sin(t * 1.3 + i) * 0.35; });
        arcs.forEach((a, i) => { a.visible = Math.sin(t * 16 + i * 1.7) > -0.2; if (Math.random() < 0.35) a.userData.update(0.35); });
        ch.scale.setScalar(3.2 + Math.sin(t * 6) * 0.4); ug.material.opacity = 0.38 + Math.sin(t * 4) * 0.1;
      };
      return g;
    },
  });


  // =====================================================================
  //                       CHIME  &  CYAN  (new secrets)
  // =====================================================================
  const RED = "#e53935", BLUE = "#1e5eff";
  function chimeTex(seed, w, h) {
    const [c, x] = cvs(w || 256, h || 256);
    x.fillStyle = "#f6f7ff"; x.fillRect(0, 0, c.width, c.height);
    let s = seed || 3;
    const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 12; i++) {
      const px = rnd() * c.width, py = rnd() * c.height, r = c.height * (0.05 + rnd() * 0.09);
      x.fillStyle = i % 2 ? BLUE : RED;
      x.beginPath(); x.ellipse(px, py, r, r * (0.8 + rnd() * 0.3), rnd() * 3, 0, 7); x.fill();
      for (let k = 0; k < 6; k++) { const a = rnd() * 6.283, d = r * (0.6 + rnd() * 0.5); x.beginPath(); x.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, r * (0.3 + rnd() * 0.3), 0, 7); x.fill(); }
      x.fillRect(px - r * 0.08, py, r * 0.16, r * (1 + rnd()));
    }
    return new THREE.CanvasTexture(c);
  }
  const chimeMat = (o) => { const m = mat("#ffffff", Object.assign({ sh: 120, spec: 0xffffff }, o)); m.map = chimeTex(7); return m; };
  function bellGeo(r, h) { // flared bell profile, opening toward -y, apex at +y
    const pts = [[0.02, h], [r * 0.35, h * 0.96], [r * 0.5, h * 0.7], [r * 0.62, h * 0.35], [r * 0.85, h * 0.1], [r, 0]].map((p) => new THREE.Vector2(p[0], p[1]));
    return new THREE.LatheGeometry(pts, 28);
  }
  function wave(s, c) { return mesh(new THREE.TorusGeometry(s, s * 0.08, 6, 28).rotateX(Math.PI / 2), glow(c)); }

  GUN.chime = function () {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.6, 18).rotateZ(Math.PI / 2), chimeMat(), 0.8, 0, 0));
    // red & blue helical stripes wrapped round the barrel
    for (let i = 0; i < 12; i++) {
      const a = i * 0.9, x = 0.15 + i * 0.12;
      const st = mesh(new THREE.BoxGeometry(0.17, 0.07, 0.07), glow(i % 2 ? BLUE : RED), x, Math.cos(a) * 0.41, Math.sin(a) * 0.41);
      st.rotation.x = -a; g.add(st);
    }
    const bell = mesh(bellGeo(0.62, 0.9).rotateZ(-Math.PI / 2), chimeMat({ side: THREE.DoubleSide }), 1.65, 0, 0);
    g.add(bell);
    g.add(mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28).rotateY(Math.PI / 2), glow(RED), 2.5, 0, 0));
    const clap = mesh(new THREE.SphereGeometry(0.2, 12, 10), glow(BLUE), 2.15, 0, 0);
    g.add(clap);
    const rr = mesh(new THREE.TorusGeometry(0.85, 0.045, 8, 36).rotateY(Math.PI / 2), glow(RED, 0.9), 2.6, 0, 0);
    const rb = mesh(new THREE.TorusGeometry(0.7, 0.045, 8, 36).rotateY(Math.PI / 2), glow(BLUE, 0.9), 2.6, 0, 0);
    g.add(rr, rb);
    const hr = halo(RED, 1.6, 0.6), hb = halo(BLUE, 1.6, 0.6);
    hr.position.set(2.6, 0.15, 0); hb.position.set(2.6, -0.15, 0); g.add(hr, hb);
    g.userData.tick = (t) => {
      rr.rotation.x = t * 3; rb.rotation.x = -t * 3.6; rr.scale.setScalar(1 + Math.sin(t * 8) * 0.08); rb.scale.setScalar(1 + Math.cos(t * 8) * 0.08);
      clap.position.set(2.1 + Math.sin(t * 6) * 0.07, Math.sin(t * 4) * 0.05, Math.cos(t * 5) * 0.05);
      hr.material.opacity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 7)); hb.material.opacity = 0.35 + 0.35 * (0.5 + 0.5 * Math.cos(t * 7));
    };
    return [g, 2.95];
  };

  GUN.cyan = function () {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.9, 20, 1, true).rotateZ(Math.PI / 2), mat("#a0fff0", { sh: 200, spec: 0xffffff, op: 0.35, em: 0x0a5a50, side: THREE.DoubleSide }), 0.95, 0, 0));
    const water = mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.7, 18).rotateZ(Math.PI / 2), add("#1abc9c", 0.75), 0.95, -0.04, 0);
    g.add(water);
    [-0.05, 0.95, 1.95].forEach((x) => g.add(mesh(new THREE.TorusGeometry(0.43, 0.06, 8, 22).rotateY(Math.PI / 2), mat("#16866f", { sh: 140, spec: 0xaaffee }), x, 0, 0)));
    const conch = mesh(new THREE.ConeGeometry(0.55, 0.9, 20, 1, true).rotateZ(-Math.PI / 2), mat("#38e0c0", { sh: 160, spec: 0xffffff, op: 0.85, em: 0x0b6b5c, side: THREE.DoubleSide }), 2.35, 0, 0);
    g.add(conch);
    const orb = mesh(new THREE.SphereGeometry(0.3, 16, 12), add("#7cffea", 0.9), 2.7, 0, 0);
    const swirl = mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32).rotateY(Math.PI / 2), glow("#bffff4", 0.9), 2.7, 0, 0);
    const h = halo("#1abc9c", 1.9, 0.7); h.position.set(2.7, 0, 0);
    g.add(orb, swirl, h);
    const bubbles = [];
    for (let i = 0; i < 7; i++) { const b = halo("#e0fffb", 0.2, 0.85); b.userData = { p: Math.random(), x: 0.3 + Math.random() * 1.4, a: Math.random() * 6 }; g.add(b); bubbles.push(b); }
    g.userData.tick = (t) => {
      water.scale.set(1, 1 + Math.sin(t * 5) * 0.05, 1 + Math.cos(t * 6) * 0.05); swirl.rotation.x = t * 3.2;
      h.scale.setScalar(1.7 + Math.sin(t * 5) * 0.2);
      bubbles.forEach((b) => { const u = b.userData; u.p = (u.p + 0.012) % 1; b.position.set(u.x, -0.3 + u.p * 0.7, Math.sin(u.a + t * 2) * 0.2); b.material.opacity = 0.85 * Math.sin(u.p * Math.PI); });
    };
    return [g, 3.0];
  };

  // ---- cars ----
  CAR.chime = function () {
    const g = new THREE.Group();
    g.add(hull([[0, 3.0], [0.5, 2.3], [1.0, 0.9], [1.1, -1.1], [0.75, -2.3], [0, -2.1]], 0.45, 0.95, chimeMat({ sh: 130 }), 0.12));
    g.add(cockpit("#eef0fb", "#ffffff"));
    // paint-splash decals on the hood and flanks
    [[-0.45, 2.05, 0.3, RED], [0.5, 1.5, 0.26, BLUE], [-0.55, 0.95, 0.2, BLUE], [0.62, 1.95, 0.18, RED], [-0.9, -0.2, 0.3, RED], [0.95, -0.5, 0.32, BLUE], [-0.7, -1.6, 0.26, BLUE], [0.6, -1.7, 0.24, RED]].forEach(([x, z, r, c], i) => {
      const d = mesh(new THREE.CircleGeometry(r, 14).rotateX(-Math.PI / 2), glow(c), x, 0.972, z);
      d.scale.set(1, 1, 0.7 + (i % 3) * 0.25); g.add(d);
    });
    // red & blue light bar on the nose that alternates
    const lr = mesh(new THREE.SphereGeometry(0.2, 12, 10), glow(RED), -0.34, 1.05, 2.5), lb = mesh(new THREE.SphereGeometry(0.2, 12, 10), glow(BLUE), 0.34, 1.05, 2.5);
    const hr = halo(RED, 1.8, 0.8), hb = halo(BLUE, 1.8, 0.8);
    hr.position.copy(lr.position); hb.position.copy(lb.position);
    g.add(lr, lb, hr, hb, mesh(new THREE.BoxGeometry(1.0, 0.1, 0.25), mat("#2a2d4a", { sh: 100 }), 0, 0.98, 2.5));
    // wind-chime tubes hanging from the rear spoiler + a swinging bell
    g.add(mesh(new THREE.BoxGeometry(2.4, 0.1, 0.25), chimeMat(), 0, 1.75, -2.2));
    [-1, 1].forEach((s) => g.add(mesh(new THREE.BoxGeometry(0.1, 0.9, 0.2), mat("#eef0fb"), s * 1.1, 1.3, -2.2)));
    const tubes = [];
    for (let i = 0; i < 7; i++) {
      const piv = new THREE.Group(); piv.position.set(-1.0 + i * 0.33, 1.7, -2.2);
      piv.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5 + (i % 3) * 0.18, 8), glow(i % 2 ? BLUE : RED), 0, -0.3 - (i % 3) * 0.09, 0));
      g.add(piv); tubes.push(piv);
    }
    const bellP = new THREE.Group(); bellP.position.set(0, 2.5, -1.75);
    bellP.add(mesh(bellGeo(0.45, 0.6), chimeMat({ side: THREE.DoubleSide }), 0, -0.6, 0), mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(RED), 0, -0.55, 0));
    g.add(bellP);
    const swirl = [0, 1].map((i) => { const w = wave(0.55 + i * 0.15, i ? BLUE : RED); w.position.set(0, 0.55 + i * 0.12, -2.4); w.rotation.x = Math.PI / 2; g.add(w); return w; });
    rearNozzles(g, RED, BLUE);
    const ug = underglow("#ffffff", 1.3, 2.4, 0.4); g.add(ug);
    g.userData.tick = (t) => {
      const a = Math.sin(t * 7) > 0;
      lr.material.opacity = 1; hr.material.opacity = a ? 0.9 : 0.12; hb.material.opacity = a ? 0.12 : 0.9;
      lr.scale.setScalar(a ? 1.25 : 0.8); lb.scale.setScalar(a ? 0.8 : 1.25);
      tubes.forEach((p, i) => { p.rotation.z = Math.sin(t * 3 + i * 0.8) * 0.3; p.rotation.x = Math.cos(t * 2.4 + i) * 0.15; });
      bellP.rotation.z = Math.sin(t * 4) * 0.25;
      swirl.forEach((w, i) => { w.rotation.z = t * (i ? -4 : 4); });
      ug.material.color.set(a ? RED : BLUE); ug.material.opacity = 0.35 + Math.sin(t * 7) * 0.1;
    };
    return g;
  };

  CAR.cyan = function () {
    const g = new THREE.Group();
    g.add(hull([[0, 3.0], [0.55, 2.2], [1.0, 0.7], [1.1, -1.1], [0.7, -2.3], [0, -2.0]], 0.45, 0.95, mat("#1abc9c", { sh: 180, spec: 0xffffff, op: 0.88, em: 0x0a5a4e }), 0.12));
    g.add(hull([[0, 2.5], [0.4, 1.8], [0.8, 0.5], [0.9, -1.0], [0.45, -1.9], [0, -1.5]], 0.3, 0.9, add("#aaffee", 0.45), 0, false));
    g.add(cockpit("#16a085", "#bffff4"));
    [-1, 1].forEach((s) => {
      // curling wave-crest fins
      for (let i = 0; i < 3; i++) {
        const f = mesh(new THREE.ConeGeometry(0.3 - i * 0.05, 1.4 - i * 0.25, 10, 1, true), mat("#38e0c0", { sh: 170, spec: 0xffffff, op: 0.85, em: 0x0b6b5c, side: THREE.DoubleSide }), s * 1.25, 1.15 + i * 0.08, 0.6 - i * 0.95);
        f.rotation.z = -s * 1.0; f.rotation.x = 0.35; g.add(f);
      }
      g.add(bar(new THREE.Vector3(s * 0.8, 0.99, 2.0), new THREE.Vector3(s * 1.0, 0.99, -1.6), 0.08, glow("#bffff4")));
    });
    g.add(mesh(new THREE.ConeGeometry(0.35, 1.5, 4).rotateX(-0.4), mat("#16a085", { sh: 150, spec: 0xffffff, op: 0.9 }), 0, 1.55, -1.7)); // dorsal fin
    [-1, 1].forEach((s) => { const n = nozzle("#7cffea", "#e0fffb"); n.position.set(s * 0.6, 0.75, -2.1); g.add(n); const spray = halo("#bffff4", 1.5, 0.55); spray.position.set(s * 0.6, 0.75, -2.8); g.add(spray); });
    const bubbles = [];
    for (let i = 0; i < 16; i++) { const b = halo("#e0fffb", 0.28, 0.9); b.userData = { p: Math.random(), a: Math.random() * 6.283, r: 1.1 + Math.random() * 1.1, z: (Math.random() - 0.5) * 4.4 }; g.add(b); bubbles.push(b); }
    const ripples = [0, 1, 2].map(() => { const r = mesh(new THREE.RingGeometry(0.94, 1.0, 40).rotateX(-Math.PI / 2), add("#7cffea", 0.5), 0, 0.12, 0); g.add(r); return r; });
    const ug = underglow("#1abc9c", 1.3, 2.5, 0.45); g.add(ug);
    g.userData.tick = (t) => {
      bubbles.forEach((b) => { const u = b.userData; u.p = (u.p + 0.01) % 1; b.position.set(Math.cos(u.a + t) * u.r, 0.8 + u.p * 1.8, u.z + Math.sin(u.a + t * 1.3) * 0.3); b.material.opacity = 0.9 * Math.sin(u.p * Math.PI); });
      ripples.forEach((r, i) => { const k = (t * 0.6 + i / 3) % 1; r.scale.set(1.2 + k * 2.2, 1, 2.2 + k * 3); r.material.opacity = 0.5 * (1 - k); });
      ug.material.opacity = 0.38 + Math.sin(t * 3) * 0.1;
    };
    return g;
  };

  // ---- powers ----
  // Red & blue tornado. Base sits at y=0 and rises ~9*size.
  function tornado(size) {
    size = size || 1;
    const g = new THREE.Group(), rings = [], N = 16, H = 9 * size;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), r = (0.55 + f * f * 2.9) * size;
      const m = new THREE.MeshBasicMaterial({ color: i % 2 ? BLUE : RED, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, (0.16 + f * 0.1) * size, 8, 28).rotateX(Math.PI / 2), m);
      ring.position.y = 0.4 * size + f * H;
      ring.userData = { f, r, i };
      g.add(ring); rings.push(ring);
    }
    const core = mesh(new THREE.CylinderGeometry(3.0 * size, 0.5 * size, H, 24, 1, true), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, H / 2, 0);
    g.add(core);
    const bits = [];
    for (let i = 0; i < 46; i++) {
      const s = halo(i % 2 ? BLUE : RED, 0.55 * size, 0.9);
      s.userData = { a: Math.random() * 6.283, f: Math.random(), sp: 1.5 + Math.random() * 2.5, r: 0.8 + Math.random() * 0.5 };
      g.add(s); bits.push(s);
    }
    const debris = [];
    for (let i = 0; i < 12; i++) { const d = mesh(new THREE.BoxGeometry(0.3 * size, 0.1 * size, 0.2 * size), glow(i % 2 ? "#ffffff" : "#cfd4ff")); d.userData = { a: Math.random() * 6.283, f: Math.random(), sp: 2 + Math.random() * 2 }; g.add(d); debris.push(d); }
    const dust = mesh(new THREE.RingGeometry(0.5 * size, 3.6 * size, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#e8eaff", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 0.15, 0);
    const cloud = halo("#2a2d4a", 8 * size, 0.55, true); cloud.position.y = H;
    const glowTop = halo("#ffffff", 5 * size, 0.4); glowTop.position.y = H * 0.9;
    g.add(dust, cloud, glowTop);
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = k < 0.08 ? eo(k / 0.08) : 1, shrink = k > 0.9 ? 1 - eo((k - 0.9) / 0.1) : 1, sc = Math.max(0.001, grow * shrink);
      g.scale.setScalar(sc);
      rings.forEach((r) => {
        const u = r.userData;
        r.rotation.y += dt * (3 + u.f * 3) * (u.i % 2 ? -1 : 1);
        r.position.x = Math.sin(t * 2.2 + u.f * 3.2) * 0.35 * size * (0.3 + u.f);
        r.position.z = Math.cos(t * 1.9 + u.f * 3.0) * 0.35 * size * (0.3 + u.f);
        r.material.color.set((Math.floor(t * 4 + u.i) % 2) ? BLUE : RED);
      });
      bits.forEach((b) => {
        const u = b.userData; u.a += dt * u.sp; u.f += dt * 0.35; if (u.f > 1) u.f = 0;
        const rr = (0.55 + u.f * u.f * 2.9) * size * (1 + u.r * 0.35);
        b.position.set(Math.cos(u.a) * rr, 0.3 * size + u.f * H, Math.sin(u.a) * rr);
        b.material.opacity = 0.9 * Math.sin(u.f * Math.PI);
      });
      debris.forEach((d) => {
        const u = d.userData; u.a += dt * u.sp; u.f += dt * 0.3; if (u.f > 1) u.f = 0;
        const rr = (0.55 + u.f * u.f * 2.9) * size * 1.5;
        d.position.set(Math.cos(u.a) * rr, 0.3 * size + u.f * H, Math.sin(u.a) * rr); d.rotation.set(u.a * 2, u.a, 0);
      });
      dust.rotation.y = t * 3;
      cloud.scale.setScalar((8 + Math.sin(t * 3) * 0.5) * size);
    };
    return g;
  }

  // water geyser erupting from the ground (base at y=0)
  function geyser(size) {
    size = size || 1;
    const g = new THREE.Group(), H = 7 * size;
    const col = mesh(new THREE.CylinderGeometry(0.9 * size, 1.25 * size, H, 20, 1, true), add("#1abc9c", 0.55), 0, H / 2, 0);
    const inner = mesh(new THREE.CylinderGeometry(0.45 * size, 0.7 * size, H, 16, 1, true), add("#d9fff8", 0.7), 0, H / 2, 0);
    const cap = halo("#e0fffb", 3.6 * size, 0.8); cap.position.y = H;
    const rings = [0, 1].map(() => { const r = mesh(new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2), add("#7cffea", 0.8), 0, 0.15, 0); return r; });
    g.add(col, inner, cap, ...rings);
    const drops = [];
    for (let i = 0; i < 16; i++) { const d = halo("#bffff4", 0.4 * size, 0.9); d.userData = { a: Math.random() * 6.283, v: 3 + Math.random() * 4, h: 0.5 + Math.random() }; g.add(d); drops.push(d); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const up = eo(clamp01(k / 0.25)), fall = k > 0.7 ? clamp01((k - 0.7) / 0.3) : 0;
      col.scale.set(1 + Math.sin(t * 12) * 0.05, Math.max(0.001, up * (1 - fall * 0.9)), 1 + Math.cos(t * 11) * 0.05);
      col.position.y = (H / 2) * col.scale.y; inner.scale.copy(col.scale); inner.position.y = col.position.y;
      cap.position.y = H * col.scale.y; cap.scale.setScalar((3.4 + Math.sin(t * 9) * 0.4) * size);
      rings.forEach((r, i) => { const kk = clamp01(k * 1.3 - i * 0.18); r.scale.setScalar(1 + 4.5 * size * eo(kk)); r.material.opacity = 0.8 * (1 - kk); });
      drops.forEach((d) => { const u = d.userData, tt = clamp01(k * 1.4); d.position.set(Math.cos(u.a) * u.v * tt * 0.7 * size, H * 0.55 * up + (u.h * 3 * tt - 5 * tt * tt * 3) * size, Math.sin(u.a) * u.v * tt * 0.7 * size); d.material.opacity = 0.9 * clamp01(1 - k * 1.1); });
      const a = k < 0.75 ? 1 : clamp01(1 - (k - 0.75) / 0.25);
      col.material.opacity = 0.55 * a; inner.material.opacity = 0.7 * a; cap.material.opacity = 0.8 * a;
    };
    return g;
  }

  // wall of water rushing outward (centred on the origin)
  function tsunami(size) {
    size = size || 1;
    const g = new THREE.Group();
    const wall = mesh(new THREE.CylinderGeometry(1, 1, 3.2 * size, 56, 1, true), new THREE.MeshBasicMaterial({ color: "#1abc9c", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 1.6 * size, 0);
    const crest = mesh(new THREE.TorusGeometry(1, 0.28 * size, 8, 56).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#e0fffb", transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 3.2 * size, 0);
    const base = mesh(new THREE.RingGeometry(0.85, 1.0, 56).rotateX(-Math.PI / 2), add("#7cffea", 0.7), 0, 0.12, 0);
    const foam = [];
    for (let i = 0; i < 40; i++) { const f = halo("#ffffff", 0.9 * size, 0.85); f.userData = { a: (i / 40) * 6.283, p: Math.random() * 6 }; g.add(f); foam.push(f); }
    g.add(wall, crest, base);
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const r = size * (1.5 + 12 * eo(clamp01(k * 1.15)));
      wall.scale.set(r, 1, r); crest.scale.set(r, 1, r); base.scale.set(r * 1.02, 1, r * 1.02);
      foam.forEach((f) => { const u = f.userData; f.position.set(Math.cos(u.a) * r, 3.2 * size + Math.sin(t * 6 + u.p) * 0.35 * size, Math.sin(u.a) * r); });
      const a = k < 0.5 ? 1 : clamp01(1 - (k - 0.5) / 0.5);
      wall.material.opacity = 0.45 * a; crest.material.opacity = 0.85 * a; base.material.opacity = 0.7 * a;
      foam.forEach((f) => { f.material.opacity = 0.85 * a; });
    };
    return g;
  }


  // =====================================================================
  //                 GLITCH  /  QUAKE  /  BLOOM  (3 more secrets)
  // =====================================================================
  const CY = "#00e5ff", MG = "#ff2bd6";
  const cubeGeo = () => new THREE.BoxGeometry(1, 1, 1);
  const wire = (c, op) => new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: op == null ? 0.8 : op, blending: THREE.AdditiveBlending, depthWrite: false });
  function voxels(n, spread, sz, cols, mats) {
    const g = new THREE.Group(), geo = cubeGeo(), list = [];
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(geo, mats[i % mats.length]);
      const s = sz * (0.4 + Math.random() * 0.9);
      c.scale.set(s, s, s);
      c.userData = { home: new THREE.Vector3((Math.random() - 0.5) * spread[0], (Math.random() - 0.5) * spread[1], (Math.random() - 0.5) * spread[2]), s, dir: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize() };
      c.position.copy(c.userData.home);
      g.add(c); list.push(c);
    }
    g.userData.list = list;
    return g;
  }

  // ---------- GLITCH ----------
  GUN.glitch = function () {
    const g = new THREE.Group();
    const body = mat("#1a1740", { sh: 90, spec: 0x9999ff, em: 0x0a0a22, flat: true });
    [[0.35, 0, 0, 0.7, 0.55, 0.5], [1.0, 0.05, 0, 0.7, 0.4, 0.42], [1.65, -0.02, 0, 0.7, 0.3, 0.34], [2.2, 0.03, 0, 0.45, 0.22, 0.26]].forEach(([x, y, z, sx, sy, sz]) => g.add(mesh(new THREE.BoxGeometry(sx, sy, sz), body, x, y, z)));
    [[0.35, 0.3, 0.52, 0.7, 0.05, 0.05, CY], [1.0, -0.23, 0.44, 0.7, 0.05, 0.05, MG], [1.65, 0.2, 0.36, 0.7, 0.05, 0.05, CY]].forEach(([x, y, z, sx, sy, sz, c]) => { g.add(mesh(new THREE.BoxGeometry(sx, sy, sz), glow(c), x, y, z * 0.5)); });
    const ghostC = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), wire(CY), 2.65, 0, 0), ghostM = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), wire(MG), 2.65, 0, 0);
    g.add(ghostC, ghostM);
    const mats = [add(CY, 0.95), add(MG, 0.95), add("#ffffff", 0.95)];
    const vox = voxels(9, [0.9, 0.9, 0.9], 0.17, null, mats);
    vox.position.set(2.7, 0, 0); g.add(vox);
    const h1 = halo(CY, 1.5, 0.5), h2 = halo(MG, 1.5, 0.5); h1.position.set(2.7, 0.1, 0); h2.position.set(2.7, -0.1, 0); g.add(h1, h2);
    let nxt = 0;
    g.userData.tick = (t) => {
      if (t > nxt) {
        nxt = t + 0.07;
        vox.userData.list.forEach((c) => { c.position.copy(c.userData.home).add(new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25)); c.visible = Math.random() > 0.12; });
        const j = Math.random() < 0.3 ? 0.14 : 0.03;
        ghostC.position.set(2.65 + (Math.random() - 0.5) * j * 2, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j);
        ghostM.position.set(2.65 - (Math.random() - 0.5) * j * 2, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j);
      }
      vox.rotation.x = t * 1.4; vox.rotation.y = t * 1.9;
      h1.material.opacity = 0.3 + 0.3 * Math.abs(Math.sin(t * 13)); h2.material.opacity = 0.3 + 0.3 * Math.abs(Math.cos(t * 11));
    };
    return [g, 3.1];
  };

  CAR.glitch = function () {
    const g = new THREE.Group();
    const H = [[0, 2.9], [0.45, 2.0], [0.95, 1.1], [1.05, -0.2], [1.2, -1.5], [0.7, -2.3], [0, -1.9]];
    g.add(hull(H, 0.45, 0.95, mat("#1a1740", { sh: 80, spec: 0x9999ff, em: 0x0c0c26 }), 0.04, true));
    const gc = hull(H, 0.45, 0.95, wire(CY, 0.55), 0, true), gm = hull(H, 0.45, 0.95, wire(MG, 0.55), 0, true);
    g.add(gc, gm);
    g.add(cockpit("#25205a", CY));
    [-1, 1].forEach((s) => {
      g.add(bar(new THREE.Vector3(s * 0.45, 0.99, 2.0), new THREE.Vector3(s * 0.95, 0.99, 1.1), 0.07, glow(CY)));
      g.add(bar(new THREE.Vector3(s * 0.95, 0.99, 1.1), new THREE.Vector3(s * 1.05, 0.99, -0.2), 0.07, glow(MG)));
      g.add(bar(new THREE.Vector3(s * 1.05, 0.99, -0.2), new THREE.Vector3(s * 1.2, 0.99, -1.5), 0.07, glow(CY)));
    });
    // stepped pixel spoiler
    for (let i = 0; i < 5; i++) { g.add(mesh(new THREE.BoxGeometry(0.5, 0.2 + (i % 2) * 0.2, 0.3), glow(i % 2 ? MG : CY), -1.0 + i * 0.5, 1.5 + (i % 2) * 0.1, -2.2)); }
    const mats = [add(CY, 0.9), add(MG, 0.9), add("#ffffff", 0.9)];
    const trail = voxels(18, [0.1, 0.1, 0.1], 0.2, null, mats);
    g.add(trail);
    rearNozzles(g, CY, MG);
    const ug = underglow(CY, 1.3, 2.4, 0.4); g.add(ug);
    let nxt = 0;
    g.userData.tick = (t) => {
      if (t > nxt) {
        nxt = t + (Math.random() < 0.15 ? 0.03 : 0.09);
        const j = Math.random() < 0.2 ? 0.28 : 0.05;
        gc.position.set((Math.random() - 0.5) * j * 2, 0, (Math.random() - 0.5) * j); gm.position.set((Math.random() - 0.5) * -j * 2, 0, (Math.random() - 0.5) * j);
        gc.visible = Math.random() > 0.1; gm.visible = Math.random() > 0.1;
      }
      trail.userData.list.forEach((c, i) => { const p = ((t * 0.7 + i / 18) % 1); c.position.set((Math.random() - 0.5) * 0.15 + Math.sin(i * 3) * 0.7, 0.8 + (i % 4) * 0.15, -2.3 - p * 2.6); const s = c.userData.s * (1 - p); c.scale.set(s, s, s); });
      ug.material.color.set(Math.sin(t * 9) > 0 ? CY : MG); ug.material.opacity = 0.35 + Math.sin(t * 15) * 0.1;
    };
    return g;
  };

  function glitch(size) {
    size = size || 1;
    const g = new THREE.Group(), H = 5.2 * size;
    const mats = [add(CY, 0.95), add(MG, 0.95), add("#ffffff", 0.95)];
    const vox = voxels(46, [2.4 * size, H, 2.4 * size], 0.55 * size, null, mats);
    vox.children.forEach((c) => { c.userData.home.y += H / 2; c.position.copy(c.userData.home); });
    g.add(vox);
    const shells = [wire(CY), wire(MG), wire("#ffffff", 0.6)].map((m, i) => { const s = mesh(new THREE.BoxGeometry(2.3 * size, H, 2.3 * size), m, 0, H / 2, 0); g.add(s); return s; });
    const bars = [0, 1, 2].map(() => { const b = mesh(new THREE.PlaneGeometry(3.8 * size, 0.14 * size), add("#ffffff", 0.8)); b.rotation.x = -Math.PI / 2; g.add(b); return b; });
    const ring = mesh(new THREE.RingGeometry(0.9, 1.0, 4).rotateX(-Math.PI / 2), add(CY, 0.9), 0, 0.12, 0);
    const ring2 = mesh(new THREE.RingGeometry(0.9, 1.0, 4).rotateX(-Math.PI / 2), add(MG, 0.9), 0, 0.14, 0);
    g.add(ring, ring2);
    let t = 0, nxt = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const a = k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3);
      mats.forEach((m) => { m.opacity = 0.95 * a; });
      const rt = t > nxt; if (rt) nxt = t + 0.06;
      vox.userData.list.forEach((c) => {
        const u = c.userData;
        if (rt) c.position.copy(u.home).add(new THREE.Vector3((Math.random() - 0.5) * 0.5 * size, (Math.random() - 0.5) * 0.5 * size, (Math.random() - 0.5) * 0.5 * size));
        if (k > 0.45) { const q = (k - 0.45) / 0.55; c.position.addScaledVector(u.dir, q * q * 14 * dt * 60 * 0.02 * size * 6); }
        const s = u.s * (1 - clamp01((k - 0.5) * 1.6)); c.scale.set(s, s, s);
        c.visible = k < 0.3 || Math.random() > 0.2;
      });
      shells.forEach((sh, i) => { if (rt) sh.position.set((Math.random() - 0.5) * 0.5 * size * (i - 1), H / 2 + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4 * size); sh.visible = Math.random() > 0.1 && k < 0.8; sh.material.opacity = (i === 2 ? 0.6 : 0.8) * a; });
      bars.forEach((b, i) => { b.position.y = ((t * 2.2 + i / 3) % 1) * H; b.material.opacity = 0.8 * a; });
      const e = eo(clamp01(k * 1.2)); ring.scale.setScalar(1 + 5 * size * e); ring2.scale.setScalar(1 + 3.6 * size * e); ring.rotation.y = t; ring2.rotation.y = -t * 1.3;
      ring.material.opacity = 0.9 * (1 - k); ring2.material.opacity = 0.9 * (1 - k);
    };
    return g;
  }

  // ---------- QUAKE ----------
  const ROCK = "#6d4c41", LAVA = "#ff8a1f";
  GUN.quake = function () {
    const g = new THREE.Group();
    const rock = mat("#5d4037", { sh: 6, flat: true, spec: 0x221100 });
    const b = mesh(lumpy(new THREE.IcosahedronGeometry(0.7, 1), 0.14, 9), rock, 0.9, 0, 0); b.scale.set(1.6, 0.8, 0.85); g.add(b);
    [[0.5, 0.5, 0.2, 0.7], [1.0, 0.55, -0.2, -0.5], [1.5, 0.32, 0.3, 1.1], [0.8, -0.28, 0.5, 0.2]].forEach(([x, y, z, r]) => { const c = mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), glow(LAVA), x, y, z); c.rotation.z = r; c.rotation.y = r * 0.7; g.add(c); });
    const crown = new THREE.Group();
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, s = mesh(new THREE.ConeGeometry(0.17, 0.85, 5).rotateZ(-Math.PI / 2), rock, 0, Math.cos(a) * 0.42, Math.sin(a) * 0.42); s.rotation.y = Math.sin(a) * 0.3; crown.add(s); }
    crown.position.x = 2.0; g.add(crown);
    const core = mesh(new THREE.SphereGeometry(0.3, 14, 10), glow("#ffab00"), 2.0, 0, 0), h = halo("#ff6d00", 2.0, 0.8); h.position.set(2.1, 0, 0);
    g.add(core, h);
    const chips = [0, 1, 2, 3].map(() => { const c = mesh(new THREE.DodecahedronGeometry(0.12, 0), rock); g.add(c); return c; });
    g.userData.tick = (t) => {
      crown.rotation.x = t * 2.5; h.scale.setScalar(1.9 + Math.sin(t * 10) * 0.3);
      g.position.y = Math.sin(t * 40) * 0.012; core.material.color.setRGB(1, 0.6 + 0.2 * Math.sin(t * 9), 0.05);
      chips.forEach((c, i) => { const a = t * 3 + i * 1.57; c.position.set(2.0 + Math.cos(a * 0.7) * 0.2, Math.sin(a) * 0.7, Math.cos(a) * 0.7); c.rotation.set(a, a * 1.3, 0); });
    };
    return [g, 2.6];
  };

  CAR.quake = function () {
    const g = new THREE.Group();
    const rock = mat("#5d4037", { sh: 8, flat: true, spec: 0x332211, em: 0x120804 });
    g.add(hull([[0, 2.7], [0.65, 2.3], [1.15, 1.2], [1.25, -0.8], [0.95, -2.1], [0.3, -2.4], [0, -2.2]], 0.5, 0.95, rock, 0.1, true));
    g.add(cockpit("#7a5a45", LAVA));
    // lava seams
    [[-0.5, 1.6, 0.5, 0.7], [0.55, 0.5, 0.6, -0.5], [-0.6, -0.6, 0.55, 0.9], [0.5, -1.5, 0.5, -0.8], [0.0, 2.2, 0.35, 0.1]].forEach(([x, z, l, r]) => { const c = mesh(new THREE.BoxGeometry(l, 0.05, 0.06), glow(LAVA), x, 0.99, z); c.rotation.y = r; g.add(c); });
    const drill = new THREE.Group();
    drill.add(mesh(new THREE.ConeGeometry(0.5, 1.5, 12).rotateX(Math.PI / 2), mat("#9e9e9e", { sh: 160, spec: 0xffffff }), 0, 0, 0));
    for (let i = 0; i < 5; i++) { const ring = mesh(new THREE.TorusGeometry(0.46 - i * 0.085, 0.045, 6, 16), glow(i % 2 ? LAVA : "#ffe0b2"), 0, 0, -0.6 + i * 0.3); drill.add(ring); }
    drill.position.set(0, 0.7, 3.2); g.add(drill);
    [-1, 1].forEach((s) => { [[1.45, 0.75, 0.9, 0.5], [1.35, 0.7, -0.4, 0.42], [1.4, 0.7, -1.4, 0.4]].forEach(([x, y, z, r], i) => { const b = mesh(new THREE.DodecahedronGeometry(r, 0), rock, s * x, y, z); b.rotation.set(i, i * 2, 0); g.add(b); }); const n = nozzle("#ff6d00", "#ffd740"); n.position.set(s * 0.6, 0.72, -2.2); g.add(n); });
    const dust = [-1, 1].map((s) => { const d = halo("#8d6e63", 2.4, 0.5, true); d.position.set(s * 0.8, 0.3, -2.8); g.add(d); return d; });
    const ug = underglow("#ff6d00", 1.3, 2.4, 0.4); g.add(ug);
    g.userData.tick = (t) => {
      drill.rotation.z = t * 14; g.position.y = Math.sin(t * 38) * 0.015; g.position.x = Math.sin(t * 31) * 0.01;
      dust.forEach((d, i) => { d.scale.setScalar(2.2 + Math.sin(t * 3 + i) * 0.4); });
      ug.material.opacity = 0.35 + Math.sin(t * 7) * 0.1;
    };
    return g;
  };

  function quake(size) {
    size = size || 1;
    const g = new THREE.Group(), R = 9 * size;
    const cracks = [];
    const small = size < 1;
    for (let c = 0; c < (small ? 4 : 9); c++) {
      const grp = new THREE.Group(), a = (c / (small ? 4 : 9)) * TAU + Math.random() * 0.3;
      let px = 0, pz = 0, ang = a;
      for (let i = 0; i < (small ? 4 : 8); i++) {
        ang += (Math.random() - 0.5) * 0.7;
        const nx = px + Math.cos(ang) * (R / (small ? 4 : 8)), nz = pz + Math.sin(ang) * (R / (small ? 4 : 8));
        const A = new THREE.Vector3(px, 0.06, pz), B = new THREE.Vector3(nx, 0.06, nz);
        grp.add(bar(A, B, 0.42 * size, new THREE.MeshBasicMaterial({ color: "#1b0f0a", transparent: true, opacity: 0.8, depthWrite: false })));
        const hot = bar(new THREE.Vector3(px, 0.1, pz), new THREE.Vector3(nx, 0.1, nz), 0.17 * size, add(LAVA, 0.95));
        grp.add(hot);
        px = nx; pz = nz;
      }
      grp.scale.set(0.001, 1, 0.001); g.add(grp); cracks.push(grp);
    }
    const ring = mesh(new THREE.RingGeometry(0.9, 1.0, 56).rotateX(-Math.PI / 2), add("#d7b98a", 0.8), 0, 0.15, 0), ring2 = mesh(new THREE.RingGeometry(0.93, 1.0, 56).rotateX(-Math.PI / 2), add(LAVA, 0.8), 0, 0.17, 0);
    g.add(ring, ring2);
    const pillars = [];
    for (let i = 0; i < (small ? 4 : 12); i++) {
      const h = (2 + Math.random() * 3.4) * size, w = (0.7 + Math.random() * 0.6) * size;
      const p = mesh(new THREE.ConeGeometry(w, h, 5), mat(ROCK, { sh: 6, flat: true }), 0, 0, 0);
      const a = Math.random() * TAU, r = R * (0.18 + Math.random() * 0.7);
      p.userData = { h, x: Math.cos(a) * r, z: Math.sin(a) * r, d: Math.random() * 0.3, r };
      p.position.set(p.userData.x, -h, p.userData.z); p.rotation.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
      g.add(p); pillars.push(p);
    }
    const debris = [];
    for (let i = 0; i < (small ? 6 : 16); i++) { const d = mesh(new THREE.DodecahedronGeometry((0.22 + Math.random() * 0.3) * size, 0), mat("#5d4037", { sh: 4, flat: true })); d.userData = { a: Math.random() * TAU, v: (2 + Math.random() * 7) * size, vy: (6 + Math.random() * 8) * size, s: Math.random() * 4 }; g.add(d); debris.push(d); }
    const dust = [];
    for (let i = 0; i < (small ? 2 : 6); i++) { const d = halo("#b08d63", 5 * size, 0.55, true); d.userData = { a: (i / 6) * TAU }; g.add(d); dust.push(d); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = eo(clamp01(k / 0.4)), a = k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3);
      cracks.forEach((c) => { c.scale.set(grow, 1, grow); c.children.forEach((m) => { m.material.opacity = (m.material.blending === THREE.AdditiveBlending ? 0.95 : 0.8) * a * (m.material.blending === THREE.AdditiveBlending ? 0.7 + 0.3 * Math.sin(t * 14) : 1); }); });
      const e = eo(clamp01(k * 1.3)); ring.scale.setScalar(R * 0.15 + R * e); ring2.scale.setScalar(R * 0.1 + R * 0.8 * e);
      ring.material.opacity = 0.8 * (1 - k); ring2.material.opacity = 0.8 * (1 - k);
      pillars.forEach((p) => { const u = p.userData, q = clamp01((k - u.d) / 0.25), down = k > 0.7 ? clamp01((k - 0.7) / 0.3) : 0; p.position.y = -u.h + u.h * 1.0 * eo(q) * (1 - down) - u.h * 0.0 + (q > 0 ? 0 : 0); p.position.y = (-u.h * 0.5) + u.h * 0.55 * eo(q) - u.h * 0.9 * down; });
      debris.forEach((d) => { const u = d.userData, tt = clamp01((k - 0.05) * 1.3); d.position.set(Math.cos(u.a) * u.v * tt, Math.max(0.1, u.vy * tt - 14 * tt * tt * size), Math.sin(u.a) * u.v * tt); d.rotation.set(u.s * tt * 4, u.s * tt * 3, 0); d.visible = k < 0.95; });
      dust.forEach((d) => { const u = d.userData, rr = R * (0.2 + 0.7 * e); d.position.set(Math.cos(u.a + t * 0.3) * rr, 0.8 + k * 2, Math.sin(u.a + t * 0.3) * rr); d.material.opacity = 0.55 * a * (1 - k * 0.5); });
    };
    return g;
  }

  // ---------- BLOOM ----------
  const PINK = "#ff80ab", MAGP = "#ec407a", LEAF = "#66bb6a";
  function petal(len, wid, color) {
    const g = new THREE.Group();
    const m = mesh(new THREE.SphereGeometry(1, 12, 8), mat(color, { sh: 110, spec: 0xffffff, em: 0x3a0a1a }), 0, len / 2, 0);
    m.scale.set(wid, len / 2, wid * 0.28);
    g.add(m);
    return g;
  }
  function flowerHead(n, len, wid, cols, tilt) { // opens toward +y
    const g = new THREE.Group(), ps = [];
    for (let i = 0; i < n; i++) {
      const piv = new THREE.Group(); piv.rotation.y = (i / n) * TAU;
      const p = petal(len, wid, cols[i % cols.length]); p.rotation.z = tilt; piv.add(p); g.add(piv); ps.push(p);
    }
    g.userData.petals = ps;
    return g;
  }

  GUN.bloom = function () {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.9, 12).rotateZ(Math.PI / 2), mat("#43a047", { sh: 60, spec: 0xaaffaa }), 0.9, 0, 0));
    [[0.5, 0.35], [1.2, -0.35]].forEach(([x, s]) => { const lf = mesh(new THREE.SphereGeometry(1, 10, 8), mat(LEAF, { sh: 60 }), x, s, 0); lf.scale.set(0.5, 0.1, 0.28); lf.rotation.z = s > 0 ? 0.5 : -0.5; g.add(lf); });
    const f1 = flowerHead(8, 1.0, 0.36, [MAGP, PINK], 0.5), f2 = flowerHead(8, 0.7, 0.3, ["#fff0f5", PINK], 0.3);
    f2.rotation.y = 0.4;
    const fl = new THREE.Group(); fl.add(f1, f2); fl.rotation.z = -Math.PI / 2; fl.position.x = 1.9; g.add(fl);
    const core = mesh(new THREE.SphereGeometry(0.2, 12, 10), glow("#ffe082"), 2.05, 0, 0), h = halo("#ff80ab", 1.8, 0.65); h.position.set(2.1, 0, 0);
    g.add(core, h);
    const pol = [];
    for (let i = 0; i < 8; i++) { const p = halo("#fff3b0", 0.16, 0.9); p.userData = { a: Math.random() * 6.283, p: Math.random() }; g.add(p); pol.push(p); }
    g.userData.tick = (t) => {
      const o = 0.5 + 0.18 * Math.sin(t * 2.4);
      f1.userData.petals.forEach((p) => { p.rotation.z = o; }); f2.userData.petals.forEach((p) => { p.rotation.z = o * 0.65; });
      fl.rotation.x = t * 0.8; h.scale.setScalar(1.7 + Math.sin(t * 4) * 0.2);
      pol.forEach((p) => { const u = p.userData; u.p = (u.p + 0.008) % 1; p.position.set(2.1 + u.p * 0.9, Math.cos(u.a + t) * 0.35 * u.p, Math.sin(u.a + t) * 0.35 * u.p); p.material.opacity = 0.9 * Math.sin(u.p * Math.PI); });
    };
    return [g, 2.85];
  };

  CAR.bloom = function () {
    const g = new THREE.Group();
    g.add(hull([[0, 3.0], [0.55, 2.3], [1.0, 0.8], [1.1, -1.0], [0.75, -2.2], [0, -2.0]], 0.45, 0.95, mat(PINK, { sh: 150, spec: 0xffffff, em: 0x4a0f24 }), 0.14));
    g.add(cockpit("#f06292", "#fff0f5"));
    // lotus throne: a ring of petals rising behind the driver
    const lot = flowerHead(9, 1.5, 0.5, [MAGP, "#fff0f5", PINK], 0.55);
    lot.rotation.x = 0.35; lot.position.set(0, 0.9, -1.55); g.add(lot);
    const lot2 = flowerHead(7, 1.0, 0.4, ["#fff0f5", PINK], 0.3); lot2.position.set(0, 0.95, -1.55); lot2.rotation.x = 0.35; g.add(lot2);
    // petal fenders
    [-1, 1].forEach((s) => { for (let i = 0; i < 3; i++) { const pf = mesh(new THREE.SphereGeometry(1, 12, 8), mat(i % 2 ? "#fff0f5" : MAGP, { sh: 120, spec: 0xffffff }), s * 1.18, 0.8 + i * 0.05, 1.3 - i * 1.15); pf.scale.set(0.26, 0.3 + i * 0.04, 0.85); pf.rotation.z = -s * 0.35; g.add(pf); } });
    // vines along the sides
    const vines = [];
    [-1, 1].forEach((s) => { const ch = []; for (let i = 0; i < 10; i++) { const b = mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(LEAF, { sh: 60 })); g.add(b); ch.push(b); } vines.push([s, ch]); });
    const bud = mesh(new THREE.SphereGeometry(0.28, 12, 10), glow("#ffe082"), 0, 1.0, 2.7);
    const bh = halo(PINK, 1.8, 0.7); bh.position.set(0, 1.0, 2.7); g.add(bud, bh);
    const drift = [];
    for (let i = 0; i < 14; i++) { const d = mesh(new THREE.CircleGeometry(0.17, 8), glow(i % 2 ? PINK : "#fff0f5", 0.9)); d.userData = { p: Math.random(), a: Math.random() * 6.283 }; g.add(d); drift.push(d); }
    rearNozzles(g, MAGP, "#fff0f5");
    const ug = underglow(PINK, 1.3, 2.4, 0.4); g.add(ug);
    g.userData.tick = (t) => {
      const o = 0.5 + 0.2 * Math.sin(t * 1.8);
      lot.userData.petals.forEach((p, i) => { p.rotation.z = o + Math.sin(t * 3 + i) * 0.05; }); lot2.userData.petals.forEach((p) => { p.rotation.z = o * 0.6; });
      lot.rotation.y = t * 0.3; lot2.rotation.y = -t * 0.4;
      vines.forEach(([s, ch]) => ch.forEach((b, i) => { b.position.set(s * (1.1 + Math.sin(t * 2 + i * 0.7) * 0.06), 0.9 + Math.sin(i * 0.9 + t) * 0.07, 2.0 - i * 0.42); }));
      bh.scale.setScalar(1.7 + Math.sin(t * 5) * 0.2);
      drift.forEach((d) => { const u = d.userData; u.p = (u.p + 0.006) % 1; d.position.set(Math.cos(u.a + t * 0.8) * (0.8 + u.p * 1.6), 2.4 - u.p * 2.2, -1.2 - u.p * 2.4 + Math.sin(u.a) * 0.6); d.rotation.set(t * 2 + u.a, t + u.a, 0); d.material.opacity = 0.9 * Math.sin(u.p * Math.PI); });
      ug.material.opacity = 0.36 + Math.sin(t * 2.5) * 0.1;
    };
    return g;
  };

  function bloom(size) {
    size = size || 1;
    const g = new THREE.Group(), H = 5.5 * size;
    const stemGeo = new THREE.CylinderGeometry(0.2 * size, 0.34 * size, H, 10); stemGeo.translate(0, H / 2, 0);
    const stem = mesh(stemGeo, mat("#43a047", { sh: 60, spec: 0xaaffaa })); g.add(stem);
    const leaves = [0, 1].map((i) => { const lf = mesh(new THREE.SphereGeometry(1, 10, 8), mat(LEAF, { sh: 60 })); lf.scale.set(1.1 * size, 0.16 * size, 0.5 * size); lf.rotation.y = i * 3.1; lf.userData = { i }; g.add(lf); return lf; });
    const head = new THREE.Group();
    const f1 = flowerHead(10, 2.6 * size, 0.85 * size, [MAGP, PINK], 1.4), f2 = flowerHead(8, 1.7 * size, 0.65 * size, ["#fff0f5", PINK], 1.2);
    f2.rotation.y = 0.35;
    const core = mesh(new THREE.SphereGeometry(0.55 * size, 14, 10), glow("#ffe082")), hh = halo("#ff80ab", 6 * size, 0.55);
    head.add(f1, f2, core, hh); g.add(head);
    const vines = [];
    const lite = size < 1.2;
    for (let v = 0; v < (lite ? 3 : 6); v++) { const ch = []; for (let i = 0; i < 12; i++) { const b = mesh(new THREE.SphereGeometry((0.22 - i * 0.012) * size, 8, 6), mat(i % 3 === 0 ? MAGP : LEAF, { sh: 60 })); g.add(b); ch.push(b); } vines.push(ch); }
    const drift = [];
    for (let i = 0; i < (lite ? 8 : 22); i++) { const d = mesh(new THREE.CircleGeometry(0.28 * size, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? PINK : "#fff0f5", transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); d.userData = { p: Math.random(), a: Math.random() * 6.283, r: 0.8 + Math.random() * 2.4 }; g.add(d); drift.push(d); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = eo(clamp01(k / 0.3)), open = eo(clamp01((k - 0.2) / 0.3)), a = k < 0.72 ? 1 : clamp01(1 - (k - 0.72) / 0.28);
      fade(g, a); // first, so base opacities are captured before the petals are animated
      stem.scale.y = Math.max(0.001, grow); stem.rotation.z = Math.sin(t * 2) * 0.03; head.position.y = H * grow;
      head.scale.setScalar(Math.max(0.001, 0.4 + 0.6 * open) * (1 + Math.sin(t * 6) * 0.02));
      const tilt = 1.45 - 1.1 * open;
      f1.userData.petals.forEach((p, i) => { p.rotation.z = tilt + Math.sin(t * 3 + i) * 0.04; }); f2.userData.petals.forEach((p) => { p.rotation.z = tilt * 0.7; });
      f1.rotation.y = t * 0.3; f2.rotation.y = -t * 0.4;
      leaves.forEach((lf) => { lf.position.set(Math.cos(lf.userData.i * 3.1) * 0.7 * size, H * 0.4 * grow, Math.sin(lf.userData.i * 3.1) * 0.7 * size); lf.scale.setScalar(grow); });
      vines.forEach((ch, v) => { const base = (v / vines.length) * TAU, ext = eo(clamp01((k - 0.1) / 0.4)); ch.forEach((b, i) => { const f = i / 11, r = (0.6 + f * 6.5 * ext) * size, ang = base + f * 1.6 + Math.sin(t + v) * 0.1; b.position.set(Math.cos(ang) * r, 0.25 * size + Math.sin(f * 3 + t * 2 + v) * 0.18 * size, Math.sin(ang) * r); b.visible = f <= ext + 0.05; }); });
      drift.forEach((d) => { const u = d.userData; u.p = (u.p + dt * 0.5) % 1; const ang = u.a + t * 1.2; d.position.set(Math.cos(ang) * u.r * size * (0.6 + u.p), (H * grow + 1.2 * size) - u.p * (H * 0.9) * (open > 0.2 ? 1 : 0), Math.sin(ang) * u.r * size * (0.6 + u.p)); d.rotation.set(t * 2 + u.a, t + u.a, 0); d.visible = open > 0.2; d.material.opacity = 0.9 * Math.sin(u.p * Math.PI) * a; });
    };
    return g;
  }


  // =====================================================================
  //                 FIRST CODE  (terminal / hacker theme)
  // =====================================================================
  const TERM = "#00ff6a", TERMD = "#052a14", TERMM = "#0f6b3a";
  function codeTex() {
    const [c, x] = cvs(128, 512);
    x.fillStyle = "#000"; x.fillRect(0, 0, 128, 512);
    x.font = "bold 15px monospace"; x.textAlign = "center";
    const chars = "01{}<>/;=+*#$%&[]()\\|~";
    for (let col = 0; col < 8; col++) {
      const cx = 8 + col * 16, start = Math.random() * 512, len = 8 + ((Math.random() * 22) | 0);
      for (let i = 0; i < len; i++) {
        const y = (start + i * 17) % 512, a = 1 - i / len;
        x.fillStyle = i === 0 ? "#eafff2" : "rgba(0,255,106," + (0.15 + a * 0.85) + ")";
        x.fillText(chars[(Math.random() * chars.length) | 0], cx, y);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function textTex(text, color, font, w, h) {
    const [c, x] = cvs(w || 256, h || 128);
    x.font = font || "bold 64px monospace"; x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = color; x.shadowBlur = 14; x.fillStyle = color;
    x.fillText(text, c.width / 2, c.height / 2 + 2);
    x.shadowBlur = 0; x.fillStyle = "#ffffff"; x.globalAlpha = 0.55; x.fillText(text, c.width / 2, c.height / 2 + 2);
    return new THREE.CanvasTexture(c);
  }
  const screenMat = (tex, op) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op == null ? 0.95 : op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const textSprite = (text, color, size, w, h, font) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(text, color, font, w, h), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size * ((w || 256) / (h || 128)), size, 1);
    return s;
  };
  function chevron(dir, color) { // "<" (dir -1) or ">" (dir 1), in the XY plane
    const g = new THREE.Group(), m = glow(color);
    [1, -1].forEach((s) => { const b = mesh(new THREE.BoxGeometry(0.4, 0.1, 0.1), m); b.position.set(0, s * 0.14, 0); b.rotation.z = (dir < 0 ? s : -s) * 0.75; g.add(b); });
    return g;
  }

  GUN.firstcode = function () {
    const g = new THREE.Group();
    const dark = mat("#07130d", { sh: 110, spec: 0x66ff99, em: 0x021008, flat: true });
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.52, 0.5), dark, 0.75, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.1, 10).rotateZ(Math.PI / 2), mat("#14281d", { sh: 120, spec: 0x99ffbb }), 1.9, 0, 0));
    const tex = codeTex();
    [1, -1].forEach((s) => { const sc = mesh(new THREE.PlaneGeometry(1.15, 0.34), screenMat(tex), 0.78, 0, s * 0.27); if (s < 0) sc.rotation.y = Math.PI; g.add(sc); });
    [0.1, 0.55, 1.0, 1.4].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.06, 0.56, 0.54), glow(TERM), x, 0, 0)));
    const lt = chevron(-1, TERM), gt = chevron(1, TERM);
    lt.position.set(2.3, 0, 0); gt.position.set(2.85, 0, 0); g.add(lt, gt);
    const core = mesh(new THREE.OctahedronGeometry(0.17, 0), glow("#eafff2"), 2.58, 0, 0), h = halo(TERM, 1.7, 0.7); h.position.set(2.58, 0, 0);
    g.add(core, h);
    const glyphs = ["0", "1", "{", "}", "/", ";"].map((ch) => textTex(ch, TERM, "bold 80px monospace", 64, 64));
    const bits = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphs[i], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(0.34, 0.34, 1); s.userData = { a: (i / 6) * 6.283, r: 0.55 + (i % 3) * 0.12 }; g.add(s); bits.push(s); }
    g.userData.tick = (t) => {
      tex.offset.y = (-t * 0.7) % 1;
      core.rotation.x = t * 3; core.rotation.y = t * 2; h.scale.setScalar(1.6 + Math.sin(t * 8) * 0.2);
      bits.forEach((s, i) => { const u = s.userData, a = u.a + t * 1.6; s.position.set(2.58 + Math.sin(a * 0.5) * 0.15, Math.sin(a) * u.r, Math.cos(a) * u.r); if (Math.random() < 0.05) s.material.map = glyphs[(Math.random() * 6) | 0]; });
    };
    return [g, 3.15];
  };

  CAR.firstcode = function () {
    const g = new THREE.Group();
    g.add(hull([[0, 2.9], [0.6, 2.0], [1.05, 1.0], [1.1, -1.0], [0.9, -2.3], [0, -2.0]], 0.45, 0.95, mat("#07130d", { sh: 110, spec: 0x66ff99, em: 0x02100a }), 0.05, true));
    g.add(cockpit("#0e2318", TERM));
    [-1, 1].forEach((s) => {
      g.add(bar(new THREE.Vector3(s * 0.6, 0.99, 2.0), new THREE.Vector3(s * 1.05, 0.99, 1.0), 0.07, glow(TERM)));
      g.add(bar(new THREE.Vector3(s * 1.05, 0.99, 1.0), new THREE.Vector3(s * 1.1, 0.99, -1.0), 0.07, glow(TERM)));
      g.add(bar(new THREE.Vector3(s * 1.1, 0.99, -1.0), new THREE.Vector3(s * 0.9, 0.99, -2.2), 0.07, glow(TERM)));
    });
    const tex = codeTex();
    // monitor spoiler showing scrolling code
    g.add(mesh(new THREE.BoxGeometry(2.3, 0.95, 0.12), mat("#0b1912", { sh: 90 }), 0, 1.9, -2.2));
    const mon = mesh(new THREE.PlaneGeometry(2.1, 0.78), screenMat(tex), 0, 1.9, -2.27); mon.rotation.y = Math.PI; g.add(mon);
    [-0.9, 0.9].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.1, 0.8, 0.2), mat("#0b1912"), x, 1.35, -2.2)));
    // data-stream wings
    const wings = [-1, 1].map((s) => { const w = mesh(new THREE.PlaneGeometry(1.0, 1.7), screenMat(tex, 0.55), s * 1.55, 1.5, 0.3); w.rotation.y = Math.PI / 2; g.add(w); return w; });
    const holo = textSprite("</>", TERM, 1.0, 256, 128); holo.position.set(0, 1.75, 1.9); g.add(holo);
    const cursor = mesh(new THREE.BoxGeometry(0.3, 0.5, 0.12), glow("#eafff2"), 0, 1.02, 2.95); g.add(cursor);
    rearNozzles(g, TERM, "#eafff2");
    const ug = underglow(TERM, 1.3, 2.4, 0.4); g.add(ug);
    g.userData.tick = (t) => {
      tex.offset.y = (-t * 0.55) % 1;
      cursor.visible = Math.sin(t * 6) > -0.2; holo.position.y = 1.75 + Math.sin(t * 2) * 0.08; holo.material.opacity = 0.7 + Math.sin(t * 9) * 0.25;
      wings.forEach((w, i) => { w.material.opacity = 0.45 + 0.2 * Math.sin(t * 7 + i * 2); });
      ug.material.opacity = 0.35 + Math.sin(t * 5) * 0.1;
    };
    return g;
  };

  // falling code column + ERROR tag; the target is "deleted" into scattering bits (base at y=0)
  function codeblock(size) {
    size = size || 1;
    const g = new THREE.Group(), H = 5.6 * size, tex = codeTex();
    const planes = [0, 1, 2].map((i) => { const p = mesh(new THREE.PlaneGeometry(2.6 * size, H), screenMat(tex, 0.85), 0, H / 2, 0); p.rotation.y = (i * Math.PI) / 3; g.add(p); return p; });
    const cage = mesh(new THREE.BoxGeometry(2.4 * size, H, 2.4 * size), wire(TERM, 0.9), 0, H / 2, 0); g.add(cage);
    [-1, 1].forEach((s) => { // [ and ]
      g.add(mesh(new THREE.BoxGeometry(0.16 * size, H * 0.85, 0.16 * size), glow(TERM), s * 1.6 * size, H / 2, 0));
      [-1, 1].forEach((v) => g.add(mesh(new THREE.BoxGeometry(0.5 * size, 0.16 * size, 0.16 * size), glow(TERM), s * 1.4 * size, H / 2 + v * H * 0.42, 0)));
    });
    const err = textSprite("ERROR", "#ff4d4d", 1.0 * size, 256, 96, "bold 56px monospace"); err.position.y = H + 0.7 * size; g.add(err);
    const ring = mesh(new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2), add(TERM, 0.9), 0, 0.12, 0); g.add(ring);
    const mats = [glow(TERM), glow("#eafff2")], geo = cubeGeo(), bits = [];
    for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(geo, mats[i % 2]); const s = (0.14 + Math.random() * 0.22) * size; c.scale.set(s, s, s); c.userData = { home: new THREE.Vector3((Math.random() - 0.5) * 2.0 * size, Math.random() * H, (Math.random() - 0.5) * 2.0 * size), dir: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize(), s }; c.position.copy(c.userData.home); g.add(c); bits.push(c); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      tex.offset.y = (-t * 1.9) % 1;
      const rise = eo(clamp01(k / 0.2)), collapse = k > 0.55 ? clamp01((k - 0.55) / 0.35) : 0;
      g.scale.y = Math.max(0.001, rise * (1 - collapse * 0.95));
      const a = k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3);
      planes.forEach((p) => { p.material.opacity = (0.55 + 0.35 * Math.abs(Math.sin(t * 20))) * a; });
      cage.material.opacity = 0.9 * a; cage.visible = Math.random() > 0.08;
      err.visible = k > 0.15 && (Math.floor(t * 8) % 2 === 0 || k > 0.6); err.material.opacity = a;
      ring.scale.setScalar(1 + 5 * size * eo(clamp01(k * 1.3))); ring.material.opacity = 0.9 * (1 - k);
      bits.forEach((c) => { const u = c.userData; c.position.copy(u.home); if (k > 0.45) c.position.addScaledVector(u.dir, (k - 0.45) * 9 * size); const s = u.s * (1 - clamp01((k - 0.55) * 2)); c.scale.set(s, s, s); c.visible = Math.random() > 0.06; });
    };
    return g;
  }


  // =====================================================================
  //                 COB CLAN  (corn theme)
  // =====================================================================
  const CORN = "#f6c944", CORND = "#d9a521", HUSK = "#6fae3a", HUSKD = "#4d8a28", POPC = "#fff6d6";
  function cobTex(rx, ry) {
    const [c, x] = cvs(256, 256);
    x.fillStyle = "#c98f12"; x.fillRect(0, 0, 256, 256);
    const cw = 256 / 12, ch = 256 / 14;
    for (let r = 0; r < 14; r++) for (let q = 0; q < 13; q++) {
      const cx = (q + (r % 2 ? 0.5 : 0) + 0.5) * cw, cy = (r + 0.5) * ch;
      const g = x.createRadialGradient(cx - cw * 0.15, cy - ch * 0.2, 1, cx, cy, cw * 0.62);
      g.addColorStop(0, "#fff0a0"); g.addColorStop(0.55, CORN); g.addColorStop(1, "#c98f12");
      x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, cw * 0.46, ch * 0.47, 0, 0, 7); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || rx || 1);
    return t;
  }
  const cobMat = (rx, ry) => { const m = mat("#ffffff", { sh: 60, spec: 0x665522, em: 0x2a1a00 }); m.map = cobTex(rx, ry); return m; };
  const leafMat = () => mat(HUSK, { sh: 40, spec: 0xaaffaa, em: 0x0f2a08, side: THREE.DoubleSide });
  const lumpyPop = (r, seed) => lumpy(new THREE.IcosahedronGeometry(r, 1), 0.28, seed);
  function popPiece(geo) { return mesh(geo, mat(POPC, { sh: 20, em: 0x3a2e08, flat: true })); }

  GUN.cobclan = function () {
    const g = new THREE.Group();
    const body = mesh(new THREE.CylinderGeometry(0.37, 0.33, 1.9, 22).rotateZ(-Math.PI / 2), cobMat(3, 3), 1.0, 0, 0);
    g.add(body);
    g.add(mesh(new THREE.SphereGeometry(0.33, 16, 12), mat(CORND, { sh: 60 }), 1.95, 0, 0));
    g.add(mesh(new THREE.CircleGeometry(0.2, 16).rotateY(Math.PI / 2), glow("#2a1500"), 2.29, 0, 0)); // the barrel opening
    g.add(mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 24).rotateY(Math.PI / 2), mat("#ffcf40", { sh: 120, spec: 0xffffff }), 1.7, 0, 0));
    // husk leaves wrapped round the back end
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, lf = mesh(new THREE.SphereGeometry(1, 12, 8), leafMat(), 0, 0, 0);
      lf.scale.set(0.75, 0.1, 0.26);
      const piv = new THREE.Group(); piv.rotation.x = a; lf.position.set(-0.25, 0.34, 0); lf.rotation.z = 0.35; piv.add(lf); piv.position.x = 0.35; g.add(piv);
    }
    // corn silk
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, s = mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.5, 4), glow(i % 2 ? "#e0b66a" : "#f7e3a0")); s.position.set(-0.1, Math.cos(a) * 0.12, Math.sin(a) * 0.12); s.rotation.z = Math.PI / 2 + Math.cos(a) * 0.3; s.rotation.x = Math.sin(a) * 0.3; g.add(s); }
    const geos = [lumpyPop(0.16, 2), lumpyPop(0.14, 5), lumpyPop(0.18, 9)];
    const pops = [];
    for (let i = 0; i < 7; i++) { const p = popPiece(geos[i % 3]); p.userData = { p: i / 7, a: (i / 7) * 6.283 }; g.add(p); pops.push(p); }
    const h = halo("#ffd23f", 1.7, 0.6); h.position.set(2.45, 0, 0); g.add(h);
    g.userData.tick = (t) => {
      body.rotation.x = t * 0.9;
      h.scale.setScalar(1.6 + Math.sin(t * 7) * 0.2);
      pops.forEach((p) => { const u = p.userData; u.p = (u.p + 0.011) % 1; const k = u.p; p.position.set(2.3 + k * 0.9, Math.sin(k * Math.PI) * 0.55 * Math.cos(u.a), Math.sin(k * Math.PI) * 0.55 * Math.sin(u.a)); p.scale.setScalar(0.3 + Math.sin(Math.min(1, k * 3) * Math.PI / 2) * 0.9 - k * 0.5); p.rotation.set(t * 4 + u.a, t * 3, 0); });
    };
    return [g, 3.25];
  };

  CAR.cobclan = function () {
    const g = new THREE.Group();
    const cob = mesh(new THREE.CylinderGeometry(1, 1, 4.2, 30).rotateX(Math.PI / 2), cobMat(5, 3), 0, 0.35, 0);
    cob.scale.set(1.15, 0.42, 1); g.add(cob);
    [-1, 1].forEach((s) => { const cap = mesh(new THREE.SphereGeometry(1, 20, 14), mat(CORND, { sh: 60, spec: 0x665522 }), 0, 0.35, s * 2.1); cap.scale.set(1.15, 0.42, 0.62); g.add(cap); });
    g.add(cockpit(HUSK, "#fff3b0"));
    // husk leaves fanning out of the back
    const leaves = [];
    for (let i = 0; i < 7; i++) {
      const piv = new THREE.Group(); piv.position.set(0, 0.55, -2.25); piv.rotation.y = Math.PI + (i - 3) * 0.26;
      const lf = mesh(new THREE.SphereGeometry(1, 12, 8), leafMat(), 0, 0.25, 1.1); lf.scale.set(0.38, 0.06, 1.2); lf.rotation.x = -0.35;
      piv.add(lf); g.add(piv); leaves.push(piv);
    }
    // side leaf fenders
    [-1, 1].forEach((s) => { const lf = mesh(new THREE.SphereGeometry(1, 14, 8), leafMat(), s * 1.25, 0.52, 0.4); lf.scale.set(0.22, 0.07, 1.5); lf.rotation.z = -s * 0.3; g.add(lf); });
    // corn silk tassel on the nose
    const silk = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, s = mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.9, 4), glow(i % 2 ? "#e0b66a" : "#f7e3a0")); s.userData = { a }; g.add(s); silk.push(s); }
    // popcorn pops out of the exhaust
    const geos = [lumpyPop(0.2, 1), lumpyPop(0.17, 4), lumpyPop(0.22, 8)];
    const pops = [];
    for (let i = 0; i < 12; i++) { const p = popPiece(geos[i % 3]); p.userData = { p: i / 12, x: (Math.random() - 0.5) * 1.1 }; g.add(p); pops.push(p); }
    rearNozzles(g, "#ffb300", "#fff3b0");
    const ug = underglow(CORN, 1.4, 2.5, 0.45); g.add(ug);
    g.userData.tick = (t) => {
      leaves.forEach((p, i) => { p.rotation.x = Math.sin(t * 3 + i) * 0.08; p.children[0].rotation.x = -0.35 + Math.sin(t * 4 + i * 0.7) * 0.12; });
      silk.forEach((s) => { const a = s.userData.a + Math.sin(t * 3) * 0.1; s.position.set(Math.cos(a) * 0.28, 0.45 + Math.sin(a) * 0.12, 2.9); s.rotation.x = Math.PI / 2 + 0.25 + Math.sin(a) * 0.3 + Math.sin(t * 5 + a) * 0.06; s.rotation.z = Math.cos(a) * 0.4; });
      pops.forEach((p) => { const u = p.userData; u.p = (u.p + 0.012) % 1; const k = u.p; p.position.set(u.x * (0.4 + k), 0.8 + Math.sin(k * Math.PI) * 1.2, -2.5 - k * 3.2); p.scale.setScalar(Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k * 0.6) + 0.05); p.rotation.set(t * 5 + k * 6, t * 4, 0); });
      ug.material.opacity = 0.4 + Math.sin(t * 5) * 0.1;
    };
    return g;
  };

  // a cob falls from the sky, slams down and bursts into popcorn (base at y=0)
  function popcorn(size) {
    size = size || 1;
    const g = new THREE.Group(), H = 9 * size, hit = 0.26;
    const cob = new THREE.Group();
    cob.add(mesh(new THREE.CylinderGeometry(0.5 * size, 0.44 * size, 2.8 * size, 20), cobMat(2, 3)));
    for (let i = 0; i < 5; i++) { const lf = mesh(new THREE.SphereGeometry(1, 10, 8), leafMat(), 0, -1.3 * size, 0); lf.scale.set(0.2 * size, 1.0 * size, 0.05 * size); const piv = new THREE.Group(); piv.rotation.y = (i / 5) * TAU; piv.rotation.z = 0.0; lf.position.set(0.3 * size, -1.5 * size, 0); lf.rotation.z = 0.2; piv.add(lf); cob.add(piv); }
    g.add(cob);
    const geos = [lumpyPop(0.34 * size, 3), lumpyPop(0.3 * size, 6), lumpyPop(0.38 * size, 10), lumpyPop(0.28 * size, 13)];
    const cream = mat(POPC, { sh: 20, em: 0x3a2e08, flat: true, op: 1 }), kern = mat(CORN, { sh: 70, op: 1 });
    const pcs = [];
    for (let i = 0; i < 34; i++) {
      const isK = i % 4 === 3, m = new THREE.Mesh(isK ? new THREE.SphereGeometry(0.17 * size, 8, 6) : geos[i % 4], isK ? kern : cream);
      if (isK) m.scale.set(1, 1.3, 0.8);
      m.userData = { a: Math.random() * 6.283, v: (2.5 + Math.random() * 7) * size, vy: (7 + Math.random() * 9) * size, s: Math.random() * 6, k: isK };
      m.visible = false; g.add(m); pcs.push(m);
    }
    const ring = mesh(new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2), add("#ffd23f", 0.9), 0, 0.12, 0);
    const flash = halo("#fff3b0", 7 * size, 0.9); flash.position.y = 1.0 * size;
    g.add(ring, flash);
    g.userData.update = (dt, k) => {
      const a = k < 0.75 ? 1 : clamp01(1 - (k - 0.75) / 0.25);
      if (k < hit) {
        const q = k / hit; cob.visible = true;
        cob.position.y = 1.4 * size + (H - 1.4 * size) * (1 - q * q); cob.rotation.z = q * 7; cob.rotation.x = q * 2;
      } else cob.visible = false;
      const tt = clamp01((k - hit) / (1 - hit)) * 1.7;
      pcs.forEach((p) => {
        const u = p.userData; p.visible = k >= hit && a > 0;
        if (!p.visible) return;
        const y = u.vy * tt - 9 * tt * tt * size, bounce = y < 0.15 * size ? Math.abs(y) * 0.45 + 0.15 * size : y;
        p.position.set(Math.cos(u.a) * u.v * tt, Math.max(0.15 * size, bounce), Math.sin(u.a) * u.v * tt);
        p.rotation.set(u.s * tt * 4, u.s * tt * 3, 0);
        p.scale.setScalar(0.25 + 0.75 * eo(clamp01(tt * 5)));
        p.material.opacity = a; p.material.transparent = true;
      });
      const e = k >= hit ? eo(clamp01((k - hit) * 2.2)) : 0;
      ring.scale.setScalar(Math.max(0.001, 1 + 6.5 * size * e)); ring.material.opacity = k >= hit ? 0.9 * (1 - e) : 0;
      flash.scale.setScalar(7 * size * (1 + e)); flash.material.opacity = k >= hit ? 0.9 * Math.pow(1 - clamp01((k - hit) * 3), 2) : 0;
    };
    return g;
  }

  const MYTHIC = ["galaxy", "rainbow", "solar", "aurora", "plasma", "comet", "nebula", "chronos", "voidstorm"];

  function car(kind) {
    if (!CAR[kind]) return null;
    const g = CAR[kind]();
    g.userData.secretModel = kind;
    return g;
  }


  // =====================================================================
  //                       ABILITY / POWER MODELS
  //  Drop-in replacements for the old makeXxx() effect builders. Each returns a Group whose
  //  userData.update(dt, k, life) animates it (k = 0→1 progress through its life).
  // =====================================================================
  const eo = (k) => 1 - Math.pow(1 - k, 3);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // multiply every material's own base opacity by a (so layered glows keep their relative strength)
  function fade(root, a) {
    root.traverse((o) => {
      const m = o.material;
      if (!m) return;
      if (m.userData.bo == null) { m.userData.bo = m.opacity == null ? 1 : m.opacity; m.transparent = true; }
      m.opacity = m.userData.bo * a;
    });
  }
  const bo = (m) => (m.userData.bo == null ? (m.opacity == null ? 1 : m.opacity) : m.userData.bo);
  function ringTex() {
    if (TEX.ring) return TEX.ring;
    const [c, x] = cvs(256, 256);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.4, "rgba(0,0,0,0)");
    g.addColorStop(0.46, "rgba(255,224,130,0.85)"); g.addColorStop(0.5, "rgba(255,255,255,1)");
    g.addColorStop(0.55, "rgba(255,171,64,0.7)"); g.addColorStop(0.7, "rgba(224,64,251,0.22)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    return (TEX.ring = new THREE.CanvasTexture(c));
  }

  // ---- lightning bolt: forked jagged strike, ground flash + shockwave. Hangs DOWN from the origin. ----
  function bolt(len, scale) {
    len = len || 10; scale = scale || 1;
    const L = len * scale, mini = scale < 0.5, g = new THREE.Group();
    const w = 0.17 * scale, amp = Math.max(0.35, 1.7 * scale);
    const ms = mini ? 5 : Math.max(7, Math.min(13, Math.round(len * 0.8)));
    const top = new THREE.Vector3(0, 0, 0), bot = new THREE.Vector3(0, -L, 0);
    const main = arc(top, bot, ms, w);
    g.add(main);
    const branches = [];
    if (!mini) {
      [[0.28, -1], [0.5, 1], [0.7, -1]].forEach(([f, sd], i) => {
        const br = arc(new THREE.Vector3(), new THREE.Vector3(), 5, w * 0.55);
        br.userData.f = f;
        br.userData.off = new THREE.Vector3(sd * (1.8 + i * 0.6) * scale, -L * (0.16 + i * 0.03), (i - 1) * 1.4 * scale);
        g.add(br); branches.push(br);
      });
    }
    let column = null, flash = null, ring = null, sky = null, scorch = null;
    const sparks = [];
    if (!mini) {
      column = mesh(new THREE.CylinderGeometry(0.5 * scale, 0.9 * scale, L, 10, 1, true), add("#fff3b0", 0.16), 0, -L / 2, 0);
      sky = halo("#fff3b0", 6 * scale, 0.6); 
      flash = halo("#ffffff", 9 * scale, 0.95); flash.position.y = -L + 0.3;
      ring = mesh(new THREE.RingGeometry(0.7, 1.0, 40).rotateX(-Math.PI / 2), add("#ffe566", 0.9), 0, -L + 0.1, 0);
      scorch = mesh(new THREE.CircleGeometry(2.0 * scale, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#0c0c14", transparent: true, opacity: 0.4, depthWrite: false }), 0, -L + 0.06, 0);
      g.add(column, sky, flash, ring, scorch);
      for (let i = 0; i < 12; i++) {
        const s = halo(i % 2 ? "#ffffff" : "#ffe566", 0.5 * scale, 0.95);
        s.userData.dir = new THREE.Vector3(Math.cos(i * 2.4), 0, Math.sin(i * 2.4)).multiplyScalar(0.6 + Math.random() * 0.8);
        s.userData.up = 1.5 + Math.random() * 2.5;
        g.add(s); sparks.push(s);
      }
    }
    function reroll() {
      main.userData.update(amp);
      branches.forEach((br) => {
        const pt = main.userData.points[Math.round(br.userData.f * ms)];
        br.userData.a.copy(pt); br.userData.b.copy(pt).add(br.userData.off);
        br.userData.update(amp * 0.7);
      });
    }
    reroll();
    let tmr = 0;
    g.userData.life = 0.5;
    g.userData.zap = (dt) => { if (Math.random() < dt * 14) main.userData.update(amp); };
    g.userData.update = (dt, k) => {
      tmr += dt;
      if (k < 0.8 && tmr > (mini ? 0.09 : 0.05)) { tmr = 0; reroll(); }
      const on = k > 0.8 || Math.random() > 0.15;
      main.visible = on;
      branches.forEach((b) => { b.visible = on && k < 0.7; });
      fade(g, k < 0.65 ? 1 : clamp01(1 - (k - 0.65) / 0.35));
      if (mini) return;
      ring.scale.setScalar(0.4 + 6 * eo(k)); ring.material.opacity = bo(ring.material) * (1 - k);
      flash.scale.setScalar((9 + 6 * eo(k)) * scale); flash.material.opacity = bo(flash.material) * Math.pow(1 - k, 2);
      column.material.opacity = bo(column.material) * clamp01(1 - k * 2.2);
      sky.material.opacity = bo(sky.material) * clamp01(1 - k * 1.6);
      sparks.forEach((s) => {
        const u = s.userData;
        s.position.set(u.dir.x * eo(k) * 4 * scale, -L + 0.3 + u.up * scale * (eo(k) - 1.6 * k * k), u.dir.z * eo(k) * 4 * scale);
        s.material.opacity = bo(s.material) * Math.pow(1 - k, 1.5);
      });
    };
    return g;
  }

  // ---- blackhole: event horizon, tilted lensed accretion discs, lensing ring, infalling matter ----
  function blackhole(size) {
    size = size || 1;
    const g = new THREE.Group();
    g.add(halo("#05000d", 12 * size, 0.55, true));
    g.add(halo("#7c4dff", 9 * size, 0.3));
    const lens = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lens.scale.set(6.6 * size, 6.6 * size, 1);
    g.add(lens);
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.3;
    const dm = () => new THREE.MeshBasicMaterial({ map: discTex(0.34), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const d1 = mesh(new THREE.RingGeometry(1.35 * size, 4.6 * size, 80).rotateX(-Math.PI / 2), dm());
    const d2 = mesh(new THREE.RingGeometry(1.5 * size, 3.5 * size, 80).rotateX(-Math.PI / 2), dm(), 0, 0.03 * size, 0);
    d2.material.opacity = 0.85;
    tilt.add(d1, d2);
    const photon = mesh(new THREE.TorusGeometry(1.3 * size, 0.06 * size, 10, 64).rotateX(Math.PI / 2), glow("#ffe082", 0.95));
    tilt.add(photon);
    const bits = [];
    for (let i = 0; i < 38; i++) {
      const s = halo("#ffab40", 0.5 * size, 0.9);
      s.userData = { r: (1.5 + Math.random() * 3.2) * size, a: Math.random() * TAU, sp: 0.5 + Math.random(), h: (Math.random() - 0.5) * 0.5 };
      tilt.add(s); bits.push(s);
    }
    g.add(tilt);
    g.add(mesh(new THREE.SphereGeometry(1.2 * size, 32, 24), glow("#000000")));
    const hot = new THREE.Color("#fff1c2"), cold = new THREE.Color("#7c4dff");
    let t = 0;
    g.userData.spin = [d1, d2, photon];
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = k < 0.12 ? eo(k / 0.12) * (1 + 0.15 * Math.sin((k / 0.12) * Math.PI)) : 1;
      const shrink = k > 0.85 ? 1 - eo((k - 0.85) / 0.15) : 1;
      g.scale.setScalar(Math.max(0.001, grow * shrink) * (1 + Math.sin(t * 8) * 0.03));
      d1.rotation.y += dt * 1.7; d2.rotation.y -= dt * 2.7;
      bits.forEach((b) => {
        const u = b.userData;
        u.r -= dt * u.sp * (0.5 + 2.2 / (u.r / size));
        if (u.r < 1.45 * size) { u.r = (4.2 + Math.random() * 0.6) * size; u.a = Math.random() * TAU; }
        u.a += dt * (4 / (u.r / size + 0.5));
        b.position.set(Math.cos(u.a) * u.r, u.h * (u.r / size - 1.4), Math.sin(u.a) * u.r);
        b.material.color.copy(hot).lerp(cold, clamp01((u.r / size - 1.4) / 3.2));
        b.scale.setScalar(size * (0.3 + 0.35 * clamp01((u.r / size - 1.4) / 2)));
      });
    };
    return g;
  }

  // ---- frost: faceted crystal cluster + expanding frost ring + sparkle ----
  function ice(size) {
    size = size || 1;
    const g = new THREE.Group(), shards = [];
    const im = () => mat("#bfeaff", { sh: 220, spec: 0xffffff, op: 0.9, em: 0x2a7fb5, flat: true });
    const sh = (r, h, seg, x, y, z, rx, rz) => {
      const c = mesh(new THREE.ConeGeometry(r * size, h * size, seg), im(), x * size, y * size, z * size);
      c.rotation.x = rx || 0; c.rotation.z = rz || 0; g.add(c); shards.push(c); return c;
    };
    sh(0.45, 1.7, 6, 0, 0.85, 0);
    sh(0.45, 1.7, 6, 0, -0.85, 0).rotation.x = Math.PI;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const c = sh(0.2, 1.5, 5, Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      c.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
      const u = sh(0.13, 1.0, 5, Math.cos(a + 0.5) * 0.35, 0.55, Math.sin(a + 0.5) * 0.35);
      u.rotation.set(Math.sin(a + 0.5) * 0.45, 0, -Math.cos(a + 0.5) * 0.45);
    }
    const core = mesh(new THREE.OctahedronGeometry(0.5 * size, 0), add("#e1f5fe", 0.75));
    const h = halo("#80d8ff", 4.4 * size, 0.55);
    const wave = mesh(new THREE.RingGeometry(0.9, 1.0, 48).rotateX(-Math.PI / 2), add("#b3e5fc", 0.7));
    g.add(core, h, wave);
    const sp = [];
    for (let i = 0; i < 14; i++) { const s = halo("#ffffff", 0.4 * size, 0.9); s.userData = { a: Math.random() * TAU, r: (0.9 + Math.random() * 1.5) * size, y: (Math.random() - 0.5) * 2.4 * size, p: Math.random() * 6 }; g.add(s); sp.push(s); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = k < 0.2 ? eo(k / 0.2) * (1 + 0.18 * Math.sin((k / 0.2) * Math.PI)) : 1;
      g.scale.setScalar(Math.max(0.001, grow * (1 + (k > 0.8 ? (k - 0.8) * 1.2 : 0))));
      g.rotation.y += dt * 1.1;
      shards.forEach((s, i) => { s.material.emissiveIntensity = 0.8 + Math.sin(t * 4 + i) * 0.45; });
      core.rotation.y = t * 2; core.rotation.x = t * 1.3;
      fade(g, k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3));
      wave.scale.setScalar(1 + 5 * size * eo(clamp01(k * 1.4))); wave.material.opacity = bo(wave.material) * clamp01(1 - k * 1.4);
      h.scale.setScalar((4.2 + Math.sin(t * 5) * 0.4) * size);
      sp.forEach((s) => {
        const u = s.userData;
        s.position.set(Math.cos(u.a + t * 0.6) * u.r, u.y + Math.sin(t * 2 + u.p) * 0.2, Math.sin(u.a + t * 0.6) * u.r);
        s.material.opacity = bo(s.material) * (0.5 + 0.5 * Math.sin(t * 9 + u.p)) * (k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3));
      });
    };
    return g;
  }

  // ---- meteor: molten rock with a layered fire tail (tail streams toward +y: it falls straight down) ----
  function meteor(size) {
    size = size || 1;
    const g = new THREE.Group();
    const rock = mesh(lumpy(new THREE.IcosahedronGeometry(0.75 * size, 1), 0.18, 5), mat("#3b2a24", { sh: 6, flat: true, spec: 0x221100 }));
    g.add(rock);
    const lava = glow("#ff8a1f"), cracks = [];
    for (let i = 0; i < 9; i++) {
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const c = mesh(new THREE.BoxGeometry(0.55 * size, 0.06 * size, 0.06 * size), lava, d.x * 0.7 * size, d.y * 0.7 * size, d.z * 0.7 * size);
      c.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); rock.add(c); cracks.push(c);
    }
    g.add(mesh(new THREE.SphereGeometry(0.9 * size, 16, 12), add("#ff6d00", 0.35)));
    const tail = new THREE.Group();
    [[0.9, 4.6, "#ff3d00", 0.3], [0.62, 3.5, "#ff8a1f", 0.45], [0.32, 2.3, "#ffe082", 0.75]].forEach(([r, h, c, o]) => {
      tail.add(mesh(new THREE.ConeGeometry(r * size, h * size, 12, 1, true), add(c, o), 0, (h / 2 + 0.3) * size, 0));
    });
    g.add(tail);
    g.add(halo("#ff6d00", 5.5 * size, 0.8));
    const embers = [];
    for (let i = 0; i < 16; i++) { const s = halo("#ffcc80", 0.4 * size, 0.9); s.userData = { y: Math.random(), a: Math.random() * TAU, r: Math.random() * 0.6, sp: 0.6 + Math.random() }; g.add(s); embers.push(s); }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const a = k < 0.8 ? 1 : clamp01(1 - (k - 0.8) / 0.2);
      fade(g, a); // first, so each layer's base opacity is captured before we animate it
      rock.rotation.x += dt * 2.4; rock.rotation.z += dt * 1.6;
      tail.scale.set(1 + Math.sin(t * 25) * 0.07, 1 + Math.sin(t * 31) * 0.1, 1 + Math.sin(t * 27) * 0.07);
      cracks.forEach((c, i) => c.material.color.setRGB(1, 0.45 + 0.3 * Math.sin(t * 8 + i), 0.05));
      embers.forEach((s) => {
        const u = s.userData; u.y += dt * u.sp; if (u.y > 1) { u.y = 0; u.a = Math.random() * TAU; }
        s.position.set(Math.cos(u.a) * u.r * (1 - u.y * 0.5) * size, (0.4 + u.y * 4.2) * size, Math.sin(u.a) * u.r * (1 - u.y * 0.5) * size);
        s.material.opacity = bo(s.material) * (1 - u.y) * a;
      });
    };
    return g;
  }

  // ---- prism: faceted glass shard with a spinning rainbow starburst ----
  function prism(size) {
    size = size || 1;
    const g = new THREE.Group();
    const gem = mesh(new THREE.OctahedronGeometry(0.6 * size, 0), mat("#ffffff", { sh: 240, spec: 0xffffff, op: 0.75, em: 0x332244, flat: true }));
    gem.scale.set(0.8, 1.35, 0.8);
    g.add(gem);
    const burst = new THREE.Group(), beams = [];
    for (let i = 0; i < 10; i++) {
      const b = mesh(new THREE.BoxGeometry(5 * size, 0.09 * size, 0.09 * size), add("#ffffff", 0.8));
      b.rotation.z = (i / 10) * Math.PI; b.rotation.y = (i % 3) * 0.9;
      burst.add(b); beams.push(b);
    }
    g.add(burst);
    const orbit = [];
    for (let i = 0; i < 5; i++) { const c = mesh(new THREE.ConeGeometry(0.22 * size, 0.7 * size, 3), glow("#ffffff", 0.92)); g.add(c); orbit.push(c); }
    const h = halo("#ffffff", 5 * size, 0.55);
    g.add(h);
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const grow = k < 0.18 ? eo(k / 0.18) : 1;
      g.scale.setScalar(Math.max(0.001, grow));
      burst.rotation.y += dt * 1.6; burst.rotation.x += dt * 0.7;
      beams.forEach((b, i) => { b.material.color.setHSL((t * 0.3 + i / beams.length) % 1, 1, 0.62); b.scale.x = 0.7 + 0.3 * Math.sin(t * 7 + i); });
      orbit.forEach((c, i) => { const a = t * 2.4 + (i / 5) * TAU; c.position.set(Math.cos(a) * 1.4 * size, Math.sin(t * 3 + i) * 0.4 * size, Math.sin(a) * 1.4 * size); c.rotation.set(a, a * 1.3, 0); c.material.color.setHSL((t * 0.3 + i / 5) % 1, 1, 0.65); });
      h.material.color.setHSL((t * 0.3) % 1, 1, 0.6);
      fade(g, k < 0.75 ? 1 : clamp01(1 - (k - 0.75) / 0.25));
    };
    return g;
  }

  // ---- shadow: writhing tendrils reaching down out of a violet portal (hangs DOWN from the origin) ----
  function shadow(len) {
    len = len || 3;
    const g = new THREE.Group(), chains = [];
    const portal = mesh(new THREE.RingGeometry(0.55, 0.85, 36).rotateX(-Math.PI / 2), add("#b388ff", 0.8));
    g.add(portal, halo("#7c4dff", 3.2, 0.6));
    const sm = [];
    for (let i = 0; i < 3; i++) { const s = halo("#05030a", len * 0.9, 0.5, true); s.position.y = -len * (0.25 + i * 0.3); g.add(s); sm.push(s); }
    const N = 11;
    for (let k = 0; k < 5; k++) {
      const c = [];
      for (let i = 0; i < N; i++) {
        const r = 0.34 * (1 - i / (N + 1)) + 0.05;
        const s = mesh(new THREE.SphereGeometry(r, 10, 8), glow(i % 3 === 0 ? "#1b0a2e" : "#07040d", 0.95));
        g.add(s); c.push(s);
      }
      const eye = halo("#e1bee7", 0.45, 0.95); g.add(eye); c.eye = eye;
      chains.push(c);
    }
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      const ext = eo(clamp01(k / 0.35));
      chains.forEach((c, kk) => {
        const th = (kk / chains.length) * TAU;
        c.forEach((s, i) => {
          const f = (i / (N - 1)) * ext, ph = t * 3.2 + kk * 1.7 + i * 0.5;
          s.position.set(Math.cos(th) * (0.25 + f * 0.9) + Math.sin(ph) * 0.18 * f * 3, -f * len, Math.sin(th) * (0.25 + f * 0.9) + Math.cos(ph) * 0.18 * f * 3);
        });
        c.eye.position.copy(c[N - 1].position);
      });
      portal.rotation.y = t * 2;
      fade(g, k < 0.7 ? 1 : clamp01(1 - (k - 0.7) / 0.3));
    };
    return g;
  }

  // ---- nova: blazing star + expanding shock bubble and ring ----
  function nova(size) {
    size = size || 1;
    const g = new THREE.Group();
    const st = star(0.9 * size, "#ffca28", "#ff9800"), st2 = star(0.55 * size, "#fff59d", "#ffe082");
    st2.rotation.z = 0.3;
    const shell = mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: "#ffd54f", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
    const ring = mesh(new THREE.RingGeometry(0.93, 1.0, 64).rotateX(-Math.PI / 2), add("#fff3b0", 0.9));
    const ring2 = ring.clone(); ring2.material = add("#ffca28", 0.7); ring2.rotation.x = Math.PI / 2;
    const flash = halo("#ffffff", 8 * size, 1);
    g.add(shell, ring, ring2, st, st2, flash);
    let t = 0;
    g.userData.update = (dt, k) => {
      t += dt;
      st.userData.rays.rotation.z = t * 2; st2.userData.rays.rotation.z = -t * 3;
      st.scale.setScalar((1 + Math.sin(t * 9) * 0.08) * (k < 0.1 ? eo(k / 0.1) : 1));
      const e = eo(clamp01(k * 1.1)), r = size * (0.6 + 3.2 * e);
      shell.scale.setScalar(r); ring.scale.setScalar(r * 1.05); ring2.scale.setScalar(r * 1.05);
      fade(g, k < 0.6 ? 1 : clamp01(1 - (k - 0.6) / 0.4));
      shell.material.opacity = bo(shell.material) * clamp01(1 - k);
      flash.material.opacity = bo(flash.material) * Math.pow(1 - k, 3);
      flash.scale.setScalar(size * (8 + 6 * k));
    };
    return g;
  }

  function tick(g, t, dt) {
    if (g && g.userData && g.userData.tick) g.userData.tick(t, dt || 0.016);
  }

  G.SecretModels = { SECRET, MYTHIC, gun, car, tick, tornado, geyser, tsunami, glitch, quake, bloom, codeblock, popcorn, bolt, blackhole, ice, meteor, prism, shadow, nova };
})(typeof window !== "undefined" ? window : globalThis);
