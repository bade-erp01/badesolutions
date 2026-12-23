"use client";

// Runs one tour (./tours.js) on the current page with driver.js, then tells the backend it was seen
// (POST /api/onboarding/seen; the "seen" state lives on the person's account, lib/onboarding.js).

import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import api from "@/lib/api";
import { TOURS } from "./tours";

const visible = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
/** The first copy of an element that is on screen (the desktop and phone headers each have one). */
const find = (sel) => (sel ? [...document.querySelectorAll(sel)].find(visible) || null : null);

/** Waits (up to `ms`) for the tour's first element, so a page that is still loading isn't skipped. */
async function waitForAny(selectors, ms = 8000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (selectors.some((s) => find(s))) return;
    await new Promise((r) => setTimeout(r, 250));
  }
}

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Starts the tour `id`. Resolves when it closes. `onSeen` is called once it was shown. */
export async function runTour(id, { onSeen } = {}) {
  const tour = TOURS[id];
  if (!tour || typeof window === "undefined") return;
  await waitForAny(tour.steps.map((s) => s.el));
  const steps = tour.steps.map((s) => {
    const el = find(s.el);
    return {
      ...(el ? { element: el } : {}),
      popover: { title: escape(s.title), description: escape(s.text) },
    };
  });
  return new Promise((resolve) => {
    const d = driver({
      showProgress: true,
      animate: true,
      nextBtnText: "Next →",
      prevBtnText: "← Back",
      doneBtnText: "Done",
      allowClose: true,
      overlayClickBehavior: "close",
      onDestroyed: async () => {
        // saved first, so the checklist read straight after already counts it as seen
        await api.post("/api/onboarding/seen", { tourId: id }).catch(() => {});
        if (onSeen) onSeen(id);
        resolve();
      },
    });
    d.setSteps(steps);
    d.drive();
  });
}
