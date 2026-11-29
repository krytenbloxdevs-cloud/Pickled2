const isOwner = (u) => !!u && !!u.localOwner;

const canUpload = (u) =>
  !!u && (isOwner(u) || (u.badges || []).some((b) => b === "contributor" || b === "admin"));

const mineUp = (by) => {
  const u = users()[session()];
  return !!u && (isOwner(u) || (by || "owen") === u.name.toLowerCase());
};

const BADGE_ORDER = ["verified", "admin", "moderator", "contributor", "content_creator"];

const BADGES = {
  verified: "Verified",
  admin: "Admin",
  moderator: "Moderator",
  contributor: "Contributor",
  content_creator: "Content Creator",
};

const OWNER_CROWN =
  '<span class="crown" data-tip="Owner" aria-label="Owner"><img src="Resources/owner-badge.png" alt=""></span>';

const badgeHTML = (k) =>
  `<span class="crown" data-tip="${BADGES[k]}" aria-label="${BADGES[k]}"><img src="${BADGE_IMG[k]}" alt=""></span>`;

const crown = (n) => {
  const u = users()[String(n).toLowerCase()] || {};
  return (
    (isOwner(u) || String(n).toLowerCase() === "owen" ? OWNER_CROWN : "") +
    BADGE_ORDER.filter((k) => (u.badges || []).includes(k))
      .map(badgeHTML)
      .join("")
  );
};

$("bondsIc").src = BADGE_IMG.bonds;

let FL = false;

let FLP = null;

function loadFaces(force) {
  if (FLP && !force) return FLP;
  const p = loadFaces0().then((ok) => {
    if (!ok && FLP === p) FLP = null;
    return ok;
  });
  return (FLP = p);
}

async function loadFaces0() {
  const r = await sb.from("faces").select("*").order("id");
  if (r.error) return false;
  for (const k in FACES) if (FACES[k].up) delete FACES[k];
  const rows = r.data || [];
  for (const k in ACCDEF) if (k[0] !== "_") delete ACCDEF[k];
  await Promise.all(
    rows.map((f) =>
      f.data && f.data.startsWith("glb1:")
        ? loadAcc(f)
        : new Promise((res) => {
            const k = "u" + f.id,
              im = new Image();
            im.onload = im.onerror = () => {
              FIMG[k] = im;
              res();
            };
            im.src = f.data;
            FACES[k] = {
              name: f.name,
              img: f.data,
              up: 1,
              num: f.id,
              price: +f.price || 0,
              by: (f.uploader || "owen").toLowerCase(),
            };
          }),
    ),
  );
  for (const k in ACC) if (k[0] !== "_" && !rows.some((f) => "g" + f.id === k)) delete ACC[k];
  await loadOv();
  await applyLooks();
  loadItems();
  SNAP.clear();
  ATH.clear();
  for (const k in HTEX) delete HTEX[k];
  return true;
}

let PF = "",
  PFID = null,
  PN = 0;

const updUp = () => {
  $("fUp").disabled = !(PF && $("fName").value.trim() && createOk("face"));
  updFees();
};

function procFace() {
  const f = $("fFile").files[0];
  PF = "";
  updUp();
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const x = c.getContext("2d"),
        k = Math.min(512 / im.width, 512 / im.height);
      x.drawImage(
        im,
        (512 - im.width * k) / 2,
        (512 - im.height * k) / 2,
        im.width * k,
        im.height * k,
      );
      const d = x.getImageData(0, 0, 512, 512),
        p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i],
          g = p[i + 1],
          b = p[i + 2];
        if ($("fWhite").checked && r > 245 && g > 245 && b > 245) p[i + 3] = 0;
        else if (
          $("fNose").checked &&
          p[i + 3] > 0 &&
          Math.abs(r - g) < 6 &&
          Math.abs(g - b) < 6 &&
          r > 120 &&
          r < 225
        )
          p[i + 3] *= 0.3;
      }
      x.putImageData(d, 0, 0);
      PF = c.toDataURL("image/png");
      if (PFID) delete FACES[PFID];
      PFID = "__p" + ++PN;
      FACES[PFID] = { name: "Preview", img: PF, hidden: true };
      const pim = new Image();
      pim.onload = () => {
        FIMG[PFID] = pim;
        const fc = $("fFlat").getContext("2d");
        fc.clearRect(0, 0, 150, 150);
        fc.drawImage(pim, 0, 0, 150, 150);
        $("fRig").src = snap({ ...RIG, face: PFID }, "item");
        $("fMe").src = snap({ ...av(users()[session()].avatar), face: PFID }, "head");
        updUp();
      };
      pim.src = PF;
    };
    im.onerror = () => msg("fMsg", "That file is not a readable image.");
    im.src = rd.result;
  };
  rd.readAsDataURL(f);
}

