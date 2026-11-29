const isStaff = (u) => !!u && (isOwner(u) || (u.badges || []).includes("admin"));

const GSEED = [
  {
    id: "hangout",
    name: "Hangout",
    descr:
      "Join and hang out in 3D with other players. Explore the world, climb the truss and meet new people.",
    icon: "",
    thumb: "",
    owner: "owen",
    genre: "Social",
    max: 0,
    tags: "hangout, social, 3d",
    pub: true,
    play: true,
  },
  {
    id: "pickle-panic",
    name: "Pickle Panic!",
    descr:
      "The great kitchen escape! Run, jump and dodge your way through five kitchen levels while a giant human chases you. Earn Picklecoins and unlock new pickle skins in the shop.",
    icon: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAIAAABMXPacAAADBklEQVR42u2dsU7cQBRFjUUVhJD8IRDR0JFuu9BQ8AUpUPp0/MD2aAu+gIImqUIXum0Q3o9IaQmhpU4x0siyrVnbO2zeHZ9bDbuzFnuP33sz9nh2b/13maH/pxwLAAAABAAAIAAAAAEAAAgAAEAAAAACAAAQAACAAAAABAAAIAAkqX3R//vi9qrxys/v94pfZE9rXVDb97a0SCgBqLt/en7YePf56U2RgQwA737b+k4MKgw0ADj3w9a3MUgwyNNz33fuUzAAEN99LQZ5ku4LMciNu2/tUJNLQaNP/ygfny6ALZOPUCJK8FpQucxKndl9ntjp762vM7AcBKlFwMlZs8FMOMLpXy4jGGpzeiwQAS6ZlIk+zMkNGVJQj/JbLrPfNyvX/vF4HDjCfBbqZjALCdwRm89W2axpcdtfb324GylopIqiKIoibk8AbM4/7kT2hvpG5/ne7tnoZnBCQBEGQA9VVdVobN8TAL3kq2hVVXVPG9W1/me9J0UY6Q9D3VkcHuD378ZEbNgU7CNkajpGCgJAJIlerctTcl+RQSIA3N0ClZswaaYgRfcpwgAAABYAYIAertcP1+tx7wIA6QO4XBx0nun+FddBSHpPSV4uDpzX7Wwj534m+piqjwNp650MLUvZzQVRaytTrNcAraXOqQHoXOoMADQZAHJrzRMcBSVsvbkIcCOT+pYPUeqH5SFQsjVA6AYZRRgAH5CFOu9Q8ogS1ZsUBIAdj4WM5x/hCEjmGpFFABuDYOg1IssbaFEDADA8CAZdIzK+f5z1CAgw6O8+ETA+CKwdaloRsOWQVGLzSuspaDQDla1DBUZBIxgIbdzK1sUACOrLt6++ffT5k2+HN+9+fXn37T93vyx/QaWFWa8v755BICPV3bcvsZVxPrEEfsChHjSkoGj5Z1AyGf1BRkGTEwAAAAAEgMiFtNHZ8riICAAAABAAAJBQBdaqw0QAAKYtsV9TJQIQAACAAAAABAAAIAAAAAEAAAgAAEAAAAACAAAQAACAAAAABAAAIAAAAG3QP3gRafuASQihAAAAAElFTkSuQmCC",
    thumb: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAoAAAAFoBAMAAAA1HFdiAAAALVBMVEX////15smL2frtvZG4oYp1uS3nSkJ1RypubnVGgi1DeyA0SxZlHhkiIiIRERGsf/JkAAAKTklEQVR42u2dPW4byRaFj0rdIzMY43lWQGg2QEAbYKAFdKJ8IjtVJocKraxTEhiAwAsZvM5e4kAbMMANPEMreB6MA0tsyZ7AFP/6p6qbdauqW+cClsQqmaQ+nnPvrWJ38+gNGIeEIgICJEACJEAGARIgARIggwAJkAAJkEGABEiABMggQAIkQAJkECABEiABMgiQAAmQABkESIAESIAMAiTAkCKqnPnx14F3/YYKZBAgARIgATIIkAC72AcCgBq2vNvPVCCDAAmQAAmQQYAESIAEyCBAAiRAAmQQIAESIAEyCJAACZAAGQRIgARIgAwCJEACJEACZBAgARIgATIIkAAJkAAZBEiABEiADAIkQAIkQAYBEiABEiCDAAmQAAmQQYAESIAEyCBAAiRAAmQQIAESIAEyCJAACZAACZAICJAACZAAGQRIgARIgIzmEfXxj5oAAN4R4CH4gIkThKq3/HZ/JMAW/JwQjPrIL88AxAmAibiLjyo/QvTHXwd+KNUbT/zybHUjThyUEtU7/c2f+SGfO3BxrwAOAMy3B+YAUgI0jnSPHzD/SZUATQWY749l0hLsEcBBuqkf68gzDFICNDVwVhzNhU2sem1gByaub6S/f+66AMUlqHokwHn5zFxUgj3KgXnVRMYcaObg+g6bAHUOzmqkmRKgVoB59WQmKEHVfwHKSrA3OTCvmxQsI9V94NGbTjk4q6c7oAIPrLIpAbZ3sKSH+wEw1RGS87B6IQ4W83CTd+XWbzF97pqDgSyBZ4Dbb9CdBsYw1ec4MQ8bAjwtDny/A8MwB6pT00FPKTDX/1ImlASjNvJ7Hg9EhHVkovHjbZNSI6DAGqUFI8LqFDh+lkjuy8L1R3ecBuHgeoONRRsZdRC/MAiaqSvzokD90UX+CaY2pCoE0OTorAA0mFmTqWWAZke3BdPOlMQjgFt/feDQ7D6GXhnVd4G3eJTtBCML0lLDcBcljx/9rUSUHRk7WwhH5z6Ww+rABBhOGozGOA9qLdwosw3xUkPZsaU/E69ryHh70eFuP0FZMHDovYwXBTb2pC8Tp83k6gqgspcLXK1DbrU9s8haJLKmpwCawXfAxd7QvDjkQoHKYjKQriHrlvm/77B9mg2wOtVmeyh1BLBVQvOUBfNdK+dFd+eNNh1sAFQWXwvnILPaITcAW2rJbzedFUtFJlk9agAqq+nA0Uo4L2ArDkmshpVNJQ0DEGBpysudKlDZzQcO4/X/7wyGXG0mdCJ2LXmH1/u/sD+UOgB4gBE9eDjffHsN4G474xWGMhcKVJ3V892KWP2QOMCDVDTESwte+sk2QNWp1yNtltYEGkFl2YQ+PTwE8Ld2iBYujXhFagggqRxyAFB1+QUZFtU2FBZg4Q8e2vCRpz4af/9WePTCUEoLl/XR2yaNa4YyaQWqzr4ia0YbbiVDLCLVkRSwlQ1JA7SQwYaeJZjUDlGBOgnGmiFZgKrLL0l8AeAi0QzZjm5fwXJvJVfyDvCF9FpO2c9fQ7yk4G6MTYCKr0nzHHi1nSHsNOpXQf/FV7RwWArcvlEhwKcFgDPzCbGzw4MHWB6ffn49HhlPBBLn6zNdvVbhp73v+olQ+CEauwWYV/p3S3D6CdFjefaefOOHymy3qVoFLkp/rJsIKDlF/i38VPFz9cQLbqSzegHu3qicgPA1N7mUcxSPq39+25iVOf+Hr6Ndq1ZOvOi1cFX8CvzabCKE+IgA+sDF+utiN9dVToRE8NatAvMaAZYrrWoip4UrZGg6QYAMAiTAXgAcVd0c1f7eC4roy1bfVEVxUcGocuI/YydP/rjNf/rxxaUCjwHg6/OXY4MJWrjCyKNGEwS4k9y+rsQ2MpkgwJI08/vvo32jVk54jVcf9m5fe7fwqKrUjkKswdfYJXYtTlALcPOe25nhhF+A+hHXReS4qmc4PqSZkDNx5Q1vVfhstPlqNuEv7ncld4178UbapF89azrh0cPXbh3c7bXwU9nRu1tl40NxNrG9+9a3zYT7rcT3CvIO7t9uzPVaeK+uHTi448dIl0sQH+5XGOUF2D+AeP9hvSC5lxdgHzdUr92V4H4CXOvuvePNhLG9ex37Jfh+85U5sF0edPdQ3bbwoul5hLH1w3j4rhwBEqCVOB97B2ivnnioTG4OyaeFCbBYVteaN9F9QoA70aInWRBgWLGt+/Gt9tcnq+/fLsNayTk6JP/AgjnZ/DiYaBiyiBTxTXZvDyZpQGs5s0Py7a/kdgDWqXEwMRvz1AY6OiS//R9bgWpCH6tD+AGDlAD11XMwaWZtp0W40XWdEj8KTA+YDa2TXngAOKmfDt7Fsvs0SltRJrq72CcY2LsEwvs0WgUaXKxr4BFPo019gTZwD+C4XYpLPS/kdH1a5FGBRuoa4OWG0qQvswqRekyBDfqYxL0CDbXlT4LapLa7T7OQBjhu2eSloaZAz0s5Y2X5zIIaY272aWIHAKO2q4zUVwrUm3Jrn+bJtQIZjQGOWxpz4CsFPpk7M5G4vIOC3XVY9NIV2DIFet6UCQnggRZ038QYr4ZjkStUKbsejKjAts2dt07QuIqI1JASgONuOTg8BUbdc7BREoydWXjcMQEWjVmxif/kCGD3Yk9c5Zv4iTMFRh1z8FN7qQopcNwpBxfUVb6JL/W5QMqikHw1gQvLSj08B66U9K3JHX3zJ0CjTjARulCksielUFYhbg+2VPaSmb8m2mA5HEtdqrlUNl9W19KZ/WF+R/8++3lZuaN/eW9kPpZ8DkYi9cjRp5LB00MS0icP/Ea7N0uvhPin+80ELM3vZwmfMdMpLBZ7gn36hOtDV8sCAGcNNOAzlv6eoLJjzKVnAWo8LOdgnYVnnRCg1sNyDtYBXHZDgFjWQooFX2FlRVr+BTirk2Ai+AorG9ryLsB6CUoKUN/GzDohQM1zEHyFlQV1BSDA2jKSSD6qvpGeavmFIEAsSz/gGgAuRC1isBKZdoEfMKuQWixrEWX21AJPgCsJxhUGnnkGuJy2mwtCgsICNNxMmIbu39VziQsE40T4ORruw09/+aNVgfFu4kQ6x5huZ5VZNSD74mRl4otCBV4CwKVvBQKY4m2w7gVw9ZBiCeBivssPM+Dk8kHscY/OSwart/Tfaul9v/OjwEvgIcVbAHm2yX/A9HkqDID68ATwCgBw8/MVzrNnfJiuZ7xbuAtxhZu3AOJ1JpxeST9k784TmTruEvp3os3UbZfVE4Anq+8PAKYrbtMpNmdfiPUxvTys3mV/ynPlCJAALcRziiv0yw97SZIAqUACZPQXYMmmS0qADfpogzJDgLQwATJ6B/CyumJId9JUIAESIAGG0gaWvnmZyjaCVCABEiABBtwGijeCVCABEiABBhIVx7ClBGjYRxuWGgKkhQmQ0SuAl/XVQraTpgIJkAAJMIw2sPJckFSyEaQCCdBv9OAY6YebExNzCp2s1AsFPtzUbho8AMBNSgXWxA2uNPO0sA7hiXP39qyI1JzRKsiPVZgACZAACZBBgARIgATIIEACJEACZDSLfwAaXgKsblI4CgAAAABJRU5ErkJggg==",
    owner: "chime",
    genre: "Platformer",
    max: 1,
    tags: "platformer, singleplayer, kitchen, pickle",
    pub: true,
    play: true,
    file: "games/pickle-panic.html",
  },
  {
    id: "pickle-racers",
    name: "Pickle Racers!",
    descr:
      "Race against bots in a little car that matches your pickle, with your own pickle at the wheel. Grab item boxes for turbo, giant size, shields and pickle juice. Every level is a brand new track with faster bots, and every race you win pays 200 Picklecoins. There is no last level!",
    icon: "data:image/png;base64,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",
    thumb: "data:image/png;base64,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",
    owner: "chime",
    genre: "Racing",
    max: 1,
    tags: "racing, cars, 3d, singleplayer, bots, pickle, powerups",
    pub: true,
    play: true,
    file: "games/pickle-racers.html",
  },
  {
    id: "pickle-hungry",
    name: "Pickle Hungry",
    descr:
      "You are a pickle on a giant table and the humans are hungry! Shoot them with your pickle jar gun. Two pickles take one down, and every human you pickle pays 20 Picklecoins. Switch between third and first person any time.",
    icon: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAIAAABMXPacAAAFHElEQVR4nO2bT2gcVRzHf2mHnlK6EBXaQwqFHmoCUqRFDEoQW0IOrX8OQoIk6cFLD90Keij0VJtLIVk8lNJDaw67FJHa9LDEVqQqUUgPuRjviVJBDKRk8SDU9TDN82VnZ/Lmzdv3ncx+P6eZN+837+3v+37v707P5m8/CsERNJtNdB26GgoAJhChAEgYAWACBgCWoEkFoATCLggKxwAwnAWBCRgAWDgGgOEsCAwjAAzHADCcBYHhOgAMxwAwnAWB4W4oGI4BYDgLAsMIALMHXYFuhxEAhgKA4SAMhhEAhgsxMNyKAMPNODAcA8BwIQaGEQCGYwAYzoLAMALA8G8pYHruXHgNXYeuhtNQMBQADAUAE6ArsPu4cvdXdX35vZczvo0RkA7d+9FbCyhACtq6O6MGFAAMx4AU/PzV5yJyeOSiSlldmBWReu2G9TsZAWCCD64tqJunDx8lZD1warhtejdZbYjIscjuTRYf5qULOlu/tO2+Lo9mfwLVRURkc/meSElP+fuz6yLSWxlrydko1xpSO/j9l3YF4QVodf0WwxdfF0HKsOeFDf22tzLWKNca5drCNxWV2CjX4mz//atkUgpSAN31J8/sbXm6dP+Z4GTYf/ydls5E6RF1em9lbHP53la2dAUFejEbK7+ks85gpbwfdb2ermSYH532XMMWq31f/5CQWbV3zep3k1Iws6DQ+yfP7I3zvkLlieup8kBcR2QCQADlfXOT/GtgjW8BLLwfEppMrNq3tXzChRgYrwJYN/+QQgaBPwEc9uBF0sB3F2Td/J2Y5xBPCzHnE5iJ1drc4dZdgY7yz7tvhhenv11WiUsXPsz4Wq8R4KT9FiwIgri9wCjmOdtY1ds/rU6ti8j47T6Lp6WBQZc1NEeLgLS20fw+IiDcz3HYcou0LkOuA8IGrl+YPy0MXIiBoQBgKACYjguQMAKr6U3beU7y08KMw4wAMLATsZC4OX7C04k//nx+cULOP+4zKb1zv2tw8oi6Xhy/ZVEW/lA+C0NvDN+UJ//fbz5pn69fROSjtUNOCn3w9nERKQ0MDlXPbatM9VyoQSp2twAmrKw9/9POzf4RVxo4BCZA8jaDec5Tb51OsK188bG6Xllb+OTxqy0Zrp14ZccKxLE4fksPAovmL/AIqE6tJ2tgvgxWvi5PzmStljF2TteBzYKU36tT63FbESp9x0DRW7p+rYuxL9L88wAyAkK3hl6Oa+kmfVQUPRpCDa6fr1rWssPg1wHjt/viFmLm3o/rdvRoyCd5mQXZtXQdpUH+na7TcQHmR6fP1i8t3X/m7SSrPDkTHZCPvv+iuFsKOMTLiVjMcZgTHn73IJo40D/S9mn0EE28naPFWOHHAG98uj9pxYAiL2OAOXMHX5Ktf03Pj27zqd0XMli6KALyiQ8Bws8rwjbrhK3mP+3qhUAYAWC8CuAkCBxGUh7wJIDzj7yK0f+I/xOxjCsy1fxTFQr8smxH/HVBDtus57/ldhSvY0CogXUnHhoWyfvCWRAc3wJYB0Ehm79AIsBCgyKtvFrA7AWpPerSgZ4dM288bUpBvS/AMSBVZ1JU7wt2EDbUoMDeF86C4Pj6RiyORZflYs+27KwYAWAoABgKAIYCgKEAYCgAGAoABvaNmLlV/muYxYoRAIYCgKEAYCgAGAoAhgKAoQBgKAAYCgCGJ2I8EetuKAAY8Ed6c0NX26bbBfhuhBEAhgKAoQBgKACYXXAiVmwrRgAYCgCGAoD5D1oXI0+VjNIJAAAAAElFTkSuQmCC",
    thumb: "data:image/png;base64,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",
    owner: "chime",
    genre: "Shooter",
    max: 1,
    tags: "shooter, 3d, singleplayer, survival, first person, third person, pickle",
    pub: true,
    play: true,
    file: "games/pickle-hungry.html",
  },
];

