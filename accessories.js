function pfpPrev() {
  $("pfpPrev").style.background = `${ED.bg} url(${snap(ED, "head")}) center/cover`;
}

[
  ["pyaw", (v) => (v * Math.PI) / 180],
  ["pz", (v) => v / 100],
  ["py", (v) => v / 100],
  ["px", (v) => v / 100],
].forEach(
  ([k, f]) =>
    ($(k).oninput = (e) => {
      ED[k] = f(+e.target.value);
      pfpPrev();
    }),
);

const ACC = {},
  ACCDEF = {},
  PBOX = {},
  ATH = new Map(),
  PARTS = ["Head", "Torso", "LeftLeg", "RightLeg"];

function b64(buf) {
  let s = "";
  const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000)
    s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(t) {
  const s = atob(t),
    u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

function normP(p) {
  p = p || {};
  return {
    part: PARTS.includes(p.part) ? p.part : "Head",
    s: +p.s || 1,
    f: +p.f || 0,
    u: +p.u || 0,
    sd: +p.sd || 0,
    ry: +p.ry || 0,
  };
}

function parseGLB(buf) {
  return new Promise((res, rej) => {
    if (!THREE.GLTFLoader)
      return rej(new Error("The GLB loader didn't load. Check your connection and reload."));
    new THREE.GLTFLoader().parse(
      buf,
      "",
      (gltf) => {
        try {
          const sc = gltf.scene;
          let skinned = false,
            meshes = 0,
            tris = 0;
          const conv = (m) => {
            const n = new THREE.MeshLambertMaterial({
              color: m.color ? m.color.clone() : 0xffffff,
              map: m.map || null,
              transparent: !!m.transparent,
              opacity: m.opacity === undefined ? 1 : m.opacity,
              side: m.side,
              alphaTest: m.alphaTest || 0,
              vertexColors: !!m.vertexColors,
            });
            if (m.emissive) {
              n.emissive = m.emissive.clone();
              n.emissiveMap = m.emissiveMap || null;
            }
            if (n.map) n.map.encoding = THREE.LinearEncoding;
            if (n.emissiveMap) n.emissiveMap.encoding = THREE.LinearEncoding;
            return n;
          };
          sc.traverse((o) => {
            if (o.isSkinnedMesh) skinned = true;
            if (o.isMesh) {
              meshes++;
              const g = o.geometry;
              tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
              o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
            }
          });
          if (skinned)
            throw new Error(
              "Rigged or animated models aren't supported. Export it without an armature.",
            );
          if (!meshes) throw new Error("That file has no meshes.");
          if (tris > 60000)
            throw new Error("Too many triangles (" + Math.round(tris) + "). Keep it under 60,000.");
          sc.updateMatrixWorld(true);
          const bb = new THREE.Box3().setFromObject(sc),
            c = new THREE.Vector3(),
            z = new THREE.Vector3();
          bb.getCenter(c);
          bb.getSize(z);
          const m = Math.max(z.x, z.y, z.z);
          if (!isFinite(m) || m <= 0) throw new Error("That model has no size.");
          res({ scene: sc, center: c, maxDim: m, tris });
        } catch (e) {
          rej(e);
        }
      },
      () => rej(new Error("That isn't a readable GLB (Draco-compressed files aren't supported).")),
    );
  });
}

async function loadAcc(f) {
  const id = "g" + f.id;
  try {
    const j = JSON.parse(f.data.slice(5));
    if (!ACC[id]) ACC[id] = await parseGLB(unb64(j.d));
    ACCDEF[id] = {
      name: f.name,
      num: f.id,
      p: normP(j.p),
      price: +f.price || 0,
      by: (f.uploader || "owen").toLowerCase(),
    };
  } catch (e) {
    delete ACC[id];
  }
}

function partBox(g, part) {
  return MALE_BOX[part] || { c: new THREE.Vector3(0, 6, 0), m: 4 };
}

function accNode(id, size, turn) {
  const A = ACC[id],
    inner = A.scene.clone(true);
  inner.position.copy(A.center).negate();
  const g = new THREE.Group();
  g.add(inner);
  g.scale.setScalar(size / A.maxDim);
  g.rotation.y = turn || 0;
  return g;
}

function accAttach(id, gender) {
  const A = ACC[id],
    D = ACCDEF[id];
  if (!A || !D) return null;
  const p = D.p,
    b = partBox(gender, p.part),
    piv = new THREE.Group();
  piv.rotation.y = Math.PI / 2;
  piv.position.set(b.c.x + p.f, b.c.y + p.u, b.c.z + p.sd);
  piv.add(accNode(id, b.m * p.s, (p.ry * Math.PI) / 180));
  return piv;
}

function accThumb(id, mode) {
  const A = ACC[id];
  if (!A) return "";
  const tmp = id[0] === "_",
    k = id + mode;
  if (!tmp && ATH.has(k)) return ATH.get(k);
  let url = "";
  try {
    const W = mode === "itemL" ? 440 : 200;
    if (!snapR) {
      snapR = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      snapS = mkScene();
    }
    snapR.setPixelRatio(1);
    snapR.setSize(W, W, false);
    const o = new THREE.Group();
    o.add(accNode(id, 3.8, 0));
    o.rotation.set(0.2, -0.6, 0);
    const cam = new THREE.OrthographicCamera(-2.6, 2.6, 2.6, -2.6, 0.1, 100);
    cam.position.set(0, 0, 20);
    cam.lookAt(0, 0, 0);
    snapS.add(o);
    snapR.render(snapS, cam);
    url = snapR.domElement.toDataURL();
    snapS.remove(o);
  } catch (e) {}
  if (!tmp) ATH.set(k, url);
  return url;
}