$("fFile").onchange = procFace;

$("fNose").onchange = procFace;

$("fWhite").onchange = procFace;

$("fName").oninput = updUp;

$("fPrice").oninput = updUp;

$("fUp").onclick = async () => {
  if (!canUpload(users()[session()]) || !PF) return;
  if (PF.length > 380000) return msg("fMsg", "That image is too large.");
  const name = $("fName").value.trim().slice(0, 30),
    price = Math.trunc(+$("fPrice").value),
    bad = createErr("face", price);
  if (bad) return msg("fMsg", bad);
  const B = $("fUp");
  B.disabled = true;
  msg("fMsg", "Paying the creation fee and uploading…", 1);
  const res = await createItem("face", price, name, { name, data: PF });
  if (res.err) {
    await refreshData();
    updUp();
    return msg("fMsg", res.err);
  }
  msg("fMsg", "Face uploaded! " + FEE.face.fee + " Picklecoins were spent.", 1);
  toast("Face uploaded");
  $("fFile").value = "";
  $("fName").value = "";
  PF = "";
  await refreshData();
  await loadEco();
  await loadFaces(true);
  renderCatalog();
  updUp();
};

function renderFList() {
  const L = Object.entries(FACES).filter(([k, f]) => f.up && mineUp(f.by));
  $("fList").innerHTML = L.length
    ? L.map(
        ([k, f]) =>
          `<div class="prow" style="cursor:default"><div class="pn"><b>${esc(f.name)}</b><span class="muted">Item ID ${6000 + f.num} · by ${esc(f.by || "owen")}</span></div><button class="ghost danger" data-fdel="${f.num}">Delete</button></div>`,
      ).join("")
    : '<p class="muted">No uploaded faces yet.</p>';
}

$("fList").onclick = (e) => {
  const b = e.target.closest("[data-fdel]");
  if (!b) return;
  modal(
    "Delete this face?",
    '<p class="muted">It will be removed from the catalog for everyone.</p>',
    "Delete",
    () => {
      sb.from("faces")
        .delete()
        .eq("id", b.dataset.fdel)
        .then(async (r) => {
          if (r.error) return toast("Could not delete: " + r.error.message);
          await loadFaces(true);
          renderCatalog();
        });
    },
  );
};

let PG = null,
  AV = null;

const PL = () => ({
  part: $("aPart").value,
  s: $("aS").value / 100,
  f: $("aF").value / 10,
  u: $("aU").value / 10,
  sd: $("aSd").value / 10,
  ry: +$("aR").value,
});

const updA = () => {
  $("aUp").disabled = !(PG && $("aName").value.trim() && createOk("accessory"));
  updFees();
};

function accPrev() {
  const me = users()[session()];
  if (!me || !PG) return;
  ACC.__pg = PG;
  ACCDEF.__pg = { name: "Preview", num: 0, p: normP(PL()) };
  $("aFlat").src = accThumb("__pg", "item");
  try {
    if (!AV)
      AV = createViewer(
        $("aLive"),
        260,
        320,
        () =>
          !$("v-create").classList.contains("hidden") &&
          !$("cp-acc").classList.contains("hidden") &&
          !$("app").classList.contains("hidden"),
        false,
      );
    AV.set({ ...av(me.avatar), acc: ["__pg"] });
    AV.start();
  } catch (e) {
    $("aLive").textContent = "3D preview needs WebGL.";
  }
}

