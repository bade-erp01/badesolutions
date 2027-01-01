"use client";

// On every page: registers the small service worker (public/sw.js: only the "You're offline" page) and
// catches the browser's offer to install (src/lib/pwa/install.js).

import { useEffect } from "react";
import { listenForInstall } from "@/lib/pwa/install";

listenForInstall(); // as soon as the script loads: the offer comes once

export default function PwaRoot() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
