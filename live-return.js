"use strict";
(async function () {
  const message = document.getElementById("live-payment-message");
  const referenceEl = document.getElementById("live-payment-reference");
  const retryBtn = document.getElementById("live-payment-retry");
  const tell = text => { message.textContent = text; };
  const client = window.eliteMockClient;
  const params = new URLSearchParams(location.search);
  const reference = params.get("reference") || params.get("trxref") || "";

  if (!/^EMLIVE-[0-9a-f-]{36}$/i.test(reference)) {
    tell("No valid EliteMock payment reference was provided. Check your student dashboard.");
    return;
  }
  referenceEl.textContent = "Payment reference: " + reference;
  referenceEl.hidden = false;
  if (!client) {
    tell("The student account service is temporarily unavailable. Do not pay again.");
    return;
  }
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) {
    tell("Sign in to the same student account that started this payment, then reopen this page to verify your payment. Do not pay again.");
    return;
  }

  let working = false;
  async function checkPayment() {
    if (working) return;
    working = true;
    retryBtn.disabled = true;
    tell("Checking your payment directly with Paystack…");
    try {
      const { data, error } = await client.functions.invoke("elite-live-checkout", {
        body: { action: "confirm", reference }
      });
      if (error || data?.error) throw new Error("Verification service unavailable");
      if (data?.paid === true) {
        tell("Payment verified. Your General Paper access is active. Choose any of the three sets from your dashboard.");
        history.replaceState({}, "", "./live-return.html");
        retryBtn.hidden = true;
        referenceEl.hidden = true;
      } else {
        tell("Payment has not been confirmed yet. If money was deducted, do not pay again. You can check once more or contact support with your payment reference.");
        retryBtn.hidden = false;
      }
    } catch {
      tell("We could not verify this payment right now. Do not pay again. Retry later or contact support using your payment reference.");
      retryBtn.hidden = false;
    } finally {
      working = false;
      retryBtn.disabled = false;
    }
  }
  retryBtn.addEventListener("click", checkPayment);
  await checkPayment();
})();