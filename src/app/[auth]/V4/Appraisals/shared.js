// Shared bits for the Appraisals pages (backend lib/appraisals.js).

export const STAGE = {
  self: { label: "Self-review", variant: "outline" },
  manager: { label: "Manager review", variant: "secondary" },
  hr: { label: "HR sign-off", variant: "secondary" },
  acknowledge: { label: "To acknowledge", variant: "default" },
  done: { label: "Completed", variant: "default" },
};

export const CYCLE_STATUS = {
  draft: { label: "Draft", variant: "outline" },
  open: { label: "Open", variant: "default" },
  closed: { label: "Closed", variant: "secondary" },
};

export const SCORES = [
  { value: 1, label: "1 · Unsatisfactory" },
  { value: 2, label: "2 · Needs improvement" },
  { value: 3, label: "3 · Meets expectations" },
  { value: 4, label: "4 · Exceeds expectations" },
  { value: 5, label: "5 · Outstanding" },
];

export const selectCls =
  "flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const fmtDay = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
export const fmtWhen = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
export const score = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? "—" : Number(n).toFixed(2));
export const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** CSV of rows (array of arrays), downloaded in the browser. */
export function downloadCsv(name, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
