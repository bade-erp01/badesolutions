import moment from "moment";

// A customer's last payment date is saved as text in more than one shape: 12/25/2026 (invoices),
// 2026-12-25 (payments), and an Excel day number on some imported customers.
const FORMATS = ["M/D/YYYY", "YYYY-MM-DD", moment.ISO_8601, "D/M/YYYY"];

/** The date as a moment, or null when there is none or it can't be read. */
export function parsePayDate(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" || /^\d{5}(\.\d+)?$/.test(String(value).trim())) {
    return moment("1899-12-30", "YYYY-MM-DD").add(Math.floor(Number(value)), "days");
  }
  if (value instanceof Date) return moment(value).isValid() ? moment(value) : null;
  const text = String(value).trim();
  for (const format of FORMATS) {
    const m = moment(text, format, true);
    if (m.isValid()) return m;
  }
  const other = new Date(text); // "Fri Dec 25 2026 …"
  return Number.isNaN(other.getTime()) ? null : moment(other);
}

/** Whole days since the date (never below 0), or null when there is none. */
export function daysSincePayDate(value, now = moment()) {
  const m = parsePayDate(value);
  return m ? Math.max(0, moment(now).startOf("day").diff(m.clone().startOf("day"), "days")) : null;
}

/** 25 Dec 2026, or "—". */
export function showPayDate(value) {
  const m = parsePayDate(value);
  return m ? m.format("D MMM YYYY") : "—";
}