const GDEF_BG = "linear-gradient(#7ec8f0 55%,#3cb35a 55%)";

let GAMES = GSEED.map((g) => ({ ...g })),
  GLOCAL = false,
  GLP = null,
  GLAST = 0,
  GDRAFT = null;

const safeImg = (s) =>
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(s || "") ? s : "";

const gameById = (id) => GAMES.find((g) => g.id === id);

const gmap = (r) => ({
  id: r.id,
  name: r.name || r.id,
  descr: r.descr || "",
  icon: r.icon || "",
  thumb: r.thumb || "",
  owner: r.owner || "owen",
  genre: r.genre || "",
  max: +r.max_players || 0,
  tags: r.tags || "",
  pub: r.is_public !== false,
  play: r.play_enabled !== false,
  by: r.updated_by || "",
});

function loadGames(force) {
  if (GLP && !force) return GLP;
  return (GLP = (async () => {
    GLAST = Date.now();
    const m = {};
    GSEED.forEach((g) => (m[g.id] = { ...g }));
    if (typeof window.BOUNDED_SERVER === "string") {
      const r = await sb.from("games").select("*");
      if (r.error) {
        GLP = null;
        return false;
      }
      GLOCAL = false;
      (r.data || []).forEach((row) => (m[row.id] = { ...(m[row.id] || {}), ...gmap(row) }));
    } else {
      GLOCAL = true;
      Object.entries(J("bv_games", {})).forEach(
        ([id, g]) => (m[id] = { ...(m[id] || {}), ...g, id }),
      );
    }
    GAMES = Object.values(m);
    return true;
  })());
}

