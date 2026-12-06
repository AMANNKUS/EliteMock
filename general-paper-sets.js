"use strict";
(async function () {
  const client = window.eliteMockClient;
  const message = document.getElementById("sets-message");
  const list = document.getElementById("sets-list");
  const info = text => { message.textContent = text; };
  if (!client) { info("Account service unavailable."); return; }
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) { location.replace("./auth.html"); return; }
  const [{ data: grants, error: grantError }, { data: sets, error: setsError }] = await Promise.all([
    client.from("entitlements").select("payment_mode,starts_at,expires_at")
      .eq("course_id", "general-paper"),
    client.from("elitemock_exam_sets").select("id,set_number,title,status")
      .eq("course_id","general-paper").order("set_number")
  ]);
  if (grantError || setsError) {
    info("Unable to check access and practice sets. Please return to the dashboard.");
    return;
  }
  const now = Date.now();
  const activeGrants = (grants || []).filter(g =>
    Date.parse(g.starts_at) <= now &&
    (!g.expires_at || Date.parse(g.expires_at) > now)
  );
  const mode = activeGrants.some(g => g.payment_mode === "live")
    ? "live"
    : activeGrants.some(g => g.payment_mode === "test") ? "test" : null;
  const hasAccess = mode !== null;
  info(hasAccess
    ? "Your General Paper " + (mode === "test" ? "TEST " : "") + "access is confirmed. Select an available practice set."
    : "General Paper access is locked. A separate course purchase is required. Real payments are not open yet.");
  list.replaceChildren();
  for (const examSet of sets || []) {
    const card = document.createElement("article");
    card.className = "dashboard-course";
    const title = document.createElement("h3");
    title.textContent = "Set " + examSet.set_number;
    const description = document.createElement("p");
    description.textContent = examSet.status === "published"
      ? "175 approved General Paper multiple-choice questions."
      : "A different set of General Paper practice questions is being prepared.";
    const state = document.createElement("span");
    state.className = "course-badge";
    const isPublished = examSet.status === "published";
    state.textContent = !isPublished ? "In preparation" :
      hasAccess ? "Ready to practise" : "Locked — requires General Paper purchase";
    card.append(title,description,state);
    if (isPublished && hasAccess) {
      const open = document.createElement("a");
      open.href = (mode === "test" ? "./general-paper.html?set=" : "./general-paper-live.html?set=") +
        encodeURIComponent(examSet.id);
      open.className = "btn btn-primary";
      open.textContent = "Open Set " + examSet.set_number;
      card.append(open);
    }
    list.append(card);
  }
  if (!sets?.length) info("No published General Paper sets are listed yet.");
})();