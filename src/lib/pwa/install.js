"use client";

// Installing the ERP as an app ("BADE"). The browser offers it once per page load, often before the
// dashboard is on screen, so the offer is caught here (Components/pwa/PwaRoot.js, on every page) and kept
// for the install card and the Getting started row. The Sales Portal, merchant and delivery apps
// install separately and catch their own offer.

import { useSyncExternalStore } from "react";

const OTHER_APPS = /^\/(?:SalesPortal|merchant|delivery)(?:\/|$)/;
let offer = null; // the browser's install prompt
let installed = false; // installed during this visit
let version = 0;
const listeners = new Set();
const changed = () => { version += 1; listeners.forEach((f) => f()); };

export const isStandalone = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

/** "iphone" | "android" | "mac-safari" | "firefox" | "computer": which install steps to show. */
export function installPlace() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iphone";
  if (/android/i.test(ua)) return "android";
  if (/firefox/i.test(ua)) return "firefox";
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua)) return "mac-safari";
  return "computer";
}

let listening = false;
export function listenForInstall() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    if (OTHER_APPS.test(window.location.pathname)) return;
    e.preventDefault(); // no browser bar over the public pages; the card asks at the right time
    offer = e;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    if (OTHER_APPS.test(window.location.pathname)) return;
    offer = null;
    installed = true;
    changed();
  });
}

/** Shows the browser's install question. True when the person accepted. Call it straight from a click. */
export async function promptInstall() {
  const e = offer;
  if (!e) return false;
  offer = null; // it can be used once; the browser sends a new one when it may ask again
  try {
    await e.prompt();
    return (await e.userChoice)?.outcome === "accepted";
  } catch {
    return false;
  } finally {
    changed();
  }
}

const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export function useInstall() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return { canInstall: Boolean(offer), installed: installed || isStandalone() };
}
