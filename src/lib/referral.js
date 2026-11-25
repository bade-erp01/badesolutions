// A referral partner's code from their link (…/Pricing?ref=CODE or …/auth/SignUp?ref=CODE), kept in
// this browser for 30 days so it reaches the signup form whichever page the person signs up from.
// The backend (lib/referrals.js) only counts codes that belong to an approved referral partner.

const KEY = "bade_ref";
const DAYS = 30;
const clean = (c) => String(c || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

/** Keeps the ?ref= of the current address, if any. */
export function rememberReferral(search) {
  try {
    const code = clean(new URLSearchParams(search ?? window.location.search).get("ref"));
    if (code) window.localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // storage blocked: the ?ref= still works on the signup page itself
  }
}

/** The remembered code (or the one in the address), "" when none / expired. */
export function referralCode(search) {
  try {
    const fromUrl = clean(new URLSearchParams(search ?? window.location.search).get("ref"));
    if (fromUrl) return fromUrl;
    const saved = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (saved && saved.code && Date.now() - saved.at < DAYS * 86400000) return clean(saved.code);
  } catch {
    // ignore
  }
  return "";
}
