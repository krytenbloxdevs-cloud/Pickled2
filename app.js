$("avBtn").onclick = () => go("avatar");

const q = $("q"),
  res = $("res");

function search() {
  const t = q.value.trim().toLowerCase();
  if (!t) {
    res.classList.add("hidden");
    return;
  }
  const m = Object.values(users())
    .filter((u) => u.name.toLowerCase().includes(t) && !hid(users()[session()], u))
    .slice(0, 6);
  res.innerHTML = "";
  res.classList.remove("hidden");
  if (!m.length) {
    res.innerHTML = '<div class="none">No profiles found</div>';
    return;
  }
  m.forEach((u) => {
    const d = document.createElement("div");
    d.className = "sitem";
    const p = document.createElement("div");
    p.className = "pfp sm";
    pfp(p, u.name);
    {
      const sp = document.createElement("span");
      sp.innerHTML = u.name + crown(u.name) + ' <span class="muted">#' + u.id + "</span>";
      d.append(p, sp);
    }
    d.onclick = () => {
      q.value = "";
      res.classList.add("hidden");
      go("player/" + u.id);
    };
    res.append(d);
  });
}

q.addEventListener("input", search);

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search")) res.classList.add("hidden");
});

IC.wand =
  '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5"/>';

document
  .querySelectorAll("[data-ic]")
  .forEach((b) => b.insertAdjacentHTML("afterbegin", ic(b.dataset.ic)));

async function refreshData() {
  await Promise.all([loadFaces(), loadGames()]);
  const [p, f, bd, wl, bn] = await Promise.all([
    sb.from("profiles").select("*"),
    sb.from("friendships").select("*"),
    sb.from("user_badges").select("*"),
    sb.from("wallets").select("*"),
    sb.from("bans").select("*"),
  ]);
  if (p.error) return;
  const c = {};
  (p.data || []).forEach((r) => {
    c[String(r.lc || r.username).toLowerCase()] = {
      uid: r.id,
      name: r.username,
      pass: "",
      bio: r.bio || "",
      avatar: r.avatar || {},
      owned: r.owned || [],
      blocked: r.blocked || [],
      localOwner: !!r.local_owner,
      id: r.num,
      joined: Date.parse(r.created_at),
      friends: [],
      out: [],
      inn: [],
    };
  });
  (f.data || []).forEach((x) => {
    const A = c[x.a],
      B = c[x.b];
    if (!A || !B) return;
    if (x.ok) {
      A.friends.push(x.b);
      B.friends.push(x.a);
    } else {
      A.out.push(x.b);
      B.inn.push(x.a);
    }
  });
  {
    const bm = {},
      wm = {},
      bs = new Set(),
      ok = bd && !bd.error;
    if (ok) (bd.data || []).forEach((x) => (bm[x.uid] = bm[x.uid] || []).push(x.badge));
    if (wl && !wl.error) (wl.data || []).forEach((x) => (wm[x.uid] = +x.bonds || 0));
    if (bn && !bn.error) (bn.data || []).forEach((x) => bs.add(x.uid));
    Object.values(c).forEach((u) => {
      u.badges = ok
        ? bm[u.uid] || []
        : ["itz_dart", "char"].includes(u.name.toLowerCase())
          ? ["contributor"]
          : [];
      u.bonds = wm[u.uid] || 0;
      u.banned = bs.has(u.uid);
    });
  }
  CACHE = c;
  {
    const me = c[ME];
    if (me) {
      if (me.banned) {
        await kickBanned();
        return;
      }
      setBonds(me.bonds);
    }
  }
  if (c[ME]) {
    const r = await sb.from("messages").select("*").order("t");
    CH = {};
    (r.data || []).forEach((x) => {
      const k = ckey(x.from_num, x.to_num);
      (CH[k] = CH[k] || []).push({ f: x.from_num, m: x.body });
    });
  }
}

async function enter(uid) {
  const r = await sb.from("profiles").select("lc,username").eq("id", uid).single();
  if (!r.data) return false;
  ME = String(r.data.lc || r.data.username || "").toLowerCase();
  if (!ME) return false;
  await refreshData();
  await loadEco();
  setTimeout(dailyPrompt, 700);
  return true;
}

const EM = (n) => n.toLowerCase() + "@boundedgames.com";

$("lbtn").onclick = async () => {
  const n = $("lu").value.trim();
  $("lerr").textContent = "";
  const r = await sb.auth.signInWithPassword({ email: EM(n), password: $("lp").value });
  if (r.error) {
    $("lerr").textContent = /banned/i.test(r.error.message || "")
      ? "This account has been banned."
      : "Incorrect username or password.";
    return;
  }
  if (!(await enter(r.data.user.id))) {
    $("lerr").textContent = "This account has no profile.";
    return;
  }
  $("lp").value = "";
  go("home");
  route();
};