const gSig = () => JSON.stringify(GAMES);

async function refreshGames(cb) {
  if (Date.now() - GLAST < 15000) return;
  const s = gSig();
  await loadGames(true);
  if (gSig() !== s && cb) cb();
}

const gThumbCSS = (g) => {
  const t = safeImg(g.thumb);
  return t ? `background:var(--tile) url(${t}) center/cover` : `background:${GDEF_BG}`;
};

const gIcon = (g, cls) => {
  const i = safeImg(g.icon);
  return `<div class="${cls}" ${i ? `style="background-image:url(${i})"` : ""}>${i ? "" : esc((g.name || "?")[0].toUpperCase())}</div>`;
};

function renderGameGrid(cur) {
  const st = isStaff(cur),
    L = GAMES.filter((g) => g.pub || st);
  $("expGrid").innerHTML = L.length
    ? L.map(
        (g) =>
          `<div class="gcard" data-go2="game-${esc(g.id)}"><div class="tile" style="${gThumbCSS(g)}">${safeImg(g.thumb) ? "" : esc(g.name)}</div><div class="gnm">${gIcon(g, "gic")}<b>${esc(g.name)}</b>${g.pub ? "" : ' <span class="pill" style="background:#b7791f">Private</span>'}</div><div class="muted" style="font-size:.85rem;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(g.descr || "")}</div></div>`,
      ).join("")
    : '<p class="muted">No games yet.</p>';
  refreshGames(() => {
    if (location.hash.slice(1) === "home") {
      const c = users()[session()];
      if (c) renderGameGrid(c);
    }
  });
}

