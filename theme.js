const getTheme = () => (store.get("bv_theme") === "light" ? "light" : "dark");

function applyTheme(t) {
  if (t === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
}

function paintTheme() {
  document
    .querySelectorAll("[data-theme-set]")
    .forEach((b) => b.classList.toggle("on", b.dataset.themeSet === getTheme()));
}

$("themeBox").addEventListener("click", (e) => {
  const b = e.target.closest("[data-theme-set]");
  if (!b) return;
  store.set("bv_theme", b.dataset.themeSet);
  applyTheme(b.dataset.themeSet);
  paintTheme();
});

applyTheme(getTheme());

paintTheme();

async function init() {
  const s = (await sb.auth.getSession()).data.session;
  if (s) await enter(s.user.id);
  route();
}
