function route() {
  const h = location.hash.slice(1) || "home",
    me = session(),
    all = users();
  if (h.startsWith("user-")) return go("player/" + h.slice(5));
  const cur = me && all[me];
  if (!cur || h !== "world") stopGame();
  if (cur && cur.banned && !store.get("bv_admin_ret")) {
    store.del("bv_session");
    go("login");
    return route();
  }
  ["v-login", "v-signup", "app"].forEach((i) => $(i).classList.add("hidden"));
  if (!cur) {
    if (h !== "signup") return go("login") === undefined && $("v-login").classList.remove("hidden");
    $("v-signup").classList.remove("hidden");
    return;
  }
  if (h === "login" || h === "signup") return go("home");
  if (h === "world") {
    const hg = gameById("hangout");
    if (hg && (!hg.play || (!hg.pub && !isStaff(cur)))) return go("game-hangout");
  }
  if (h.startsWith("play-")) {
    const pg = gameById(h.slice(5));
    if (!pg || !pg.file || (!pg.pub && !isStaff(cur)) || (!pg.play && !isStaff(cur)))
      return go(pg ? "game-" + pg.id : "home");
  }
  $("app").classList.remove("hidden");
  pfp($("mePfp"), cur.name);
  $("meName").innerHTML = cur.name + crown(cur.name);
  $("frBadge").textContent = (cur.inn || []).length || "";
  {
    const nv = h.startsWith("game-") || h.startsWith("play-")
      ? "home"
      : h.startsWith("item-")
        ? "catalog"
        : h.startsWith("chat")
          ? "chat"
          : h.startsWith("player/") && h.slice(7) === String(cur.id)
            ? "profile"
            : h;
    document
      .querySelectorAll(".side button")
      .forEach((x) => x.classList.toggle("on", x.dataset.v === nv));
  }
  $("admBtn").classList.toggle("hidden", !isAdmin(cur));
  {
    const cu = canUpload(cur);
    $("crBtn").classList.toggle("hidden", !cu);
    $("crDiv").classList.toggle("hidden", !cu);
    if (h === "create" && !cu) return go("home");
    document.body.classList.toggle("create-mode", h === "create" && cu);
  }
  $("retBtn").classList.toggle("hidden", !store.get("bv_admin_ret"));
  if (h === "admin" && !isAdmin(cur)) return go("home");
  const isP = h.startsWith("player/"),
    isA = h === "avatar",
    isC = h === "catalog",
    isF = h === "friends",
    isL = h === "players",
    isI = h.startsWith("item-"),
    isG = h.startsWith("game-"),
    isPl = h.startsWith("play-"),
    isCh = h === "chat" || h.startsWith("chat-");
  const VW = {
      create: "v-create",
      home: "v-home",
      players: "v-players",
      friends: "v-friends",
      catalog: "v-catalog",
      avatar: "v-avatar",
      settings: "v-settings",
      codes: "v-codes",
      bonds: "v-bonds",
      admin: "v-admin",
      world: "v-play",
    },
    view = isP
      ? "v-profile"
      : isPl
        ? "v-gameframe"
        : isG
          ? "v-game"
          : isI
          ? "v-item"
          : isCh
            ? "v-chat"
            : VW[h] || "v-home";
  document
    .querySelectorAll("#app>.page")
    .forEach((x) => x.classList.toggle("hidden", x.id !== view));
  if (isPl) renderPlay(h.slice(5));
  else stopPlay();
  if (isI) renderItem(h.slice(5));
  if (isG) renderGame(h.slice(5));
  if (isF) renderFriends(cur);
  if (isL) renderPlayers(cur);
  if (isC) renderCatalog(cur);
  if (isA) initEditor(cur);
  if (isCh) openChat(cur, h.slice(5));
  if (h === "settings") {
    renderSettings(cur);
    paintTheme();
  }
  if (h === "codes") setTimeout(() => $("codeIn") && $("codeIn").focus(), 60);
  if (h === "bonds") renderBonds(cur);
  if (h === "admin") renderAdmin(cur);
  if (h === "create") renderCreate(cur);
  if (h === "world") startGame(cur);
  if (!isP) {
    if (h === "home") renderHome(cur);
    $("hName").innerHTML = cur.name + crown(cur.name);
    return;
  }
  const u0 = Object.values(all).find((x) => String(x.id) === h.slice(7)),
    u = u0 && !hid(cur, u0) ? u0 : null;
  $("notfound").classList.toggle("hidden", !!u);
  $("pJoined").textContent = "";
  document.querySelectorAll("#v-profile .pf-wrap").forEach((e) => e.classList.toggle("hidden", !u));
  if (!u) return;
  pfp($("pPfp"), u.name);
  startProfile(u);
  $("pName").innerHTML = u.name + crown(u.name);
  $("pJoined").textContent =
    "Joined " +
    new Date(u.joined).toLocaleString(undefined, { dateStyle: "long", timeStyle: "medium" });
  $("pJoinedPill").textContent =
    "Joined " +
    new Date(u.joined).toLocaleDateString(undefined, { month: "short", year: "numeric" });
  $("pHandle").textContent = "@" + u.name.toLowerCase() + " · ID #" + u.id;
  $("pBio").textContent = u.bio || "No bio yet.";
  $("pBio").classList.remove("open");
  $("pMore").textContent = "more";
  $("pMore").classList.toggle(
    "hidden",
    (u.bio || "").length <= 130 && (u.bio || "").split("\n").length <= 3,
  );
  buildItems(u);
  $("pFr").textContent = (u.friends || []).length;
  {
    const k = u.name.toLowerCase(),
      fr = (u.friends || []).map((x) => all[x]).filter((x) => x && !hid(cur, x));
    $("pFriends").innerHTML = fr.length ? ftiles(fr) : '<p class="muted">No friends yet.</p>';
    hydrate($("pFriends"));
    $("pAct").innerHTML =
      k === cur.name.toLowerCase()
        ? ""
        : actBtns(cur, k) +
          (rel(cur, k) === "friend"
            ? `<button class="ghost" data-chat="${u.id}">Message</button>`
            : "") +
          `${isOwner(cur) && !isOwner(u) ? `<button class="ghost" data-obadges="${u.uid}">Badges</button><button class="ghost" data-obonds="${u.uid}">Give Picklecoins</button><button class="ghost" data-oban="${u.uid}" data-on="${u.banned ? 0 : 1}">${u.banned ? "Unban" : "Ban"}</button><button class="ghost danger" data-odel="${u.uid}">Delete account</button>` : ""}<button class="ghost" data-blk="${k}">Block</button><button class="ghost" data-rep="${k}">Report</button>`;
  }

  const mine = u.name.toLowerCase() === cur.name.toLowerCase();
  $("bioEdit").classList.toggle("hidden", !mine);
  if (mine) $("bioIn").value = u.bio || "";
}

window.addEventListener("hashchange", route);

[
  ["lu", "lbtn"],
  ["lp", "lbtn"],
  ["su", "sbtn"],
  ["sp", "sbtn"],
  ["sp2", "sbtn"],
].forEach(([i, b]) =>
  $(i).addEventListener("keydown", (e) => {
    if (e.key === "Enter") $(b).click();
  }),
);

$("me").onclick = () => go("player/" + users()[session()].id);

$("bioSave").onclick = () => {
  const a = users(),
    k = session();
  a[k].bio = $("bioIn").value.trim();
  saveUsers(a);
  route();
};
