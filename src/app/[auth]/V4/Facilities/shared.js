// Shared bits for the Facilities pages (backend lib/facilities).
import { useRef, useState } from "react";
import api from "@/lib/api";
import { toastError } from "@/lib/feedback";
import { newKey } from "../Appraisals/shared";

export { selectCls, fmtDay, fmtWhen, downloadCsv } from "../Appraisals/shared";

export const STATUS = {
  pending: { label: "Waiting", variant: "outline" },
  partly: { label: "Part given", variant: "secondary" },
  issued: { label: "With you", variant: "default" },
  closed: { label: "Done", variant: "secondary" },
  declined: { label: "Declined", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
};
export const statusLabel = (r) => (r.status === "issued" && !r.mine ? "Out with staff" : STATUS[r.status]?.label || r.status);

export const pcs = (n) => `${(Number(n) || 0).toLocaleString("en-NG")} pc${Number(n) === 1 ? "" : "s"}`;
export const todayLagos = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
export const addDays = (n) => new Date(Date.now() + 3600000 + n * 86400000).toISOString().slice(0, 10);

/**
 * One write at a time. The same key goes with every retry of a send that got no answer, so a bad
 * connection can't hand items over twice; an answer (yes or no) ends it.
 */
export function useSend() {
  const [busy, setBusy] = useState("");
  const key = useRef(null);
  const lock = useRef(false);
  const send = async (name, method, path, body) => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(name);
    const sig = `${method} ${path} ${JSON.stringify(body || {})}`;
    if (key.current?.sig !== sig) key.current = { sig, value: newKey() };
    try {
      const r = await api(path, { method, body: body || {}, headers: { "Idempotency-Key": key.current.value } });
      if (r.status > 0 && r.status < 500) key.current = null;
      if (r.ok) return r.data;
      toastError(r.error || "Something went wrong. Please try again.");
      return null;
    } finally {
      lock.current = false;
      setBusy("");
    }
  };
  return { busy, send };
}