function renderGame(id) {
  const u = users()[session()],
    g = gameById(id);
  if (!g || (!g.pub && !isStaff(u))) return go("home");
  document.title = g.name + " · Pickled";
  const t = safeImg(g.thumb);
  $("gpHero").style.cssText = gThumbCSS(g);
  $("gpHero").textContent = t ? "" : g.name;
  const ic = safeImg(g.icon);
  $("gpIc").style.backgroundImage = ic ? `url(${ic})` : "";
  $("gpIc").textContent = ic ? "" : (g.name || "?")[0].toUpperCase();
  $("gpName").textContent = g.name;
  const ow = users()[String(g.owner).toLowerCase()];
  $("gpBy").textContent = ow ? ow.name : g.owner;
  $("gpBy").dataset.go = ow ? ow.name : "";
  $("gpPriv").classList.toggle("hidden", g.pub);
  $("gpDesc").textContent = g.descr || "No description yet.";
  $("gpTags").innerHTML = (g.tags || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((x) => `<span>${esc(x)}</span>`)
    .join("");
  $("gpMeta").innerHTML =
    `<span>Genre<b>${esc(g.genre || "None")}</b></span><span>Max players<b>${g.max ? g.max : "No limit"}</b></span>`;
  const playable = g.id === "hangout" || !!g.file,
    can = playable && (g.play || isStaff(u));
  const P = $("gpPlay");
  P.disabled = !can;
  P.textContent = !playable
    ? "Coming soon"
    : !g.play
      ? isStaff(u)
        ? "Play"
        : "Unavailable"
      : "Play";
  P.onclick = () => {
    if (can) go(g.file ? "play-" + g.id : "world");
  };
  const E = $("gpEdit");
  E.classList.toggle("hidden", !isStaff(u));
  E.onclick = () => {
    CPANE = "games";
    openGEd(g.id);
    go("create");
  };
  refreshGames(() => {
    if (location.hash.slice(1) === "game-" + id) renderGame(id);
  });
}

let PLAYING = null;

function renderPlay(id) {
  const g = gameById(id);
  $("gfTitle").textContent = g.name;
  $("gfBack").onclick = () => go("game-" + id);
  if (PLAYING !== id) {
    PLAYING = id;
    $("gfFrame").src = g.file;
  }
}

const ppOwned = () => {
  const u = users()[session()];
  return ((u && u.owned) || []).filter((id) => /^pp-/.test(id)).map((id) => id.slice(3));
};

function ppSend(msg) {
  const f = $("gfFrame");
  if (!PLAYING || !f || !f.contentWindow) return;
  f.contentWindow.postMessage({ pp: 1, ...msg }, "*");
}

// What the player has equipped on their site avatar: the skin id (Pickle Panic's
// own id, or "classic" for none) and the face painted to a PNG data URL.
function ppLook() {
  const u = users()[session()],
    a = av(u && u.avatar);
  let face = "";
  try {
    face = faceCanvas(a).toDataURL();
  } catch (e) {}
  // Prefer the catalog skin colour (handles "rainbow" and any future specials).
  let color = a.torso || "#6a9a3a";
  if (a.skin && typeof ITEM !== "undefined" && ITEM[a.skin] && ITEM[a.skin].color) {
    color = ITEM[a.skin].color;
  }
  return {
    equipped: /^pp-/.test(a.skin || "") ? a.skin.slice(3) : "classic",
    face,
    color,
  };
}

const ppState = () =>
  ppSend({ type: "state", coins: +BONDS || 0, owned: ppOwned(), ...ppLook() });

window.addEventListener("message", async (e) => {
  const f = $("gfFrame");
  if (!PLAYING || !f || e.source !== f.contentWindow) return;
  const d = e.data;
  if (!d || d.pp !== 1) return;
  const g = gameById(PLAYING);
  if (!g || !g.file) return;
  if (d.type === "hello") {
    await refreshData();
    ppState();
  } else if (d.type === "openCatalog") {
    const it = ITEM["pp-" + d.skin];
    if (it) go("item-" + it.n);
  } else if (d.type === "equip") {
    // Equipping a skin inside the game equips it on the site avatar too.
    const all = users(),
      u = all[session()];
    if (!u) return;
    const c = av(u.avatar),
      id = String(d.skin || "classic"),
      it = ITEM["pp-" + id];
    if (id === "classic") {
      c.skin = "";
      c.torso = DEF.torso;
      c.legL = DEF.legL;
      c.legR = DEF.legR;
    } else if (it && owned(u, it.id)) {
      c.skin = it.id;
      applySkinColors(c, it.color);
    } else return ppState();
    u.avatar = c;
    SNAP.clear();
    saveUsers(all);
    pfp($("mePfp"), u.name);
    ppState();
  } else if (d.type === "reward") {
    const r = await sb.rpc("game_reward", { p_game: g.id, p_level: Math.trunc(+d.level) });
    if (r.error) return ppSend({ type: "reward-result", id: d.id, error: niceErr(r.error) });
    await refreshData();
    await loadEco();
    ppSend({ type: "reward-result", id: d.id, paid: +r.data || 0, coins: +BONDS || 0 });
    ppState();
  }
});

function stopPlay() {
  if (!PLAYING) return;
  PLAYING = null;
  $("gfFrame").src = "about:blank";
}

function renderGames() {
  const u = users()[session()];
  if (!isStaff(u)) return;
  $("gLoc").classList.toggle("hidden", !GLOCAL);
  $("gList").classList.toggle("hidden", !!GDRAFT);
  $("gEd").classList.toggle("hidden", !GDRAFT);
  if (GDRAFT) return;
  $("gList").innerHTML =
    '<div class="lb" style="font-weight:700;margin:0">All games</div><div class="plist">' +
    GAMES.map(
      (g) =>
        `<div class="prow" style="cursor:default"><div class="gthumb" style="${gThumbCSS(g)}"></div><div class="pn"><b>${esc(g.name)}</b><span class="muted">by ${esc(g.owner)} · ${g.pub ? "Public" : "Private"}${g.play ? "" : " · Play off"}</span></div><button class="ghost" data-gedit="${esc(g.id)}">Edit</button></div>`,
    ).join("") +
    "</div>";
}

function gPrev() {
  const t = safeImg(GDRAFT.thumb),
    i = safeImg(GDRAFT.icon);
  $("gThPrev").style.backgroundImage = t ? `url(${t})` : "";
  $("gThPrev").textContent = t ? "" : "No thumbnail";
  $("gIcPrev").style.backgroundImage = i ? `url(${i})` : "";
  $("gIcPrev").textContent = i ? "" : "No icon";
}

function openGEd(id) {
  const g = gameById(id);
  if (!g) return;
  GDRAFT = { ...g };
  $("gEdT").textContent = "Edit " + g.name;
  $("gName").value = g.name;
  $("gDesc").value = g.descr;
  $("gOwner").value = g.owner;
  $("gGenre").value = g.genre;
  $("gMax").value = g.max || 0;
  $("gTags").value = g.tags;
  $("gPub").checked = g.pub;
  $("gPlay").checked = g.play;
  $("gThFile").value = "";
  $("gIcFile").value = "";
  msg("gMsg", "");
  gPrev();
  renderGames();
}

function imgToData(file, w, h, type) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error("Couldn't read that file."));
    rd.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error("That file is not a readable image."));
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const x = c.getContext("2d"),
          k = Math.max(w / im.width, h / im.height);
        x.drawImage(
          im,
          (w - im.width * k) / 2,
          (h - im.height * k) / 2,
          im.width * k,
          im.height * k,
        );
        res(c.toDataURL(type, 0.85));
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
}

