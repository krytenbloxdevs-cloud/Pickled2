const gatePass = Promise.resolve(true);

let ACODES = [],
  ACCSEEN = null,
  ACCBUSY = false;

const accFmt = (c) => String(c).replace(/(.{4})(?=.)/g, "$1-");

function accBadge() {
  const n = ACODES.filter((a) => a.status === "pending").length;
  ["crBtn", "crOwn"].forEach((i) => {
    const e = $(i);
    if (e) e.dataset.n = n;
  });
}

function paintAcc() {
  const el = $("accList");
  if (!el) return;
  const lab = {
    pending: "Waiting. Send them this code",
    sent: "Sent, not used yet",
    used: "Used",
    revoked: "Revoked",
  };
  el.innerHTML = ACODES.length
    ? ACODES.map((a) => {
        const live = a.status === "pending" || a.status === "sent",
          id = esc(a.id);
        return `<div class="accrow ${a.status}"><div class="accmain"><b>${esc(a.label || "No name given")}</b><span class="muted">${lab[a.status] || a.status} · ${esc(fmt(a.created_at))}</span>${live ? `<code class="acccode">${accFmt(esc(a.code))}</code>` : ""}</div><div class="accbtns">${live ? `<button class="ghost" data-acc="copy" data-id="${id}">Copy</button>` : ""}${a.status === "pending" ? `<button class="primary" data-acc="sent" data-id="${id}" style="margin:0;width:auto;padding:8px 14px">Mark sent</button>` : ""}${a.status !== "revoked" ? `<button class="ghost" data-acc="revoke" data-id="${id}">Revoke</button>` : ""}<button class="ghost" data-acc="delete" data-id="${id}">Delete</button></div></div>`;
      }).join("")
    : '<p class="muted">No requests yet.</p>';
}

async function accPoll(force) {
  const me = users()[session()];
  if (!me || !isOwner(me) || ACCBUSY) return;
  ACCBUSY = true;
  try {
    const r = await sb.rpc("owner_list_access");
    if (r.error) {
      if (force) msg("accMsg", "Couldn't load codes: " + r.error.message);
      return;
    }
    ACODES = r.data || [];
    const ids = new Set(ACODES.filter((a) => a.status === "pending").map((a) => a.id));
    if (ACCSEEN === null) {
      if (ids.size)
        toast(
          ids.size === 1
            ? "1 person is waiting for an access code"
            : ids.size + " people are waiting for access codes",
        );
    } else {
      const fresh = [...ids].filter((i) => !ACCSEEN.has(i)).length;
      if (fresh)
        toast(
          fresh === 1 ? "New access request. Send them their code" : fresh + " new access requests",
        );
    }
    ACCSEEN = ids;
    accBadge();
    paintAcc();
  } finally {
    ACCBUSY = false;
  }
}

setInterval(accPoll, 15000);

setTimeout(accPoll, 4000);

$("accList").onclick = async (e) => {
  const b = e.target.closest("[data-acc]");
  if (!b) return;
  const id = b.dataset.id,
    a = ACODES.find((x) => x.id === id),
    act = b.dataset.acc;
  if (!a) return;
  if (act === "copy") {
    try {
      await navigator.clipboard.writeText(a.code);
      toast("Code copied");
    } catch (_) {
      toast("Select the code and copy it");
    }
    return;
  }
  const run = async () => {
    const r = await sb.rpc("owner_access_update", { p_id: id, p_action: act });
    if (r.error) return toast("Failed: " + r.error.message);
    ACCSEEN = null;
    await accPoll(true);
    if (act === "sent") toast("Marked as sent");
  };
  if (act === "revoke")
    return modal(
      "Revoke this code?",
      '<p class="muted">If it was already used, that device is locked out again.</p>',
      "Revoke",
      () => {
        run();
        return "";
      },
    );
  if (act === "delete")
    return modal(
      "Delete this entry?",
      '<p class="muted">This removes it from the list. If it was used, that device is locked out.</p>',
      "Delete",
      () => {
        run();
        return "";
      },
    );
  run();
};

$("accMake").onclick = async () => {
  msg("accMsg", "");
  const r = await sb.rpc("owner_make_code", { p_label: $("accName").value });
  if (r.error) return msg("accMsg", "Couldn't make a code: " + r.error.message);
  $("accName").value = "";
  try {
    await navigator.clipboard.writeText(r.data);
  } catch (_) {}
  ACCSEEN = null;
  await accPoll(true);
  msg("accMsg", "Code made and copied: " + accFmt(r.data), true);
};

preload().then(async () => {
  try {
    heroFill();
  } catch (e) {}
  await gatePass;
  init();
  heroAcc();
});
