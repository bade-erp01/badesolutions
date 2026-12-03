// Shared bits for the Events & Ticketing pages (backend lib/events, controllers/events.js).
import { API_URL } from "@/lib/api";

export const EVENT_STATUS = {
  draft: { label: "Draft", variant: "outline" },
  published: { label: "Published", variant: "default" },
  closed: { label: "Registration closed", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export const selectCls = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
export const naira = (n) => (Number(n) > 0 ? `₦${Number(n).toLocaleString("en-NG")}` : "Free");

/** "Sat, 10 Jan 2027, 18:00" in Lagos time. */
export const lagosWhen = (d) =>
  d ? new Date(d).toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

/** A date for an <input type="datetime-local"> (the browser's own time zone). */
export const toLocalInput = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

/** Downloads a file the API serves (e.g. the attendee CSV), with the session cookie. */
export async function downloadFromApi(path, fallbackName) {
  const res = await fetch(`${API_URL}${path}`, { credentials: "include" });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try { msg = (await res.json()).error || msg; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") || "")?.[1] || fallbackName;
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
