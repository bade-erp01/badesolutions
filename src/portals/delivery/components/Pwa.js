"use client";

// Installable app: registers the service worker (public/sw.js) and offers an "Install app"
// button where the browser allows it (Android / desktop Chrome and Edge). On iPhone the
// button explains Share → "Add to Home Screen" instead.

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

let deferred = null; // the browser's install prompt, kept for the button
const listeners = new Set();

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/delivery/sw.js", { scope: "/delivery/" }).catch(() => {});
    const onPrompt = (e) => {
      e.preventDefault();
      deferred = e;
      listeners.forEach((f) => f());
    };
    const onInstalled = () => {
      deferred = null;
      listeners.forEach((f) => f());
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

const standalone = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
const isIos = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

export function InstallButton({ className = "", compact = false }) {
  const [, rerender] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  useEffect(() => {
    setMounted(true);
    const f = () => rerender((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);

  if (!mounted || standalone()) return null; // already installed
  if (!deferred && !isIos()) return null; // the browser doesn't offer installing here

  const install = async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => null);
      deferred = null;
      rerender((n) => n + 1);
    } else setIosHelp((v) => !v);
  };

  return (
    <span className="inline-flex flex-col">
      {compact ? (
        <button type="button" onClick={install} className={`rounded-lg p-2 text-p-muted hover:bg-p-bg hover:text-p-ink ${className}`} aria-label="Install app" title="Install app">
          <Download className="h-5 w-5" />
        </button>
      ) : (
        <button type="button" onClick={install} className={`inline-flex items-center gap-1.5 rounded-lg border border-p-line px-3 py-1.5 text-sm font-semibold hover:bg-p-bg ${className}`}>
          <Download className="h-4 w-4" /> Install app
        </button>
      )}
      {iosHelp && <span className="mt-1 max-w-40 text-xs text-p-muted">Tap Share, then &quot;Add to Home Screen&quot;.</span>}
    </span>
  );
}
