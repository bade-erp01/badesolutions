"use client";

// A Christmas hat on the BADE logo in the side menu (owner, 2026-12-17): from 15 to 31 December
// every year (Lagos dates), only for a signed-in user. Decoration only: hidden from screen readers
// and never in the way of clicks. Checked after the page loads, so the server and the browser
// render the same thing first.

import { useEffect, useState } from "react";

/** 15–31 December in Lagos. */
export function isChristmasSeason(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", month: "numeric", day: "numeric" }).formatToParts(now);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return month === 12 && day >= 15;
}

export default function ChristmasHat({ show = true }) {
  const [season, setSeason] = useState(false);
  useEffect(() => {
    setSeason(isChristmasSeason());
  }, []);
  if (!show || !season) return null;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 40 36"
      className="pointer-events-none absolute -right-2.5 -top-3.5 h-6 w-7 rotate-[18deg] drop-shadow-sm"
    >
      {/* the red hat, its tip falling to the right */}
      <path d="M6 27 C9 14 15 6 24 4 C30 3 34 7 35 13 C33 10 30 9 28 11 C25 15 25 21 27 27 Z" fill="#d62828" />
      <path d="M24 4 C30 3 34 7 35 13 C33 10 30 9 28 11 Z" fill="#a4161a" opacity="0.6" />
      {/* the white fur band and the bobble */}
      <rect x="3" y="25" width="27" height="7" rx="3.5" fill="#ffffff" stroke="#e5e7eb" strokeWidth="0.8" />
      <circle cx="35" cy="14" r="4" fill="#ffffff" stroke="#e5e7eb" strokeWidth="0.8" />
    </svg>
  );
}
