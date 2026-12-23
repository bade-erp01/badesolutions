"use client";

// Cloudflare Turnstile ("are you a human") widget for the sign-in forms. The token it gives is
// sent with the sign-in as `turnstileToken`; the backend verifies it (lib/turnstile.js).
// Shows nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set (the sign-in then works as before).
//
// If the widget itself can't work (wrong site key, Cloudflare blocked or unreachable, script not
// loaded within 10 s) it calls onUnavailable, so the form doesn't lock everyone out. Whether a
// sign-in without a token is accepted is the backend's decision (TURNSTILE_LOGIN).
//
// The widget can also load and then hang on "Verifying…" for good (an ad blocker, a VPN, strict
// privacy settings, a wrong clock). With `unlockAfterMs` (the sign-in pages pass 15 s) the form is
// told it may go on without a token after that long (onUnavailable). The widget is left running:
// if it does finish later, its token is still sent.

import { useEffect, useRef, useState } from "react";

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

const LOAD_TIMEOUT_MS = 10_000;
/** How long the sign-in pages wait for the check before letting the user sign in without it. */
export const SIGN_IN_UNLOCK_MS = 15_000;

/**
 * @param {{ onToken: (token: string) => void, onUnavailable?: () => void, resetKey?: any, className?: string }} props
 *   onToken        receives the token, or "" when it expires or fails
 *   onUnavailable  called when the widget can't be used at all
 *   resetKey       change it (e.g. after a failed sign-in) to get a fresh check
 *   unlockAfterMs  when the check gives no answer for this long, onUnavailable is called and the
 *                  widget keeps running (0 = wait for ever, as the public forms do)
 */
export default function Turnstile({ onToken, onUnavailable, resetKey, className = "", unlockAfterMs = 0 }) {
  const box = useRef(null);
  const widget = useRef(null);
  const tokenCb = useRef(onToken);
  const failCb = useRef(onUnavailable);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    tokenCb.current = onToken;
    failCb.current = onUnavailable;
  });

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    let cancelled = false;
    const giveUp = (reason) => {
      if (cancelled) return;
      console.warn("[turnstile] security check unavailable:", reason);
      if (widget.current && window.turnstile) {
        try {
          window.turnstile.remove(widget.current);
        } catch {}
      }
      widget.current = null;
      tokenCb.current("");
      setFailed(true);
      failCb.current?.();
    };
    const timer = setTimeout(() => {
      if (!window.turnstile) giveUp("script did not load");
    }, LOAD_TIMEOUT_MS);
    // no answer for unlockAfterMs: the form may go on without a token (the widget stays)
    let slowTimer = null;
    const waitForAnswer = () => {
      clearTimeout(slowTimer);
      if (!(unlockAfterMs > 0)) return;
      slowTimer = setTimeout(() => {
        if (cancelled) return;
        console.warn("[turnstile] no answer from the security check: the form is unlocked");
        setSlow(true);
        failCb.current?.();
      }, unlockAfterMs);
    };
    const render = () => {
      if (cancelled || !box.current || !window.turnstile) return;
      clearTimeout(timer);
      if (widget.current) window.turnstile.remove(widget.current);
      tokenCb.current("");
      try {
        widget.current = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (t) => {
            clearTimeout(slowTimer);
            setSlow(false);
            tokenCb.current(t);
          },
          "expired-callback": () => {
            tokenCb.current("");
            waitForAnswer(); // Cloudflare checks again by itself
          },
          // e.g. 400020 = the site key is wrong; 110200 = this domain isn't allowed for the key
          "error-callback": (code) => {
            clearTimeout(slowTimer);
            giveUp(`Cloudflare error ${code}`);
            return true; // handled: don't let Turnstile keep retrying
          },
        });
        waitForAnswer();
      } catch (err) {
        giveUp(err?.message || "render failed");
      }
    };
    if (window.turnstile) render();
    else {
      let s = document.querySelector("script[data-turnstile]");
      if (!s) {
        s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        s.dataset.turnstile = "1";
        s.addEventListener("error", () => giveUp("script blocked"));
        document.head.appendChild(s);
      }
      s.addEventListener("load", render);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(slowTimer);
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [resetKey, unlockAfterMs]);

  if (!TURNSTILE_SITE_KEY) return null;
  if (failed) {
    return <p className={`text-center text-xs text-zinc-500 ${className}`}>Security check unavailable right now. You can still sign in.</p>;
  }
  return (
    <>
      <div ref={box} className={`flex min-h-[65px] justify-center ${className}`} />
      {slow && (
        <p className={`mt-1 text-center text-xs text-zinc-500 ${className}`}>The security check is taking long. You can sign in without it.</p>
      )}
    </>
  );
}
