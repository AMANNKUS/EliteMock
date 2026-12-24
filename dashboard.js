"use strict";
(async function () {
  const client = window.eliteMockClient;
  const status = document.getElementById("dashboard-message");
  const list = document.getElementById("course-list");
  const signout = document.getElementById("signout");
  const tell = (message) => { status.textContent = message; };
  if (!client) {
    tell(window.ELITEMOCK_CONFIG_ERROR || "Supabase configuration missing.");
    list.textContent = "Account setup is not complete.";
    signout.disabled = true;
    return;
  }

  signout.addEventListener("click", async () => {
    signout.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) { tell(error.message); signout.disabled = false; return; }
    location.replace("./auth.html");
  });
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) { location.replace("./auth.html"); return; }
  const profileResult = await client.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const name = profileResult.data?.full_name || user.user_metadata?.full_name || "student";
  document.getElementById("welcome").textContent = `Welcome, ${name}.`;
  document.getElementById("student-email").textContent = user.email || "";
  if (profileResult.error) tell("Signed in, but profile name could not be loaded.");


  // Server-controlled launch mode; closed on any configuration error.
  let checkoutMode = "closed";
  try {
    const { data: modeData, error: modeError } =
      await client.functions.invoke("elite-payment-mode", { body: {} });
    if (!modeError && ["test","live","closed"].includes(modeData?.mode)) {
      checkoutMode = modeData.mode;
    }
  } catch { checkoutMode = "closed"; }

  const banner = document.getElementById("payment-banner-description");
  if (banner) {
    banner.textContent = checkoutMode === "test"
      ? "TEST payments only — no real charges. General Paper and Medical Nursing require separate TEST checkouts."
      : checkoutMode === "live"
      ? "General Paper includes 3 sets of 175 questions (525 total). One GH₵15 purchase grants access to General Paper only. Other courses require separate purchases."
      : "New purchases are temporarily unavailable. Existing LIVE course access is unaffected. General Paper has 3 published sets.";
  }
  if (checkoutMode === "closed") {
    tell("New checkout is not available yet. Course access can still be viewed below.");
  }

  async function confirmCallback() {
    const params = new URLSearchParams(location.search);
    const reference = params.get("reference") || params.get("trxref");
    if (!reference) return;
    if (/^EMLIVE-[0-9a-f-]{36}$/i.test(reference)) {
      location.replace("./live-return.html?reference=" + encodeURIComponent(reference));
      return;
    }
    if (!/^EMTEST-[0-9a-f-]{36}$/i.test(reference)) return;
    history.replaceState({}, "", "./dashboard.html");
    tell("Checking your TEST payment with Paystack…");
    const { data, error } = await client.functions.invoke("elite-checkout", { body: { action: "confirm", reference } });
    if (error) {
      tell("Payment verification is not yet available. Your order has not been unlocked. Please contact support if needed.");
      return;
    }
    tell(data?.paid ? "Test payment verified. Your TEST access has been recorded." : "Payment is not confirmed yet. If checkout is still pending, complete it and return here.");
  }
  await confirmCallback();
  await refreshCourses();

  async function refreshCourses() {
    const [{ data: courses, error: coursesError }, { data: grants, error: grantsError }] = await Promise.all([
      client.from("courses").select("id,title,description,status").order("sort_order"),
      client.from("entitlements").select("course_id,starts_at,expires_at,payment_mode")
    ]);
    list.replaceChildren();
    if (coursesError || grantsError) {
      tell(`Could not load your purchases: ${coursesError?.message || grantsError?.message}`);
      return;
    }
    if (!courses?.length) { list.textContent = "No courses are listed yet."; return; }
    const current = new Date();
    for (const course of courses) {
      const item = document.createElement("article");
      item.className = "dashboard-course";
      const heading = document.createElement("h3");
      heading.textContent = course.title;
      const description = document.createElement("p");
      description.textContent = course.description || "";
      const note = document.createElement("span");
      note.className = "course-badge";
      const entitlement = (grants || []).find(g =>
        g.course_id === course.id &&
        (!g.starts_at || new Date(g.starts_at) <= current) &&
        (!g.expires_at || new Date(g.expires_at) > current) &&
        (g.payment_mode === "live" || (g.payment_mode === "test" && checkoutMode === "test"))
      );
      if (entitlement?.payment_mode === "test") {
        note.textContent = course.id === "general-paper"
          ? "TEST access confirmed — all 3 General Paper sets ready (175 questions each)"
          : "TEST access recorded";
      } else if (entitlement?.payment_mode === "live") {
        note.textContent = course.id === "general-paper" ? "General Paper paid access — all 3 sets ready (525 questions)" : "Paid access recorded";
      } else {
        note.textContent = course.id === "general-paper" ? "General Paper locked — separate course purchase required" : "Locked — separate course purchase required (coming soon)";
      }
      if (course.id === "medical-nursing" && checkoutMode === "test") {
        note.textContent = entitlement?.payment_mode === "test"
          ? "TEST access confirmed — Sets 1–3 ready (541 questions)"
          : "Sets 1–3 ready (541 questions) — Medical Nursing TEST checkout required";
      }
      const surgicalTestAccess = course.id === "surgical-nursing" && checkoutMode === "test" && entitlement?.payment_mode === "test";
      if (surgicalTestAccess) note.textContent = "TEST access confirmed — Set 1 ready (181 questions)";
      item.append(heading, description, note);
      if (surgicalTestAccess) {
        const link = document.createElement("a");
        link.className = "btn btn-primary";
        link.href = "./general-paper.html?set=surgical-nursing-set-1";
        link.textContent = "Open Surgical Nursing Set 1";
        item.append(link);
      }
      if (course.id === "medical-nursing" && checkoutMode === "test" && entitlement?.payment_mode === "test") {
        for (const setNumber of [1, 2, 3]) {
          const link = document.createElement("a");
          link.className = "btn btn-primary";
          link.href = "./general-paper.html?set=medical-nursing-set-" + setNumber;
          link.textContent = "Open Medical Nursing Set " + setNumber;
          item.append(link);
        }
      }
      if (course.id === "general-paper" && entitlement?.payment_mode === "test") {
        const link = document.createElement("a");
        link.className = "btn btn-primary";
        link.href = "./general-paper-sets.html";
        link.textContent = "View General Paper TEST Sets";
        item.append(link);
      }
      if (course.id === "general-paper" && entitlement?.payment_mode === "live") {
        const link = document.createElement("a");
        link.className = "btn btn-primary";
        link.href = "./general-paper-sets.html";
        link.textContent = "View General Paper Sets";
        item.append(link);
      }
      const canStartCheckout = checkoutMode === "test"
        ? course.id === "general-paper" || course.id === "medical-nursing"
        : checkoutMode === "live" && course.id === "general-paper";
      if (canStartCheckout && !entitlement) {
        const isLive = checkoutMode === "live";
        const price = document.createElement("p");
        price.textContent = isLive
          ? "GH₵15.00 — one purchase covers all 3 General Paper sets"
          : "GH₵15.00 TEST checkout · no real payment";
        item.append(price);

        // Avoid repeat charges for recent pending real-money transactions.
        let pendingLive = null;
        if (isLive) {
          const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
          const { data: pending, error: pendingError } = await client.from("elitemock_orders")
            .select("paystack_reference,created_at")
            .eq("course_id", "general-paper")
            .eq("payment_mode", "live")
            .eq("status", "pending")
            .gte("created_at", cutoff)
            .order("created_at", { ascending: false })
            .limit(1);
          if (pendingError) {
            const warning = document.createElement("p");
            warning.textContent = "Unable to check pending payments. Please refresh later or contact support before paying.";
            item.append(warning);
            list.append(item);
            continue;
          }
          pendingLive = pending?.[0] || null;
        }
        if (pendingLive) {
          const warning = document.createElement("p");
          warning.textContent = "You have a pending Paystack payment. Verify it before paying again.";
          const check = document.createElement("a");
          check.className = "btn btn-secondary";
          check.textContent = "Check pending payment";
          check.href = "./live-return.html?reference=" + encodeURIComponent(pendingLive.paystack_reference);
          item.append(warning,check);
        } else {
          const pay = document.createElement("button");
          pay.type = "button";
          pay.className = "btn btn-primary";
          pay.textContent = isLive ? "Pay GH₵15 for General Paper" : `Simulate GH₵15 payment for ${course.title}`;
          pay.addEventListener("click", async () => {
            pay.disabled = true;
            tell(isLive ? "Preparing secure Paystack checkout…" : "Preparing secure TEST checkout…");
            const functionName = isLive ? "elite-live-checkout" : "elite-checkout";
            const { data, error } = await client.functions.invoke(functionName, {
              body: { action: "start", course_id: course.id }
            });
            if (error || !data?.authorization_url) {
              tell("Unable to create checkout. Please try later or contact support. " + (data?.error || ""));
              pay.disabled = false;
              return;
            }
            try {
              const url = new URL(data.authorization_url);
              if (url.protocol !== "https:" ||
                  !(url.hostname === "checkout.paystack.com" || url.hostname.endsWith(".checkout.paystack.com"))) {
                tell("Unexpected checkout URL. Payment cancelled for safety.");
                pay.disabled = false;
                return;
              }
              location.assign(url.href);
            } catch {
              tell("Invalid checkout address. Payment cancelled for safety.");
              pay.disabled = false;
            }
          });
          item.append(pay);
        }
      }
      list.append(item);
    }
  }
})();