$("gList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-gedit]");
  if (b) openGEd(b.dataset.gedit);
});

$("gThFile").onchange = async () => {
  const f = $("gThFile").files[0];
  if (!f || !GDRAFT) return;
  try {
    GDRAFT.thumb = await imgToData(f, 640, 360, "image/jpeg");
    msg("gMsg", "");
    gPrev();
  } catch (e) {
    msg("gMsg", e.message);
  }
};

$("gIcFile").onchange = async () => {
  const f = $("gIcFile").files[0];
  if (!f || !GDRAFT) return;
  try {
    GDRAFT.icon = await imgToData(f, 256, 256, "image/png");
    msg("gMsg", "");
    gPrev();
  } catch (e) {
    msg("gMsg", e.message);
  }
};

$("gThClr").onclick = () => {
  if (!GDRAFT) return;
  GDRAFT.thumb = "";
  $("gThFile").value = "";
  gPrev();
};

$("gIcClr").onclick = () => {
  if (!GDRAFT) return;
  GDRAFT.icon = "";
  $("gIcFile").value = "";
  gPrev();
};

$("gCancel").onclick = () => {
  GDRAFT = null;
  renderGames();
};

async function saveGame(g) {
  const me = users()[session()];
  if (!isStaff(me)) return false;
  g.by = me.name;
  if (!GLOCAL) {
    const r = await sb.from("games").upsert({
      id: g.id,
      name: g.name,
      descr: g.descr,
      icon: g.icon,
      thumb: g.thumb,
      owner: g.owner,
      genre: g.genre,
      max_players: g.max,
      tags: g.tags,
      is_public: g.pub,
      play_enabled: g.play,
      updated_by: me.name,
      updated_at: new Date().toISOString(),
    });
    if (r.error) {
      msg("gMsg", "Couldn't save: " + r.error.message);
      return false;
    }
  } else {
    const o = J("bv_games", {});
    o[g.id] = g;
    store.set("bv_games", JSON.stringify(o));
  }
  await loadGames(true);
  return true;
}

