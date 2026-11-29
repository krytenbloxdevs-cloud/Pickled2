/* Skin trails — soft glowing wisps shed into the world behind a moving character.
 *
 * Puffs live in WORLD space, so when the character moves they are left behind
 * and fade out, which is what makes it read as a real trail (not a streamer
 * glued to the model). Lightning sheds crackling spark bolts instead.
 *
 *   const a = SkinTrail.create(kind, { size, color, ref });  // anchor Object3D
 *   a.position.set(...); character.add(a);                   // put it at the back
 *   SkinTrail.update(a, dt);                                 // call every frame
 *
 * Needs THREE (r128). Safe to include in any page; it does nothing until used.
 */
(function (G) {
  "use strict";

  const RAINBOW = ["#ff0000", "#ff7a00", "#ffee00", "#00e676", "#00bcd4", "#2979ff", "#7c4dff", "#e040fb"];
  const PAL = {
    galaxy: ["#4a148c", "#7c4dff", "#b388ff"], solar: ["#ff6d00", "#ffab00", "#fff176"],
    aurora: ["#00e5a8", "#00bcd4", "#80d8ff"], plasma: ["#d500f9", "#e040fb", "#7c4dff"],
    comet: ["#b3e5fc", "#81d4fa", "#ffffff"], nebula: ["#e040fb", "#ce93d8", "#9c27b0"],
    chronos: ["#ffd54f", "#ffca28", "#fff3b0"], blackhole: ["#160a28", "#512da8", "#7e57c2"],
    frost: ["#80d8ff", "#b3e5fc", "#ffffff"], meteor: ["#bf360c", "#ff6d00", "#ffab40"],
    shadow: ["#212121", "#424242", "#757575"], nova: ["#fff59d", "#ffca28", "#ffffff"],
    lightning: ["#ffe566", "#fff59d", "#ffffff"], voidstorm: ["#160a28", "#512da8", "#b388ff"],
    chime: ["#1e5eff", "#e53935", "#ffffff"], cyan: ["#0e8f78", "#1abc9c", "#bffff4"],
    glitch: ["#ff2bd6", "#00e5ff", "#ffffff"], quake: ["#6d4c41", "#a1887f", "#ffb74d"], bloom: ["#ec407a", "#ff80ab", "#fff0f5"], firstcode: ["#052a14", "#00ff6a", "#eafff2"], cobclan: ["#6fae3a", "#f6c944", "#fff6d6"],
  };

  // Per-skin personality. life = seconds, size = relative, rise = units/sec (x size),
  // grow = billowing smoke (true) vs. shrinking flame/spark (false),
  // spark = a twinkling star every N puffs, dark = normal blending (additive would vanish).
  const KIND = {
    default:   { life: 1.1, size: 1.0, rise: 0.25, grow: true, spark: 3 },
    rainbow:   { life: 1.2, size: 1.15, rise: 0.12, grow: true, spark: 3, rainbow: true },
    prism:     { life: 1.2, size: 1.15, rise: 0.12, grow: true, spark: 3, rainbow: true },
    solar:     { life: 0.85, size: 1.0, rise: 1.3, grow: false, spark: 0 },
    meteor:    { life: 0.85, size: 1.05, rise: 1.0, grow: false, spark: 4 },
    nova:      { life: 0.9, size: 1.0, rise: 0.8, grow: false, spark: 2 },
    chronos:   { life: 1.1, size: 1.0, rise: 0.4, grow: true, spark: 2 },
    aurora:    { life: 1.5, size: 1.25, rise: 0.5, grow: true, spark: 4 },
    galaxy:    { life: 1.5, size: 1.1, rise: 0.15, grow: true, spark: 2 },
    nebula:    { life: 1.5, size: 1.15, rise: 0.15, grow: true, spark: 2 },
    comet:     { life: 1.3, size: 0.9, rise: -0.4, grow: false, spark: 2 },
    frost:     { life: 1.3, size: 0.9, rise: -0.4, grow: false, spark: 2 },
    shadow:    { life: 1.3, size: 1.2, rise: 0.3, grow: true, spark: 0, dark: true },
    blackhole: { life: 1.4, size: 1.2, rise: 0.2, grow: true, spark: 5, dark: true },
    voidstorm: { life: 1.4, size: 1.2, rise: 0.2, grow: true, spark: 5, dark: true },
    lightning: { bolt: true },
    chime:     { life: 1.0, size: 1.1, rise: 0.2, grow: true, spark: 3, alt: ["#e53935", "#1e5eff"] },
    glitch:    { life: 0.6, size: 0.9, rise: 0, grow: false, spark: 2, alt: ["#00e5ff", "#ff2bd6"] },
    quake:     { life: 1.2, size: 1.2, rise: 0.35, grow: true, spark: 2, dark: true },
    bloom:     { life: 1.5, size: 0.9, rise: -0.25, grow: false, spark: 2 },
    firstcode: { life: 0.9, size: 0.8, rise: -0.5, grow: false, spark: 2 },
    cobclan:   { life: 1.0, size: 1.0, rise: 0.55, grow: true, spark: 3, alt: ["#ffd23f", "#fff6d6"] },
    cyan:      { life: 1.3, size: 1.0, rise: 0.55, grow: true, spark: 2 },
  };

  const TEX = {};
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return [c, c.getContext("2d")];
  }
  function tex(name) {
    if (TEX[name]) return TEX[name];
    let t;
    if (name === "glow") {
      const [c, x] = canvas(64, 64);
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,0.55)");
      g.addColorStop(0.6, "rgba(255,255,255,0.12)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      t = new THREE.CanvasTexture(c);
    } else if (name === "star") {
      const [c, x] = canvas(64, 64);
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 14);
      g.addColorStop(0, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      x.translate(32, 32);
      x.fillStyle = "#fff";
      x.beginPath();
      x.moveTo(0, -30); x.lineTo(3, -3); x.lineTo(30, 0); x.lineTo(3, 3);
      x.lineTo(0, 30); x.lineTo(-3, 3); x.lineTo(-30, 0); x.lineTo(-3, -3);
      x.closePath(); x.fill();
      t = new THREE.CanvasTexture(c);
    } else {
      // "bolt0".."bolt3": a jagged zigzag with a hot white core and a yellow halo
      const [c, x] = canvas(64, 64);
      const pts = [[32, 3]];
      for (let i = 1; i < 7; i++) pts.push([32 + (Math.random() - 0.5) * 26, 3 + i * (58 / 6)]);
      x.lineJoin = "round"; x.lineCap = "round";
      const path = () => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); };
      x.strokeStyle = "rgba(255,225,90,0.5)"; x.lineWidth = 9; path(); x.stroke();
      x.shadowColor = "#ffe566"; x.shadowBlur = 8;
      x.strokeStyle = "#ffffff"; x.lineWidth = 3; path(); x.stroke();
      t = new THREE.CanvasTexture(c);
    }
    TEX[name] = t;
    return t;
  }

  const EMS = new Set();
  let raf = 0, lastT = 0;
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Vector3();

  function sceneOf(o) {
    while (o.parent) o = o.parent;
    return o.isScene ? o : null;
  }

  function create(kind, opts) {
    opts = opts || {};
    const a = new THREE.Object3D();
    a.name = "skinTrail";
    a.userData.skinTrail = { kind: kind || "default", size: opts.size || 1.5, color: opts.color, ref: opts.ref || 18 };
    return a;
  }

  function colors(cfg, spec) {
    if (spec.rainbow) return RAINBOW;
    if (PAL[cfg.kind]) return PAL[cfg.kind];
    if (typeof cfg.color === "string" && cfg.color[0] === "#" && cfg.color.length === 7) return [cfg.color, "#ffffff"];
    return ["#7c4dff", "#b388ff", "#ffffff"];
  }

  function makeEmitter(a, cfg, scene, spec) {
    const em = {
      scene, owner: a, group: new THREE.Group(), all: [], i: 0, acc: 0, n: 0, hue: Math.random(),
      last: new THREE.Vector3(), has: false, lastCall: performance.now(), dead: false,
      add: !spec.dark, cols: colors(cfg, spec),
    };
    em.group.name = "skinTrailFx";
    scene.add(em.group);
    EMS.add(em);
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
    return em;
  }

  function kill(em) {
    em.dead = true;
    EMS.delete(em);
    if (em.group.parent) em.group.parent.remove(em.group);
    em.all.forEach((s) => s.material.dispose());
    if (em.owner && em.owner.userData.fx === em) em.owner.userData.fx = null;
  }

  function slot(em) {
    const MAX = 90;
    const idx = em.i++ % MAX;
    let s = em.all[idx];
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex("glow"), transparent: true, depthWrite: false, opacity: 0,
        blending: em.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      }));
      s.visible = false;
      s.userData = { c0: new THREE.Color(), c1: new THREE.Color() };
      em.group.add(s);
      em.all[idx] = s;
    }
    return s;
  }

  // o: { tex, size, life, jit, rise, grow, c0, c1, rot, peak, tw, flick, vel }
  function puff(em, p, o) {
    const s = slot(em), u = s.userData;
    u.age = 0; u.life = o.life; u.size = o.size; u.grow = o.grow; u.rise = o.rise;
    u.peak = o.peak == null ? 0.85 : o.peak;
    u.tw = o.tw; u.flick = !!o.flick;
    const vel = o.vel || 0.35;
    u.vx = (Math.random() - 0.5) * o.size * vel;
    u.vy = (Math.random() - 0.5) * o.size * vel * 0.6;
    u.vz = (Math.random() - 0.5) * o.size * vel;
    s.position.set(
      p.x + (Math.random() - 0.5) * o.jit * o.size,
      p.y + (Math.random() - 0.5) * o.jit * o.size,
      p.z + (Math.random() - 0.5) * o.jit * o.size,
    );
    s.material.map = tex(o.tex);
    s.material.rotation = o.rot || 0;
    u.c0.set(o.c0); u.c1.set(o.c1);
    s.material.color.copy(u.c0);
    s.material.opacity = 0;
    s.scale.set(o.size, o.size, 1);
    s.visible = true;
  }

  function spawn(em, p, spec, cfg, ws) {
    const size = cfg.size * ws * spec.size;
    em.n++;
    if (spec.bolt) {
      // crackling spark: a zigzag bolt that flickers out fast + a small hot glow
      puff(em, p, {
        tex: "bolt" + (em.n % 4), size: cfg.size * ws * (1.5 + Math.random() * 1.1), life: 0.2 + Math.random() * 0.14,
        jit: 0.45, rise: 0, grow: false, c0: "#fff7b0", c1: "#ffe566", rot: Math.random() * 6.283, flick: true, peak: 1, vel: 0.2,
      });
      if (em.n % 2 === 0) {
        puff(em, p, { tex: "glow", size: cfg.size * ws * (0.7 + Math.random() * 0.5), life: 0.38, jit: 0.3, rise: 0, grow: false, c0: "#ffffff", c1: "#ffc400", peak: 0.9 });
      }
      return;
    }
    const cols = em.cols;
    let c0, c1;
    if (spec.rainbow) {
      em.hue = (em.hue + 0.055) % 1;
      c0 = new THREE.Color().setHSL(em.hue, 1, 0.65);
      c1 = new THREE.Color().setHSL(em.hue, 1, 0.5);
    } else if (spec.alt) {
      c0 = c1 = spec.alt[em.n % 2]; // alternating two-colour wisps
    } else {
      c0 = cols[cols.length - 1]; // starts bright…
      c1 = cols[0];               // …and cools to the deep colour as it fades
    }
    puff(em, p, {
      tex: "glow", size: size * (0.8 + Math.random() * 0.5), life: spec.life * (0.8 + Math.random() * 0.4),
      jit: 0.35, rise: spec.rise * size, grow: spec.grow, c0, c1, peak: spec.dark ? 0.7 : 0.8,
    });
    if (spec.spark && em.n % spec.spark === 0) {
      puff(em, p, {
        tex: "star", size: size * (0.45 + Math.random() * 0.25), life: 0.8, jit: 1.2,
        rise: (Math.random() - 0.3) * size * 0.4, grow: false, c0: "#ffffff", c1: cols[1] || cols[0],
        tw: Math.random() * 6.283, vel: 0.7, peak: 1,
      });
    }
  }

  function update(a, dt) {
    const cfg = a && a.userData.skinTrail;
    if (!cfg || !(dt > 0) || typeof THREE === "undefined") return;
    const scene = sceneOf(a);
    if (!scene) return;
    const spec = KIND[cfg.kind] || KIND.default;
    let em = a.userData.fx;
    if (!em || em.dead || em.scene !== scene) {
      if (em && !em.dead) kill(em);
      em = a.userData.fx = makeEmitter(a, cfg, scene, spec);
    }
    dt = Math.min(dt, 0.1);
    a.getWorldPosition(_p);
    a.getWorldScale(_s);
    const ws = Math.max(1e-4, _s.x);
    em.lastCall = performance.now();
    if (!em.has) { em.last.copy(_p); em.has = true; }
    const spd = _p.distanceTo(em.last) / dt / ws;
    if (spd > 400) { em.last.copy(_p); return; } // teleport / respawn: don't smear a line across the map
    const mv = Math.min(1, spd / cfg.ref);
    em.acc += dt * (3 + 34 * mv);
    const n = Math.min(6, Math.floor(em.acc));
    em.acc -= Math.floor(em.acc);
    for (let j = 1; j <= n; j++) {
      _q.lerpVectors(em.last, _p, j / n); // spread evenly along the path travelled this frame
      spawn(em, _q, spec, cfg, ws);
    }
    em.last.copy(_p);
  }

  // One shared clock ages every puff, so puffs keep fading even if their owner is removed.
  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
    lastT = now;
    EMS.forEach((em) => {
      let live = 0;
      for (const s of em.all) {
        if (!s.visible) continue;
        const u = s.userData;
        u.age += dt;
        const k = u.age / u.life;
        if (k >= 1) { s.visible = false; continue; }
        live++;
        s.position.x += u.vx * dt;
        s.position.y += (u.vy + u.rise) * dt;
        s.position.z += u.vz * dt;
        const sc = u.size * (u.grow ? 0.55 + 0.9 * k : 1.15 - 0.8 * k);
        s.scale.set(sc, sc, 1);
        let o = Math.min(1, k * 9) * Math.pow(1 - k, 1.2) * u.peak;
        if (u.tw !== undefined) o *= 0.6 + 0.4 * Math.sin(u.age * 28 + u.tw);
        if (u.flick && Math.random() < 0.35) o *= 0.2;
        s.material.opacity = o;
        s.material.color.copy(u.c0).lerp(u.c1, k);
      }
      if (!live && now - em.lastCall > 1500) kill(em);
    });
    raf = EMS.size ? requestAnimationFrame(tick) : 0;
  }

  G.SkinTrail = { create, update, KIND, PAL, RAINBOW };
})(typeof window !== "undefined" ? window : globalThis);
