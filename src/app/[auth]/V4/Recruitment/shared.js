// Shared bits for the Recruitment pages (backend lib/recruitment).
export { TYPE_LABEL, WORKPLACE_LABEL, fmtDate } from "@/app/jobs/shared";

export const JOB_STATUS = {
  draft: { label: "Draft", variant: "outline" },
  open: { label: "Open", variant: "default" },
  closed: { label: "Closed", variant: "secondary" },
};

export const STAGE_TONE = {
  applied: "border-t-slate-400",
  screening: "border-t-sky-500",
  interview: "border-t-violet-500",
  assessment: "border-t-amber-500",
  offer: "border-t-emerald-500",
  hired: "border-t-green-600",
  rejected: "border-t-red-400",
  withdrawn: "border-t-zinc-300",
};

export const selectCls = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
export const naira = (n) => (n == null || n === "" ? "" : `₦${Number(n).toLocaleString("en-NG")}`);
