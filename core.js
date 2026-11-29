const $ = (id) => document.getElementById(id);

const colors = [
  "#e5484d",
  "#f76b15",
  "#d6a100",
  "#30a46c",
  "#0090ff",
  "#6e56cf",
  "#d6409f",
  "#12a594",
];

const mem = {};

const store = {
  get(k) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? (mem[k] ?? null) : v;
    } catch (e) {
      return mem[k] ?? null;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
  del(k) {
    delete mem[k];
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
};

function hash(s) {
  let h = 5381;
  for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

let ME = null,
  CACHE = {},
  CH = {},
  G = null;

const sb = window.boundedLocalBackend;

function users() {
  return CACHE;
}

function saveUsers(u) {
  const m = ME && u[ME];
  if (!m) return Promise.resolve();
  return sb
    .from("profiles")
    .update({ bio: m.bio, avatar: m.avatar || {}, owned: m.owned || [], blocked: m.blocked || [] })
    .eq("id", m.uid)
    .then((r) => {
      if (r && r.error) toast("Couldn't save: " + r.error.message);
      return r;
    });
}

const session = () => ME;

function colorFor(n) {
  let h = 0;
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return colors[h % colors.length];
}

function pfp(el, n) {
  const u = users()[n.toLowerCase()],
    a = u && u.avatar,
    url = snap(a, "head"),
    bg = (a && a.bg) || colorFor(n);
  el.style.background = url ? `${bg} url(${url}) center/cover` : bg;
  el.textContent = url ? "" : n[0].toUpperCase();
}

const isAdmin = (u) => false;

const hid = (a, b) =>
  !isAdmin(a) &&
  ((a.blocked || []).includes(b.name.toLowerCase()) ||
    (b.blocked || []).includes(a.name.toLowerCase()));

const fmt = (t) =>
  new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const esc = (x) =>
  String(x).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const J = (k, d) => {
  try {
    return JSON.parse(store.get(k) || "null") || d;
  } catch (e) {
    return d;
  }
};

const msg = (id, t, ok) => {
  const e = $(id);
  e.textContent = t;
  e.style.color = ok ? "var(--accent)" : "#e5484d";
};

const toast = (m) => {
  const d = document.createElement("div");
  d.className = "toast";
  d.textContent = m;
  document.body.append(d);
  setTimeout(() => d.remove(), 2500);
};

function modal(title, html, ok, cb) {
  const m = document.createElement("div");
  m.className = "mdl";
  m.innerHTML = `<div class="mbox"><h3>${title}</h3>${html}<div class="err" id="merr"></div><div style="display:flex;gap:8px;margin-top:12px"><button class="primary" id="mok" style="margin:0;width:auto;padding:10px 20px">${ok}</button><button class="ghost" id="mno">Cancel</button></div></div>`;
  document.body.append(m);
  m.querySelector("#mno").onclick = () => m.remove();
  m.querySelector("#mok").onclick = () => {
    const r = cb(m);
    if (r) m.querySelector("#merr").textContent = r;
    else m.remove();
  };
}

function go(h) {
  location.hash = h;
}