["aPart", "aS", "aF", "aU", "aSd", "aR"].forEach((i) => {
  $(i).addEventListener("input", accPrev);
  $(i).addEventListener("change", accPrev);
});

$("aName").oninput = updA;

$("aPrice").oninput = updA;

$("aFile").onchange = async () => {
  const f = $("aFile").files[0];
  PG = null;
  updA();
  if (!f) return;
  if (!/\.glb$/i.test(f.name)) return msg("aMsg", "Please choose a .glb file.");
  if (f.size > 2000000)
    return msg("aMsg", "That file is over 2 MB. Simplify or compress its textures first.");
  msg("aMsg", "Reading…", 1);
  try {
    const buf = await f.arrayBuffer(),
      p = await parseGLB(buf);
    p.buf = buf;
    PG = p;
    msg("aMsg", "");
    if (!$("aName").value.trim()) $("aName").value = f.name.replace(/\.glb$/i, "").slice(0, 30);
    accPrev();
  } catch (e) {
    msg("aMsg", e.message || "Couldn't read that file.");
  }
  updA();
};

$("aUp").onclick = async () => {
  if (!canUpload(users()[session()]) || !PG) return;
  const name = $("aName").value.trim();
  if (!name) return;
  const data = "glb1:" + JSON.stringify({ p: normP(PL()), d: b64(PG.buf) });
  if (data.length > 3000000) return msg("aMsg", "That file is too large.");
  const price = Math.trunc(+$("aPrice").value),
    bad = createErr("accessory", price);
  if (bad) return msg("aMsg", bad);
  const B = $("aUp");
  B.disabled = true;
  msg("aMsg", "Paying the creation fee and uploading…", 1);
  const res = await createItem("accessory", price, name.slice(0, 30), {
    name: name.slice(0, 30),
    data,
  });
  if (res.err) {
    await refreshData();
    updA();
    return msg("aMsg", res.err);
  }
  msg("aMsg", "Accessory uploaded! " + FEE.accessory.fee + " Picklecoins were spent.", 1);
  toast("Accessory uploaded");
  $("aFile").value = "";
  $("aName").value = "";
  PG = null;
  delete ACC.__pg;
  delete ACCDEF.__pg;
  $("aFlat").removeAttribute("src");
  if (AV) AV.set(av(users()[session()].avatar));
  await refreshData();
  await loadEco();
  await loadFaces(true);
  renderCatalog();
  updA();
};

function renderAList() {
  const L = Object.entries(ACCDEF).filter(([k, d]) => k[0] !== "_" && mineUp(d.by));
  $("aList").innerHTML = L.length
    ? L.map(
        ([k, d]) =>
          `<div class="prow" style="cursor:default"><div class="pn"><b>${esc(d.name)}</b><span class="muted">Item ID ${6000 + d.num} · ${esc(d.p.part.replace(/([a-z])([A-Z])/g, "$1 $2"))} · ${(ACC[k] ? Math.round(ACC[k].tris) : 0).toLocaleString()} triangles · by ${esc(d.by || "owen")}</span></div><button class="ghost danger" data-adel="${d.num}">Delete</button></div>`,
      ).join("")
    : '<p class="muted">No uploaded accessories yet.</p>';
}

$("aList").onclick = (e) => {
  const b = e.target.closest("[data-adel]");
  if (!b) return;
  modal(
    "Delete this accessory?",
    '<p class="muted">It will be removed from the catalog for everyone.</p>',
    "Delete",
    () => {
      sb.from("faces")
        .delete()
        .eq("id", b.dataset.adel)
        .then(async (r) => {
          if (r.error) return toast("Could not delete: " + r.error.message);
          await loadFaces(true);
          renderCatalog();
        });
    },
  );
};