$("gSave").onclick = async () => {
  const me = users()[session()];
  if (!isStaff(me) || !GDRAFT) return;
  const name = $("gName").value.trim();
  if (!name) return msg("gMsg", "Give the game a name.");
  const ow = users()[$("gOwner").value.trim().toLowerCase()];
  if (!ow) return msg("gMsg", "That owner username doesn't exist.");
  const g = {
    ...GDRAFT,
    name: name.slice(0, 40),
    descr: $("gDesc").value.trim().slice(0, 1000),
    owner: ow.name,
    genre: $("gGenre").value.trim().slice(0, 24),
    max: Math.min(500, Math.max(0, parseInt($("gMax").value) || 0)),
    tags: $("gTags").value.trim().slice(0, 80),
    pub: $("gPub").checked,
    play: $("gPlay").checked,
  };
  const B = $("gSave");
  B.disabled = true;
  msg("gMsg", "Saving…", 1);
  try {
    if (await saveGame(g)) {
      toast("Game saved");
      GDRAFT = null;
      msg("gMsg", "");
      renderGames();
    }
  } finally {
    B.disabled = false;
  }
};

let MID = null,
  MQ = 0;

const loadImg = (src) =>
  new Promise((res) => {
    const im = new Image();
    im.onload = im.onerror = () => res(im);
    im.src = src;
  });

