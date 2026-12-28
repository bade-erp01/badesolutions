import api, { API_URL } from "@/lib/api";
import { ErrorMessage } from "../../../../../Functions/Mics";

export const naira = (n) => `${Number(n) < 0 ? "−" : ""}₦${Math.abs(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
export const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** One write, with its own request key. The data, or null after saying what went wrong. */
export async function send(path, body = {}, method = "post") {
  const r = method === "delete" ? await api.del(path) : await api[method](path, body, { headers: { "Idempotency-Key": newKey() } });
  if (r.ok) return r.data;
  ErrorMessage(r.error || "Something went wrong");
  return null;
}

export async function downloadPdf(id, name) {
  const res = await fetch(`${API_URL}/api/bank-reconciliations/${id}/pdf`, { credentials: "include" }).catch(() => null);
  if (!res || !res.ok) return ErrorMessage("The PDF couldn't be made. Try again.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return undefined;
}
