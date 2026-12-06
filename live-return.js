"use strict";
(async function () {
  const message = document.getElementById("live-payment-message");
  const tell = text => { message.textContent = text; };
  const client = window.eliteMockClient;
  if (!client) { tell("Student account service is unavailable. Return to the dashboard."); return; }
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) {
    tell("Sign in to the account that initiated this payment, then return to this page.");
    return;
  }
  const query = new URLSearchParams(location.search);
  const reference = query.get("reference") || query.get("trxref") || "";
  history.replaceState({}, "", "./live-return.html");
  if (!/^EMLIVE-[0-9a-f-]{36}$/.test(reference)) {
    tell("No valid EliteMock live payment reference was provided. Check your dashboard or contact support.");
    return;
  }
  try {
    const { data, error } = await client.functions.invoke("elite-live-checkout", {
      body: { action: "confirm", reference }
    });
    if (error) throw error;
    if (data?.paid === true) {
      tell("Payment verified. Your General Paper access has been activated. Open your dashboard.");
    } else {
      tell("Payment has not yet been confirmed. If money was deducted, do not pay again; contact support with your Paystack transaction reference.");
    }
  } catch {
    tell("Unable to verify payment right now. Do not pay again. Check the dashboard or contact support.");
  }
})();