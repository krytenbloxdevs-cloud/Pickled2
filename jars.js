// Pickle jar models (from Blender) + open animation.
(function () {
  const JAR_URLS = {
    gold: "Resources/jars/jar-gold.glb",
    diamond: "Resources/jars/jar-diamond.glb",
    rainbow: "Resources/jars/jar-rainbow.glb",
  };

  // Display colours for each jar tier
  const JAR_COLORS = {
    gold: 0xe9b72c,
    diamond: 0x7fdbff,
    rainbow: 0xffffff,
  };
  const JAR_METAL = {
    gold: 0.85,
    diamond: 0.55,
    rainbow: 0.4,
  };
  const JAR_ROUGH = {
    gold: 0.25,
    diamond: 0.15,
    rainbow: 0.3,
  };

  function makeRainbowMap() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const x = c.getContext("2d");
    const stops = ["#ff0000", "#ff7a00", "#ffee00", "#00e676", "#00bcd4", "#2979ff", "#7c4dff", "#e040fb"];
    const g = x.createLinearGradient(0, 0, c.width, 0);
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  let rainbowMap = null;

  function tintJar(root, tier) {
    const hex = JAR_COLORS[tier] || 0xe9b72c;
    const metal = JAR_METAL[tier] != null ? JAR_METAL[tier] : 0.5;
    const rough = JAR_ROUGH[tier] != null ? JAR_ROUGH[tier] : 0.3;
    if (tier === "rainbow" && !rainbowMap) rainbowMap = makeRainbowMap();
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m, idx) => {
        let mat;
        if (tier === "rainbow") {
          // Full spectrum texture instead of solid pink
          mat = new THREE.MeshStandardMaterial({
            map: rainbowMap,
            metalness: 0.35,
            roughness: 0.25,
            emissiveMap: rainbowMap,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.25,
          });
        } else {
          mat = m.clone();
          if (mat.color) mat.color.setHex(hex);
          if ("metalness" in mat) mat.metalness = metal;
          if ("roughness" in mat) mat.roughness = rough;
          if ("emissive" in mat) {
            mat.emissive.setHex(hex);
            mat.emissiveIntensity = tier === "diamond" ? 0.2 : 0.08;
          }
        }
        if (Array.isArray(o.material)) o.material[idx] = mat;
        else o.material = mat;
      });
    });
  }

  const cache = {};
  let loader = null;

  function getLoader() {
    if (!loader) loader = new THREE.GLTFLoader();
    return loader;
  }

  function makeProceduralJar(tier) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.15, 2.4, 28),
      new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.4, roughness: 0.35 }),
    );
    body.position.y = 1.2;
    body.name = "Cylinder";
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.12, 0.28, 28),
      new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.5, roughness: 0.3 }),
    );
    lid.position.y = 2.55;
    lid.name = "Cylinder.001";
    g.add(body, lid);
    seatLid(g);
    tintJar(g, tier);
    return g;
  }

  // The Blender models ship with the lid nudged up off the jar, so it hovers above the rim.
  // Drop it back down until it sits on the jar (with a hair of overlap so no light leaks through).
  function seatLid(root) {
    try {
      root.updateMatrixWorld(true);
      const lid = findLid(root);
      if (!lid) return;
      const lidBox = new THREE.Box3().setFromObject(lid);
      const bodyBox = new THREE.Box3();
      root.traverse((o) => { if (o.isMesh && o !== lid) bodyBox.expandByObject(o); });
      if (bodyBox.isEmpty() || lidBox.isEmpty()) return;
      const gap = lidBox.min.y - bodyBox.max.y;
      if (gap > 0.002) lid.position.y -= gap + 0.01;
    } catch (e) {
      console.warn("seatLid", e);
    }
  }

  function normalizeJar(scene) {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 3.2 / maxDim;
    scene.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3());
    scene.position.sub(center.multiplyScalar(scale));
    scene.position.y += (size.y * scale) / 2;
    return scene;
  }

  function loadJar(tier) {
    return new Promise((resolve) => {
      if (cache[tier]) return resolve(cache[tier].clone());
      const url = JAR_URLS[tier];
      const finish = (scene) => {
        tintJar(scene, tier);
        cache[tier] = scene;
        resolve(scene.clone());
      };
      if (!url || typeof THREE.GLTFLoader === "undefined") {
        finish(makeProceduralJar(tier));
        return;
      }
      try {
        getLoader().load(
          url,
          (gltf) => {
            seatLid(gltf.scene);
            finish(normalizeJar(gltf.scene));
          },
          undefined,
          (err) => {
            console.warn("GLB load failed, using procedural jar", err);
            finish(makeProceduralJar(tier));
          },
        );
      } catch (e) {
        console.warn(e);
        finish(makeProceduralJar(tier));
      }
    });
  }

  function findLid(root) {
    let lid = null;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const n = (o.name || "").toLowerCase();
      if (n.includes("001") || n.includes("lid") || n.includes("cap") || n.includes("top")) lid = o;
    });
    // Fallback: highest mesh
    if (!lid) {
      let maxY = -Infinity;
      root.traverse((o) => {
        if (!o.isMesh) return;
        const b = new THREE.Box3().setFromObject(o);
        if (b.max.y > maxY) {
          maxY = b.max.y;
          lid = o;
        }
      });
    }
    return lid;
  }

  // Catalog thumbnail for jars
  const jarSnapCache = {};
  const jarSnapPending = {};

  window.snapJar = function (tier, large) {
    const key = tier + (large ? "L" : "");
    if (jarSnapCache[key]) return jarSnapCache[key];
    if (jarSnapPending[key]) return jarSnapCache[key] || "";
    jarSnapPending[key] = true;
    jarSnapCache[key] = "";
    loadJar(tier)
      .then((scene) => {
        try {
          if (!window._jarSnapR) {
            window._jarSnapR = new THREE.WebGLRenderer({
              antialias: true,
              alpha: true,
              preserveDrawingBuffer: true,
            });
            window._jarSnapS = new THREE.Scene();
            window._jarSnapS.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1));
            const d = new THREE.DirectionalLight(0xffffff, 1);
            d.position.set(4, 10, 8);
            window._jarSnapS.add(d);
            const f = new THREE.DirectionalLight(0xffffff, 0.35);
            f.position.set(-3, 2, -4);
            window._jarSnapS.add(f);
          }
          const W = large ? 440 : 200;
          const H = W;
          window._jarSnapR.setSize(W, H, false);
          const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
          cam.position.set(2.4, 2.6, 5.8);
          cam.lookAt(0, 1.5, 0);
          const root = scene.clone();
          root.rotation.y = 0.45;
          window._jarSnapS.add(root);
          window._jarSnapR.render(window._jarSnapS, cam);
          const url = window._jarSnapR.domElement.toDataURL("image/png");
          window._jarSnapS.remove(root);
          jarSnapCache[key] = url;
          delete jarSnapPending[key];
          // Refresh catalog grid + open item page if showing this jar
          try {
            if (typeof renderCatalog === "function") renderCatalog();
            if (
              typeof curItem !== "undefined" &&
              curItem &&
              curItem.cat === "jars" &&
              (curItem.tier || "gold") === tier &&
              typeof paintItem === "function"
            ) {
              paintItem();
            }
          } catch (e) {}
        } catch (e) {
          console.error("jar snap", e);
          delete jarSnapPending[key];
        }
      })
      .catch((e) => {
        console.error("load jar", e);
        delete jarSnapPending[key];
      });
    return jarSnapCache[key];
  };

  // Live rotating 3D jar preview for the catalog item page
  let jarPrev = null;

  window.showJarPreview = function (el, tier) {
    if (!el) return;
    // Tear down previous
    if (jarPrev) {
      jarPrev.on = false;
      try {
        if (jarPrev.renderer) jarPrev.renderer.dispose();
      } catch (e) {}
      jarPrev = null;
    }
    el.innerHTML = "";
    el.classList.remove("hidden");

    const W = el.clientWidth || 420;
    const H = el.clientHeight || 440;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1));
    const d = new THREE.DirectionalLight(0xffffff, 1);
    d.position.set(3, 8, 6);
    scene.add(d);

    const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
    cam.position.set(0, 2.2, 6.2);
    cam.lookAt(0, 1.5, 0);

    const state = {
      on: true,
      renderer,
      root: null,
      ry: 0.4,
      drag: false,
      x: 0,
    };
    jarPrev = state;

    loadJar(tier)
      .then((obj) => {
        if (!state.on) return;
        state.root = obj;
        state.root.rotation.y = state.ry;
        scene.add(state.root);
      })
      .catch((err) => {
        console.error("jar preview load", err);
        el.innerHTML =
          '<p class="muted" style="padding:24px;text-align:center">Could not load jar model.</p>';
      });

    const cv = renderer.domElement;
    cv.style.cursor = "grab";
    cv.onpointerdown = (e) => {
      state.drag = true;
      state.x = e.clientX;
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = "grabbing";
    };
    cv.onpointermove = (e) => {
      if (!state.drag) return;
      state.ry += (e.clientX - state.x) * 0.01;
      state.x = e.clientX;
    };
    cv.onpointerup = cv.onpointercancel = () => {
      state.drag = false;
      cv.style.cursor = "grab";
    };

    (function loop() {
      if (!state.on) return;
      if (
        el.classList.contains("hidden") ||
        (typeof $ === "function" &&
          $("v-item") &&
          $("v-item").classList.contains("hidden"))
      ) {
        // keep looping lightly; paintItem will recreate when needed
      }
      if (state.root) {
        if (!state.drag) state.ry += 0.012;
        state.root.rotation.y = state.ry;
      }
      renderer.render(scene, cam);
      requestAnimationFrame(loop);
    })();
  };

  window.hideJarPreview = function () {
    if (!jarPrev) return;
    jarPrev.on = false;
    try {
      if (jarPrev.renderer) jarPrev.renderer.dispose();
    } catch (e) {}
    jarPrev = null;
  };

  // Full-screen open animation
  // Full-screen open animation: jar → lid pops → pickle jumps out with won skin colour
  window.playJarOpenAnimation = function (opts) {
    return new Promise((resolve) => {
      const tier = opts.tier || "gold";
      const skinColor = opts.color || "#6a9a3a";
      const skinName = opts.name || "Skin";
      const rarity = opts.rarity || "common";
      const skinId = (opts.skinId || "").toLowerCase();
      const isGalaxy = skinId === "galaxy" || skinId === "voidstorm" || skinId === "blackhole" || skinColor === "#4a148c" || skinColor === "#0d1b2a" || skinColor === "#0a0a12";
      const isRainbowMythic = ["rainbow","solar","aurora","plasma","comet","nebula","chronos","lightning","blackhole","frost","meteor","prism","shadow","nova","cyan","chime","glitch","quake","bloom","firstcode","cobclan"].includes(skinId) || skinColor === "rainbow" || skinColor === "#ff6d00" || skinColor === "#00e5a8" || skinColor === "#d500f9" || skinColor === "#b3e5fc" || skinColor === "#e040fb" || skinColor === "#ffd54f";
      const isMythic = rarity === "mythic" || isGalaxy || isRainbowMythic;
      const rarityColor =
        (typeof RARITY_COLOR !== "undefined" && RARITY_COLOR[rarity]) || "#fff";

      const overlay = document.createElement("div");
      overlay.id = "jarOpenOverlay";
      overlay.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:" +
        (isGalaxy ? "radial-gradient(circle at 50% 45%,#2e0854 0%,#000 55%,#000 100%)" :
         isRainbowMythic || isMythic ? "radial-gradient(circle at 50% 40%,rgba(80,0,80,0.5) 0%,rgba(0,0,0,0.9) 70%)" :
         "rgba(0,0,0,0.85)") +
        ";display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .3s;";
      const canvasHost = document.createElement("div");
      canvasHost.style.cssText = "width:min(92vw,420px);height:min(70vh,480px);";
      const label = document.createElement("div");
      label.style.cssText =
        "color:#fff;font-size:1.25rem;font-weight:700;margin-top:12px;text-align:center;min-height:2em;";
      label.textContent = "Opening…";
      overlay.appendChild(canvasHost);
      overlay.appendChild(label);
      document.body.appendChild(overlay);
      requestAnimationFrame(() => (overlay.style.opacity = "1"));

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(canvasHost.clientWidth, canvasHost.clientHeight);
      canvasHost.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1));
      const dir = new THREE.DirectionalLight(0xffffff, 1);
      dir.position.set(3, 8, 6);
      scene.add(dir);

      const cam = new THREE.PerspectiveCamera(
        38,
        canvasHost.clientWidth / canvasHost.clientHeight,
        0.1,
        100,
      );
      cam.position.set(0, 2.2, 6.5);
      cam.lookAt(0, 1.5, 0);

      let jarRoot = null;
      let lid = null;
      let pickle = null;
      let phase = "load"; // load | spin | open | rise | show | done
      let t0 = performance.now();
      let spinY = 0;
      let running = true;

      function makePickle(color) {
        // Reuse game pickle geometry if available
        const g = typeof pickleGeo === "function" ? pickleGeo() : new THREE.SphereGeometry(0.9, 24, 16);
        let mat;
        if (color === "rainbow" || color === "#ff00ff" || (typeof isRainbow === "function" && isRainbow(color))) {
          const c = document.createElement("canvas");
          c.width = 256;
          c.height = 128;
          const x = c.getContext("2d");
          const stops = ["#ff0000", "#ff7a00", "#ffee00", "#00e676", "#00bcd4", "#2979ff", "#7c4dff", "#e040fb"];
          const gr = x.createLinearGradient(0, 0, c.width, 0);
          stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
          x.fillStyle = gr;
          x.fillRect(0, 0, c.width, c.height);
          mat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c) });
        } else if (typeof isCob === "function" && isCob(color)) {
          mat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cobCanvas(512, 256)) });
        } else if (typeof isChime === "function" && isChime(color)) {
          mat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(chimeCanvas(512, 256, 21)) });
        } else {
          mat = new THREE.MeshLambertMaterial({ color });
        }
        const mesh = new THREE.Mesh(g, mat);
        // Scale to fit jar
        mesh.scale.setScalar(0.55);
        mesh.position.set(0, 0.6, 0);
        mesh.visible = false;
        return mesh;
      }

      loadJar(tier)
        .then((sceneObj) => {
          jarRoot = sceneObj;
          scene.add(jarRoot);
          lid = findLid(jarRoot);
          if (lid) {
            // Detach lid so we can move it independently in world space
            // attach() keeps the lid's world position, rotation AND scale. A plain remove/add dropped the
            // jar's scale, so the lid shrank to ~60% of its size and looked like it was floating loose.
            jarRoot.updateMatrixWorld(true);
            scene.attach(lid);
            lid.userData.baseY = lid.position.y;
          }
          pickle = makePickle(skinColor);
          scene.add(pickle);
          // Mythic reveal VFX — particles
          if (isGalaxy || isRainbowMythic || isMythic) {
            const count = 120;
            const positions = new Float32Array(count * 3);
            const colors = new Float32Array(count * 3);
            const vel = [];
            const rainbowCols = [[1,0,0],[1,0.48,0],[1,0.93,0],[0,0.9,0.46],[0,0.74,0.83],[0.16,0.47,1],[0.49,0.3,1],[0.88,0.25,0.98]];
            for (let i = 0; i < count; i++) {
              const a = Math.random() * Math.PI * 2;
              const r = 0.3 + Math.random() * 2.2;
              positions[i * 3] = Math.cos(a) * r;
              positions[i * 3 + 1] = 1.5 + Math.random() * 2;
              positions[i * 3 + 2] = Math.sin(a) * r;
              if (isGalaxy) {
                const t = Math.random();
                colors[i * 3] = 0.2 + t * 0.35;
                colors[i * 3 + 1] = 0.05 + t * 0.12;
                colors[i * 3 + 2] = 0.4 + t * 0.55;
                vel.push({ a, r, y: positions[i * 3 + 1], sp: 1 + Math.random() * 2, pull: 0.4 + Math.random() * 0.8 });
              } else {
                const c = rainbowCols[i % rainbowCols.length];
                colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
                vel.push({ a, r, y: positions[i * 3 + 1], sp: 1.5 + Math.random() * 2, lift: 1 + Math.random() * 2, wob: Math.random() * 6 });
              }
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
            geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
            const pts = new THREE.Points(
              geo,
              new THREE.PointsMaterial({
                size: 0.2,
                vertexColors: true,
                transparent: true,
                opacity: 0.95,
                depthWrite: false,
              }),
            );
            pts.visible = false;
            pts.userData.vel = vel;
            pts.userData.count = count;
            pts.userData.kind = isGalaxy ? "galaxy" : "rainbow";
            scene.add(pts);
            window.__jarMythicVfx = pts;
            if (isGalaxy) {
              const core = new THREE.Mesh(
                new THREE.SphereGeometry(0.4, 16, 12),
                new THREE.MeshBasicMaterial({ color: 0x000000 }),
              );
              core.position.y = 2.2;
              core.visible = false;
              scene.add(core);
              window.__jarMythicCore = core;
            }
          }
          phase = "spin";
          t0 = performance.now();
        })
        .catch((err) => {
          console.error(err);
          label.textContent = "Could not load jar model";
          setTimeout(finish, 1200);
        });

      function finish() {
        running = false;
        overlay.style.opacity = "0";
        setTimeout(() => {
          window.__jarMythicVfx = null; window.__jarMythicCore = null;
          overlay.remove();
          renderer.dispose();
          resolve();
        }, 350);
      }

      function loop() {
        if (!running) return;
        requestAnimationFrame(loop);
        const now = performance.now();
        const elapsed = (now - t0) / 1000;

        if (phase === "spin" && jarRoot) {
          spinY += 0.04;
          jarRoot.rotation.y = spinY;
          if (lid) lid.rotation.y = spinY;
          if (elapsed > 1.1) {
            phase = "open";
            t0 = now;
            label.textContent = "Pop!";
          }
        } else if (phase === "open") {
          const k = Math.min(1, elapsed / 0.55);
          const ease = 1 - Math.pow(1 - k, 3);
          if (lid) {
            lid.position.y = (lid.userData.baseY || 2) + ease * 2.4;
            lid.rotation.x = ease * 0.9;
            lid.rotation.z = ease * 0.35;
          }
          if (k >= 1) {
            phase = "rise";
            t0 = now;
            if (pickle) {
              pickle.visible = true;
              pickle.position.y = 0.4;
            }
            label.textContent = "";
          }
        } else if (phase === "rise") {
          const k = Math.min(1, elapsed / 0.7);
          const bounce = Math.sin(k * Math.PI) * 0.35;
          if (pickle) {
            pickle.position.y = 0.4 + k * 1.8 + bounce;
            pickle.rotation.y += 0.08;
            pickle.rotation.z = Math.sin(k * 6) * 0.15;
          }
          const vfx = window.__jarMythicVfx;
          if (vfx && k > 0.25) {
            vfx.visible = true;
            if (window.__jarMythicCore) window.__jarMythicCore.visible = true;
            const pos = vfx.geometry.attributes.position.array;
            const vel = vfx.userData.vel || [];
            const dt = 0.03;
            for (let i = 0; i < (vfx.userData.count || 0); i++) {
              const v = vel[i];
              if (!v) continue;
              if (vfx.userData.kind === "galaxy") {
                v.a += v.sp * dt;
                v.r = Math.max(0.05, v.r - v.pull * dt);
                if (v.r < 0.12) { v.r = 0.8 + Math.random() * 1.8; v.y = 1.5 + Math.random() * 2; }
                pos[i * 3] = Math.cos(v.a) * v.r;
                pos[i * 3 + 1] = v.y;
                pos[i * 3 + 2] = Math.sin(v.a) * v.r;
              } else {
                v.y += v.lift * dt;
                v.a += v.sp * dt;
                if (v.y > 4.5) v.y = 1.2;
                pos[i * 3] = Math.cos(v.a) * v.r;
                pos[i * 3 + 1] = v.y;
                pos[i * 3 + 2] = Math.sin(v.a) * v.r;
              }
            }
            vfx.geometry.attributes.position.needsUpdate = true;
          }
          if (k >= 1) {
            phase = "show";
            t0 = now;
            const rLabel =
              (typeof RARITY_LABEL !== "undefined" && RARITY_LABEL[rarity]) || rarity;
            const extra = isGalaxy ? " 🌌" : isRainbowMythic ? " 🌈" : isMythic ? " ✨" : "";
            label.innerHTML =
              `<span style="color:${rarityColor}">${rLabel}</span>${extra}<br>${skinName}`;
          }
        } else if (phase === "show") {
          if (pickle) {
            pickle.rotation.y += 0.02;
            pickle.position.y = 2.2 + Math.sin(elapsed * 2.5) * 0.08;
          }
          const vfx = window.__jarMythicVfx;
          if (vfx && vfx.userData.vel) {
            const pos = vfx.geometry.attributes.position.array;
            const vel = vfx.userData.vel;
            const dt = 0.03;
            for (let i = 0; i < vfx.userData.count; i++) {
              const v = vel[i];
              if (!v) continue;
              if (vfx.userData.kind === "galaxy") {
                v.a += v.sp * dt;
                v.r = Math.max(0.05, v.r - v.pull * dt * 0.7);
                if (v.r < 0.12) { v.r = 0.8 + Math.random() * 1.8; v.y = 1.5 + Math.random() * 2; }
                pos[i * 3] = Math.cos(v.a) * v.r;
                pos[i * 3 + 1] = v.y;
                pos[i * 3 + 2] = Math.sin(v.a) * v.r;
              } else {
                v.y += (v.lift || 1) * dt;
                v.a += v.sp * dt;
                if (v.y > 4.5) v.y = 1.2;
                pos[i * 3] = Math.cos(v.a) * v.r;
                pos[i * 3 + 1] = v.y;
                pos[i * 3 + 2] = Math.sin(v.a) * v.r;
              }
            }
            vfx.geometry.attributes.position.needsUpdate = true;
          }
          if (elapsed > (isMythic ? 3.2 : 2.2)) {
            phase = "done";
            finish();
          }
        }

        renderer.render(scene, cam);
      }
      loop();

      overlay.onclick = () => {
        if (phase === "show" || phase === "done") finish();
      };
    });
  };
})();
