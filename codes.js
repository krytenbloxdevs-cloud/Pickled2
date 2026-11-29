// Codes page: redeem a code for an exclusive skin.
(function () {
  // sidebar entry (each nav button is wired by id)
  const nav = $("codesBtn");
  if (nav) nav.onclick = () => go("codes");

  const input = $("codeIn"),
    btn = $("codeGo"),
    err = $("codeErr"),
    win = $("codeWin");
  if (!input || !btn) return;

  input.addEventListener("animationend", () => input.classList.remove("shake"));

  function shake() {
    input.classList.remove("shake");
    void input.offsetWidth; // restart the animation
    input.classList.add("shake");
  }

  function showReward(d) {
    const skin = (window.PP_SKINS || []).find((s) => "pp-" + s.id === d.skin_id) || {};
    const name = skin.name || d.skin_name || "A new skin";
    const rarity = skin.rarity || d.rarity || "secret";
    const label = (typeof RARITY_LABEL !== "undefined" && RARITY_LABEL[rarity]) || rarity.charAt(0).toUpperCase() + rarity.slice(1);
    const swatch = skin.swatch || (skin.color === "rainbow" ? "linear-gradient(90deg,#ff0000,#ffee00,#00e676,#2979ff,#e040fb)" : skin.color) || "#6a9a3a";
    win.innerHTML = "";
    const sw = document.createElement("div");
    sw.className = "cw-sw";
    sw.style.background = swatch;
    const tx = document.createElement("div");
    tx.className = "cw-tx";
    const eb = document.createElement("span");
    eb.className = "eyebrow";
    eb.textContent = "Code redeemed";
    const h = document.createElement("h2");
    h.textContent = name + " unlocked!";
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = label + " skin added to your collection.";
    const b = document.createElement("button");
    b.className = "primary";
    b.textContent = "Wear it now";
    b.onclick = () => go("avatar");
    tx.append(eb, h, p, b);
    win.append(sw, tx);
    win.classList.remove("hidden");
    toast("Unlocked " + name + "!");
  }

  async function redeem() {
    err.textContent = "";
    win.classList.add("hidden");
    const code = input.value.trim();
    if (!code) {
      err.textContent = "Enter a code first.";
      shake();
      return;
    }
    btn.disabled = true;
    const r = await sb.rpc("redeem_code", { p_code: code });
    btn.disabled = false;
    if (r.error) {
      err.textContent = niceErr(r.error);
      shake();
      return;
    }
    input.value = "";
    await refreshData();
    showReward(r.data || {});
  }

  btn.addEventListener("click", redeem);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") redeem();
  });
  input.addEventListener("input", () => {
    err.textContent = "";
  });
})();