async function loadOv() {
  if (typeof window.BOUNDED_SERVER !== "string") {
    OVLOCAL = true;
    OV = J("bv_items", {});
    return;
  }
  const r = await sb.from("item_overrides").select("*");
  if (r.error) return;
  OVLOCAL = false;
  OV = {};
  (r.data || []).forEach((row) => {
    const o = {};
    if (row.name != null) o.name = row.name;
    if (row.descr != null) o.desc = row.descr;
    if (row.price != null) o.price = row.price;
    if (row.type != null) o.type = row.type;
    if (row.hidden) o.hidden = true;
    if (row.owner != null) o.by = row.owner;
    if (row.look) {
      try {
        o.look = JSON.parse(row.look);
      } catch (error) {}
    }
    OV[row.id] = o;
  });
}

async function applyLooks() {
  const jobs = [];
  for (const k in FACES) {
    if (k[0] === "_") continue;
    const F = FACES[k],
      o = OV[k] || {};
    if (F.__n === undefined) {
      F.__n = F.name;
      F.__b = F.by;
      F.__im = FIMG[k];
    }
    F.name = o.name || F.__n;
    if (F.up) F.by = String(o.by || F.__b || "owen").toLowerCase();
    if (!F.draw) {
      if (o.look && o.look.img) {
        F.img = o.look.img;
        jobs.push(
          loadImg(o.look.img).then((im) => {
            FIMG[k] = im;
          }),
        );
      } else if (F.__im) FIMG[k] = F.__im;
    }
  }
  for (const k in ACCDEF) {
    if (k[0] === "_") continue;
    const D = ACCDEF[k],
      o = OV[k] || {};
    if (D.__n === undefined) {
      D.__n = D.name;
      D.__b = D.by;
      D.__p = D.p;
    }
    D.name = o.name || D.__n;
    D.by = String(o.by || D.__b || "owen").toLowerCase();
    D.p = o.look && o.look.p ? normP(o.look.p) : D.__p;
  }
  await Promise.all(jobs);
  for (const k in FACETEX) delete FACETEX[k];
  for (const k in HTEX) delete HTEX[k];
  SNAP.clear();
  ATH.clear();
}

async function saveOv(id, o) {
  const me = users()[session()];
  if (!isStaff(me)) return false;
  if (!OVLOCAL) {
    const r = await sb.from("item_overrides").upsert({
      id,
      name: o.name,
      descr: o.desc,
      price: o.price,
      type: o.type,
      hidden: !!o.hidden,
      owner: o.by,
      look: o.look ? JSON.stringify(o.look) : null,
      updated_by: me.name,
      updated_at: new Date().toISOString(),
    });
    if (r.error) {
      msg("miMsg", "Couldn't save: " + r.error.message);
      return false;
    }
  } else {
    const l = J("bv_items", {});
    l[id] = o;
    store.set("bv_items", JSON.stringify(l));
  }
  await loadFaces(true);
  return true;
}

async function delOv(id) {
  const me = users()[session()];
  if (!isStaff(me)) return false;
  if (!OVLOCAL) {
    const r = await sb.from("item_overrides").delete().eq("id", id);
    if (r.error) {
      msg("miMsg", "Couldn't reset: " + r.error.message);
      return false;
    }
  } else {
    const l = J("bv_items", {});
    delete l[id];
    store.set("bv_items", JSON.stringify(l));
  }
  await loadFaces(true);
  return true;
}

function renderMI() {
  const u = users()[session()];
  if (!isStaff(u)) return;
  $("iLoc").classList.toggle("hidden", !OVLOCAL);
  $("iList").classList.toggle("hidden", !!MID);
  $("iEd").classList.toggle("hidden", !MID);
  if (MID) return;
  const q = $("iSearch").value.trim().toLowerCase(),
    L = ITEMS.filter((i) => !q || i.name.toLowerCase().includes(q) || String(i.n) === q);
  $("iRows").innerHTML = L.length
    ? L.map(
        (i) =>
          `<div class="prow" style="cursor:default"><div class="gthumb" style="width:48px;height:48px;background:var(--tile) url(${thumb(i)}) center/cover"></div><div class="pn"><b>${esc(i.name)}</b><span class="muted">ID ${i.n} · ${esc(i.type)} · ${i.price ? i.price + " Picklecoins" : "Free"} · by ${esc(i.by || "chime")}${i.hidden ? " · Hidden" : ""}${OV[i.id] ? " · Edited" : ""}</span></div><button class="ghost" data-miedit="${esc(i.id)}">Edit</button></div>`,
      ).join("")
    : '<p class="muted">No items found.</p>';
}

$("iSearch").oninput = renderMI;

$("iRows").addEventListener("click", (e) => {
  const b = e.target.closest("[data-miedit]");
  if (b) openMI(b.dataset.miedit);
});

const MPL = () => ({
  part: $("miPart").value,
  s: $("miS").value / 100,
  f: $("miF").value / 10,
  u: $("miU").value / 10,
  sd: $("miSd").value / 10,
  ry: +$("miR").value,
});

