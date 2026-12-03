"use client";

// Google's "Sign in with Google" / "Sign up with Google" button (Google Identity Services).
// Google gives the browser a signed ID token ("credential"); the page sends it to the backend,
// which checks it (backend lib/store/googleAuth.js) instead of a password:
//   sign in   POST /api/v1/Login/google { credential }  (middleware GoogleLoginChecker)
//   sign up   POST /auth/SignUp { credential, ... }      (middleware/Paystack.js initializePayment)
// Shows nothing until the backend says Google sign-in is set up (GET /api/v1/google/config).

import { useEffect, useRef, useState } from "react";

const GIS_SRC = "https://accounts.google.com/gsi/client";

function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let s = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("Couldn't load Google sign-in")));
    if (window.google?.accounts?.id) resolve();
  });
}

/**
 * @param {{ apiUrl: string, text?: "signin_with"|"signup_with"|"continue_with", onCredential: (credential: string) => void,
 *           divider?: string, busy?: boolean }} props
 */
export default function GoogleButton({ apiUrl, text = "signin_with", onCredential, divider = "", busy = false }) {
  const box = useRef(null);
  const cb = useRef(onCredential);
  const [clientId, setClientId] = useState("");

  useEffect(() => {
    cb.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let live = true;
    fetch(`${apiUrl}/api/v1/google/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d?.clientId && setClientId(d.clientId))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [apiUrl]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGis()
      .then(() => {
        if (cancelled || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          // Google's own wording ("Sign up as …" vs "Sign in as …" on the button that shows the
          // signed-in Google account): a sign-up page says it's one
          context: text === "signup_with" ? "signup" : "signin",
          callback: (resp) => resp?.credential && cb.current?.(resp.credential),
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        box.current.innerHTML = "";
        window.google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text,
          logo_alignment: "center",
          width: Math.min(400, Math.max(220, box.current.offsetWidth || 320)),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

  if (!clientId) return null;

  return (
    <div>
      <div className={`relative flex min-h-[44px] justify-center ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <div ref={box} className="flex w-full justify-center" />
      </div>
      {divider && (
        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span className="whitespace-nowrap text-xs text-zinc-500">{divider}</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>
      )}
    </div>
  );
}
