"use strict";
(async function () {
  const el = id => document.getElementById(id);
  const message = el("auth-message");
  const form = el("auth-form");
  const submit = el("auth-submit");
  const loginTab = el("tab-login");
  const registerTab = el("tab-register");
  const nameField = el("name-field");
  const nameInput = el("full-name");
  const password = el("password");
  const email = el("email");
  const forgot = el("forgot-password");
  const client = window.eliteMockClient;
  let mode = "login";
  const captchaBox = el("turnstile-box");
  const captchaStatus = el("turnstile-status");
  const turnstileSiteKey = window.ELITEMOCK_CONFIG?.turnstileSiteKey;
  let turnstileId = null;
  let captchaToken = null;

  function captchaOptions() {
    if (window.ELITEMOCK_CONFIG?.turnstileRequireToken && !captchaToken) {
      throw new Error("Please complete the security check before continuing.");
    }
    return captchaToken ? { captchaToken } : {};
  }

  function resetCaptcha() {
    captchaToken = null;
    if (window.turnstile && turnstileId !== null) {
      try {
        window.turnstile.reset(turnstileId);
        captchaStatus.textContent = "Complete the security check before your next request.";
      } catch (e) {
        console.warn("Turnstile reset was unavailable", e);
      }
    }
  }

  function setupCaptchaPreview() {
    if (!turnstileSiteKey) return;
    captchaBox.hidden = false;
    captchaStatus.textContent = "Loading Cloudflare security check…";
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      try {
        if (!window.turnstile?.render) throw new Error("Turnstile API was not loaded");
        turnstileId = window.turnstile.render("#turnstile-widget", {
          sitekey: turnstileSiteKey,
          theme: "auto",
          callback: (token) => {
            captchaToken = token;
            captchaStatus.textContent = "Security check complete.";
          },
          "expired-callback": () => {
            captchaToken = null;
            captchaStatus.textContent = "Security check expired. Complete it again.";
          },
          "error-callback": () => {
            captchaToken = null;
            captchaStatus.textContent = "Security check could not complete. Refresh and try again.";
          }
        });
        captchaStatus.textContent = "Complete the Cloudflare security check.";
      } catch (e) {
        console.error("Turnstile initialization problem", e);
        captchaStatus.textContent = "Cloudflare security preview could not load. Login remains available during setup.";
      }
    };
    script.onerror = () => {
      captchaStatus.textContent = "Security check is unavailable. Login remains available during setup.";
    };
    document.head.appendChild(script);
  }

  function tell(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("error", isError);
  }
  function setMode(next) {
    mode = next;
    loginTab.classList.toggle("is-active", next === "login");
    registerTab.classList.toggle("is-active", next === "register");
    loginTab.setAttribute("aria-pressed", String(next === "login"));
    registerTab.setAttribute("aria-pressed", String(next === "register"));
    nameField.hidden = next !== "register";
    nameInput.required = next === "register";
    password.autocomplete = next === "register" ? "new-password" : "current-password";
    // The stricter rule applies to NEW passwords, not existing student sign-ins.
    if (next === "register") {
      password.minLength = 12;
      password.placeholder = "12+ characters, mixed case, number and symbol";
    } else {
      password.removeAttribute("minlength");
      password.placeholder = "Enter your password";
    }
    el("password-hint").hidden = next !== "register";
    el("auth-heading").textContent = next === "register" ? "Create your account." : "Welcome back.";
    submit.textContent = next === "register" ? "Create account" : "Sign in";
    forgot.hidden = next !== "login";
    resetCaptcha();
    tell("");
  }

  if (!client) {
    tell(window.ELITEMOCK_CONFIG_ERROR || "Could not load Supabase. Check your internet connection.", true);
    submit.disabled = true;
    forgot.disabled = true;
    return;
  }

  loginTab.addEventListener("click", () => setMode("login"));
  registerTab.addEventListener("click", () => setMode("register"));
  setMode("login");

  try {
    const { data: { user } } = await client.auth.getUser();
    if (user) {
      location.replace("./dashboard.html");
      return;
    }
  } catch (_) { /* A network error will be shown when the user tries signing in. */ }

  setupCaptchaPreview();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    tell("");
    submit.disabled = true;
    const address = email.value.trim().toLowerCase();
    const secret = password.value;
    try {
      if (mode === "register") {
        const fullName = nameInput.value.trim().replace(/\s+/g, " ");
        if (fullName.length < 2) throw new Error("Please provide your full name.");
        if (secret.length < 12 ||
            !/[a-z]/.test(secret) ||
            !/[A-Z]/.test(secret) ||
            !/[0-9]/.test(secret) ||
            !/[^A-Za-z0-9]/.test(secret)) {
          throw new Error("Choose a password with at least 12 characters, upper- and lowercase letters, a number and a symbol.");
        }
        const { data, error } = await client.auth.signUp({
          email: address,
          password: secret,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: new URL("dashboard.html", location.href).href,
            ...captchaOptions()
          }
        });
        if (error) throw error;
        if (data.session) location.replace("./dashboard.html");
        else tell("Check your inbox for a confirmation link. If no email arrives, ask the site administrator to configure an email provider before public registration.");
      } else {
        const { error } = await client.auth.signInWithPassword({ email: address, password: secret, options: captchaOptions() });
        if (error) throw error;
        location.replace("./dashboard.html");
      }
    } catch (error) {
      tell(error.message || "Could not complete the request. Try again.", true);
    } finally {
      resetCaptcha();
      submit.disabled = false;
    }
  });

  forgot.addEventListener("click", async () => {
    if (!email.value.trim()) { tell("Enter your email address first, then select Forgot your password.", true); email.focus(); return; }
    forgot.disabled = true;
    tell("");
    try {
      const { error } = await client.auth.resetPasswordForEmail(email.value.trim().toLowerCase(), {
        redirectTo: new URL("reset.html", location.href).href,
        ...captchaOptions()
      });
      if (error) throw error;
      tell("If this account exists, a password-reset email has been requested. Check your inbox.");
    } catch (error) {
      tell(error.message || "Could not request a reset email.", true);
    } finally {
      resetCaptcha();
      forgot.disabled = false;
    }
  });
})();