function openMI(id) {
  const i = ITEM[id];
  if (!i) return;
  closeMI();
  const D = ACCDEF[id],
    F = FACES[id];
  MID = {
    id,
    face: i.cat === "faces" && !!F && !F.draw,
    acc: i.cat === "accessories" && !!D,
    orig: D ? { ...D.p } : null,
    p: D ? { ...D.p } : null,
    img: null,
    tmp: null,
    file: null,
  };
  $("miTitle").textContent = "Edit " + i.name;
  $("miName").value = i.name;
  $("miDesc").value = i.desc || "";
  $("miPrice").value = i.price || 0;
  $("miType").value = i.type || "";
  $("miOwner").value = i.by || "chime";
  $("miHide").checked = !!i.hidden;
  $("miFaceBox").classList.toggle("hidden", !MID.face);
  $("miAccBox").classList.toggle("hidden", !MID.acc);
  $("miFaceFile").value = "";
  msg("miMsg", "");
  $("miReset").classList.toggle("hidden", !OV[id]);
  if (MID.face) $("miFacePrev").src = thumb(i);
  if (MID.acc) {
    const p = D.p;
    $("miPart").value = p.part;
    $("miS").value = Math.round(p.s * 100);
    $("miF").value = Math.round(p.f * 10);
    $("miU").value = Math.round(p.u * 10);
    $("miSd").value = Math.round(p.sd * 10);
    $("miR").value = Math.round(p.ry);
    $("miAccPrev").src = accThumb(id, "item");
  }
  renderMI();
}

function closeMI() {
  if (!MID) return;
  if (MID.tmp) delete FACES[MID.tmp];
  if (MID.acc && ACCDEF[MID.id] && MID.orig) {
    ACCDEF[MID.id].p = MID.orig;
    ATH.clear();
    SNAP.clear();
  }
  MID = null;
}

["miPart", "miS", "miU", "miF", "miSd", "miR"].forEach((i) => {
  const f = () => {
    if (!MID || !MID.acc) return;
    const p = normP(MPL());
    MID.p = p;
    ACCDEF[MID.id].p = p;
    ATH.clear();
    SNAP.clear();
    $("miAccPrev").src = accThumb(MID.id, "item");
  };
  $(i).addEventListener("input", f);
  $(i).addEventListener("change", f);
});

function faceFromFile(f, fade, white) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error("Couldn't read that file."));
    rd.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error("That file is not a readable image."));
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
          if (white && r > 245 && g > 245 && b > 245) p[i + 3] = 0;
          else if (
            fade &&
            p[i + 3] > 0 &&
            Math.abs(r - g) < 6 &&
            Math.abs(g - b) < 6 &&
            r > 120 &&
            r < 225
          )
            p[i + 3] *= 0.3;
        }
        x.putImageData(d, 0, 0);
        res(c.toDataURL("image/png"));
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  });
}

async function miFace() {
  if (!MID || !MID.face) return;
  const f = $("miFaceFile").files[0];
  if (!f) return;
  try {
    const d = await faceFromFile(f, $("miFaceFade").checked, $("miFaceWhite").checked);
    if (d.length > 380000) return msg("miMsg", "That image is too large.");
    MID.img = d;
    msg("miMsg", "");
    if (MID.tmp) delete FACES[MID.tmp];
    MID.tmp = "__q" + ++MQ;
    FACES[MID.tmp] = { name: "Preview", img: d, hidden: true };
    FIMG[MID.tmp] = await loadImg(d);
    $("miFacePrev").src = snap({ ...RIG, face: MID.tmp }, "item");
  } catch (e) {
    msg("miMsg", e.message);
  }
}

$("miFaceFile").onchange = miFace;

$("miFaceFade").onchange = miFace;

$("miFaceWhite").onchange = miFace;

$("miCancel").onclick = () => {
  closeMI();
  renderMI();
};

$("miSave").onclick = async () => {
  const me = users()[session()];
  if (!isStaff(me) || !MID) return;
  const id = MID.id,
    i = ITEM[id];
  const name = $("miName").value.trim();
  if (!name) return msg("miMsg", "Give the item a name.");
  const oi = $("miOwner").value.trim().toLowerCase(),
    ow = oi === "chime" ? { name: "chime" } : users()[oi];
  if (!ow) return msg("miMsg", 'That owner doesn\'t exist. Use a real username.');
  let look = (OV[id] && OV[id].look) || null;
  if (MID.img) look = { ...(look || {}), img: MID.img };
  if (MID.acc && JSON.stringify(MID.p) !== JSON.stringify(MID.orig))
    look = { ...(look || {}), p: MID.p };
  const o = {
    name: name.slice(0, 30),
    desc: $("miDesc").value.trim().slice(0, 500),
    price: Math.max(0, Math.floor(+$("miPrice").value || 0)),
    type: $("miType").value.trim().slice(0, 20) || i.type,
    hidden: $("miHide").checked,
    by: ow.name.toLowerCase(),
    look,
  };
  const B = $("miSave");
  B.disabled = true;
  msg("miMsg", "Saving…", 1);
  try {
    if (await saveOv(id, o)) {
      toast("Item saved");
      if (MID && MID.tmp) delete FACES[MID.tmp];
      MID = null;
      msg("miMsg", "");
      renderMI();
    }
  } finally {
    B.disabled = false;
  }
};

$("miReset").onclick = () => {
  if (!MID) return;
  const id = MID.id;
  modal(
    "Reset this item?",
    '<p class="muted">Name, description, price, owner and look go back to the original for everyone.</p>',
    "Reset",
    () => {
      (async () => {
        if (await delOv(id)) {
          closeMI();
          toast("Item reset");
          renderMI();
        }
      })();
      return "";
    },
  );
};

$("iEdit").onclick = () => {
  if (curItem) {
    CPANE = "items";
    openMI(curItem.id);
    go("create");
  }
};
