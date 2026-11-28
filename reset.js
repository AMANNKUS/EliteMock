"use strict";
(async function () {
  const client = window.eliteMockClient;
  const form = document.getElementById("reset-form");
  const submit = document.getElementById("reset-submit");
  const status = document.getElementById("reset-message");
  const tell = (text) => { status.textContent = text; };
  if (!client) { tell(window.ELITEMOCK_CONFIG_ERROR || "Could not load Supabase."); return; }
  const { data: { session }, error } = await client.auth.getSession();
  if (error || !session) { tell("No valid recovery session found. Request a password-reset email from the sign-in page and open its link."); return; }
  submit.disabled = false;
  tell("Enter a new password. This link can only be used while your recovery session is valid.");
  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const newPassword = document.getElementById("new-password").value;
    if (newPassword.length < 12 ||
        !/[a-z]/.test(newPassword) ||
        !/[A-Z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)) {
      tell("Your new password needs at least 12 characters, upper- and lowercase letters, a number and a symbol.");
      return;
    }
    submit.disabled = true;
    const { error: updateError } = await client.auth.updateUser({ password: newPassword });
    if (updateError) { tell(updateError.message); submit.disabled = false; return; }
    tell("Password updated. You can now open your student dashboard.");
    const a = document.createElement("a"); a.href = "./dashboard.html"; a.className = "btn btn-primary"; a.textContent = "Go to dashboard";
    form.replaceWith(a);
  });
})();