$("sbtn").onclick = async () => {
  const n = $("su").value.trim(),
    p = $("sp").value,
    E = $("serr"),
    B = $("sbtn");
  E.textContent = "";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(n))
    return (E.textContent = "Username must be 3–20 letters, numbers or underscores.");
  if (p.length < 6) return (E.textContent = "Password must be at least 6 characters.");
  if (p !== $("sp2").value) return (E.textContent = "Passwords don't match.");
  B.disabled = true;
  try {
    const t = await sb.from("profiles").select("id").eq("lc", n.toLowerCase());
    if (t.data && t.data.length) return (E.textContent = "That username is taken.");
    let r = await sb.auth.signUp({ email: EM(n), password: p });
    if (r.error && /already/i.test(r.error.message)) {
      r = await sb.auth.signInWithPassword({ email: EM(n), password: p });
      if (r.error) return (E.textContent = "That username is taken.");
    } else if (r.error) return (E.textContent = r.error.message);
    if (!r.data.session)
      return (E.textContent = "Couldn't start the local account. Check browser storage.");
    const uid = r.data.user.id;
    if (!(await enter(uid))) {
      const i = await sb.from("profiles").insert({ id: uid, username: n });
      if (i.error) {
        await sb.auth.signOut();
        return (E.textContent =
          i.error.code === "23505"
            ? "That username is taken."
            : "Couldn't create your profile: " + i.error.message);
      }
      if (!(await enter(uid))) {
        await sb.auth.signOut();
        return (E.textContent =
          "Account created, but the profile couldn't be read back. Check the select policy on the profiles table.");
      }
    }
    ["su", "sp", "sp2"].forEach((i) => ($(i).value = ""));
    go("home");
    route();
  } finally {
    B.disabled = false;
  }
};

$("out").onclick = async () => {
  await sb.auth.signOut();
  resetEco();
  BONDS = null;
  ME = null;
  CACHE = {};
  CH = {};
  go("login");
  route();
};

async function friendAct(a, k) {
  const mk = session();
  let r;
  if (a === "add") r = await sb.from("friendships").insert({ a: mk, b: k, ok: false });
  else if (a === "accept")
    r = await sb.from("friendships").update({ ok: true }).eq("a", k).eq("b", mk);
  else
    r = await sb
      .from("friendships")
      .delete()
      .or(`and(a.eq.${mk},b.eq.${k}),and(a.eq.${k},b.eq.${mk})`);
  await refreshData();
  route();
}

$("chSend").onclick = async () => {
  const t = $("chIn").value.trim(),
    cur = users()[session()];
  if (!t || !chatWith) return;
  $("chIn").value = "";
  await sb
    .from("messages")
    .insert({ from_num: cur.id, to_num: chatWith.id, body: t.slice(0, 300) });
  await refreshData();
  renderChat();
};

$("nameBtn").onclick = async () => {
  const B = $("nameBtn"),
    cur = users()[session()],
    n = $("newName").value.trim();
  if (!cur) return;
  if (!/^[A-Za-z0-9_]{3,20}$/.test(n))
    return msg("setMsg", "Username must be 3-20 letters, numbers or underscores.");
  if (n === cur.name) return msg("setMsg", "That's already your username.");
  const nk = n.toLowerCase();
  if (nk !== ME && users()[nk]) return msg("setMsg", "That username is taken.");
  B.disabled = true;
  msg("setMsg", "Saving…", 1);
  try {
    const u = await sb.from("profiles").update({ username: n }).eq("id", cur.uid);
    if (u.error)
      return msg(
        "setMsg",
        u.error.code === "23505"
          ? "That username is taken."
          : "Couldn't change username: " + u.error.message,
      );
    const e = await sb.auth.updateUser({ email: EM(n) });
    if (e.error) {
      await sb.from("profiles").update({ username: cur.name }).eq("id", cur.uid);
      return msg("setMsg", "Couldn't change username: " + e.error.message);
    }
    const r = await sb.from("profiles").select("lc,username").eq("id", cur.uid).single();
    ME = String((r.data && (r.data.lc || r.data.username)) || nk).toLowerCase();
    await refreshData();
    $("newName").value = "";
    route();
    msg("setMsg", "Username changed.", 1);
  } finally {
    B.disabled = false;
  }
};

$("delBtn").onclick = () => toast("Account deletion isn't available yet");

$("pwBtn").onclick = async () => {
  const n = $("pwNew").value;
  if (n.length < 6) return msg("pwMsg", "New password must be at least 6 characters.");
  if (n !== $("pwNew2").value) return msg("pwMsg", "Passwords do not match.");
  const r = await sb.auth.updateUser({ password: n });
  r.error ? msg("pwMsg", r.error.message) : msg("pwMsg", "Password changed.", 1);
};

$("sBkExp").closest(".panel").classList.add("hidden");

document.querySelector(".restore").classList.add("hidden");

setInterval(async () => {
  if (!ME || document.hidden) return;
  const h = location.hash.slice(1);
  const own = ME && CACHE[ME] && h === "player/" + CACHE[ME].id;
  if (!(
    h === "friends" ||
    h === "players" ||
    h === "home" ||
    h.startsWith("chat") ||
    (h.startsWith("player/") && !own)
  ))
    return;
  await refreshData();
  route();
}, 3000);
