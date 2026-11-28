window.ELITEMOCK_CONFIG = Object.freeze({
  supabaseUrl: "https://xfcshgisovwpkpxlktux.supabase.co",
  supabasePublishableKey: "sb_publishable_KJlKDrwd36JU0zMe6qsq-A_vYWV6C_U",
  // Public Cloudflare site key; never place the Turnstile secret in GitHub.
  turnstileSiteKey: "0x4AAAAAAGXOlgi-WNT2eb6U",
  // Preview first. Enforce only after Supabase Auth CAPTCHA is configured and tested.
  turnstileRequireToken: false
});
