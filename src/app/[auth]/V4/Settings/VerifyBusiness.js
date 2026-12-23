"use client";

// "Verify your business": KYC before collecting with BADE's Paystack (backend lib/payments/kyc.js,
// docs/kyc-plan.md). New businesses verify fully (CAC, owner's/director's NIN or BVN, proof of address,
// TIN) before any payment; businesses already collecting verify Basic (BVN/NIN) within 30 days.
//   GET/POST /api/online-payments/bade/kyc, POST /kyc/documents (+ /:id/finish), DELETE /kyc/documents/:id

import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, Clock, FileText, Loader2, ShieldAlert, ShieldCheck, Trash2, Upload } from "lucide-react";
import api from "@/lib/api";
import { confirm, toastError, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DOCS = [
  { kind: "cac", label: "CAC certificate", needed: true },
  { kind: "address", label: "Proof of address (utility bill or bank statement, last 3 months)", needed: true },
  { kind: "id", label: "Owner's or director's ID (optional)", needed: false },
];
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;

function putFile(upload, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload.method || "PUT", upload.url);
    for (const [k, v] of Object.entries(upload.headers || { "Content-Type": file.type })) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(file);
  });
}

// `apiBase`: the admin routes by default; at sign-up the token routes (/api/v1/setup/<token>/kyc)
export default function VerifyBusiness({ canEdit = true, apiBase = "/api/online-payments/bade/kyc", intro }) {
  const [kyc, setKyc] = useState(null);
  const [form, setForm] = useState({ idType: "nin", idNumber: "", rc: "", tin: "" });
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState({});
  const fileFor = useRef({});

  const load = useCallback(async () => {
    const r = await api.get(apiBase);
    if (r.ok) setKyc(r.data?.kyc || null);
  }, [apiBase]);
  useEffect(() => { load(); }, [load]);

  if (!kyc || !kyc.on) return null; // the rules aren't switched on

  const full = kyc.request !== "basic";
  const locked = ["submitted", "checking"].includes(kyc.status) || kyc.level === "full";
  const docs = kyc.documents || [];

  const upload = async (kind, file) => {
    if (!file) return;
    setBusy(`doc-${kind}`);
    try {
      const start = await api.post(`${apiBase}/documents`, { kind, name: file.name, size: file.size, type: file.type });
      if (!start.ok) throw new Error(start.data?.error || "Couldn't start the upload.");
      await putFile(start.data.upload, file, (p) => setProgress((x) => ({ ...x, [kind]: p })));
      const done = await api.post(`${apiBase}/documents/${encodeURIComponent(start.data.id)}/finish`, {});
      if (!done.ok) throw new Error(done.data?.error || "The file didn't arrive. Try again.");
      toastSuccess("Uploaded");
      await load();
    } catch (e) {
      toastError(e.message);
    } finally {
      setBusy("");
      setProgress((x) => ({ ...x, [kind]: undefined }));
    }
  };

  const remove = async (doc) => {
    if (!(await confirm({ title: "Remove this document?", text: doc.name, confirmText: "Remove", danger: true }))) return;
    setBusy(`rm-${doc.id}`);
    const r = await api.del(`${apiBase}/documents/${encodeURIComponent(doc.id)}`);
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || "Couldn't remove it.");
    return load();
  };

  const submit = async (e) => {
    e.preventDefault();
    const n = form.idNumber.replace(/\D/g, "");
    if (n.length !== 11) return toastError(`Enter the 11-digit ${form.idType === "bvn" ? "BVN" : "NIN"}.`);
    const ok = await confirm({
      title: "Send for checking?",
      text: "BADE checks these details and documents, usually within 1–2 working days. You agree that BADE may verify them with official records (CAC, NIMC, the banks) to keep payments safe.",
      confirmText: "Send",
    });
    if (!ok) return;
    setBusy("submit");
    const r = await api.post(apiBase, { request: full ? "full" : "basic", [form.idType]: n, rc: form.rc, tin: form.tin });
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || "Couldn't send it.");
    toastSuccess(r.data?.message || "Sent");
    setForm((f) => ({ ...f, idNumber: "" }));
    return load();
  };

  const status = kyc.level === "full"
    ? { icon: ShieldCheck, cls: "border-green-300 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-200", text: "Your business is verified. There's no limit on what you collect." }
    : kyc.status === "submitted" || kyc.status === "checking"
      ? { icon: Clock, cls: "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200", text: `Sent ${fmtDate(kyc.submittedAt)}. BADE is checking your details, usually within 1–2 working days.` }
      : kyc.level === "basic"
        ? { icon: BadgeCheck, cls: "border-green-300 bg-green-50 text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-200", text: `Owner's identity checked: you can collect up to ${naira(kyc.limit)} a month. Verify fully to remove the limit.` }
        : kyc.status === "rejected" || kyc.status === "more"
          ? { icon: ShieldAlert, cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200", text: kyc.status === "more" ? `BADE needs more: ${kyc.reason}` : `Not approved: ${kyc.reason}` }
          : kyc.existing && kyc.canCollect
            ? { icon: Clock, cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200", text: `Verify the owner's identity by ${fmtDate(kyc.graceEnd)} to keep taking online payments.` }
            : { icon: ShieldAlert, cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200", text: kyc.blockedMessage || "Verify your business to start taking online payments." };
  const Icon = status.icon;
  // after Basic, the next step is full KYC
  const showForm = canEdit && !locked;
  const askingFull = full || kyc.level === "basic";

  return (
    <section className="space-y-3 rounded-md border p-3" aria-labelledby="verify-business">
      <div>
        <h4 id="verify-business" className="text-sm font-medium">Verify your business</h4>
        <p className="text-xs text-muted-foreground">{intro || "To keep payments safe, BADE checks every business that collects through BADE's Paystack."}</p>
      </div>
      <p className={`flex items-start gap-2 rounded-md border p-2 text-xs ${status.cls}`}><Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{status.text}</p>

      {kyc.identity && (kyc.identity.bvn || kyc.identity.nin) && (
        <p className="text-xs text-muted-foreground">Sent: {kyc.identity.nin ? `NIN ${kyc.identity.nin}` : ""}{kyc.identity.nin && kyc.identity.bvn ? " · " : ""}{kyc.identity.bvn ? `BVN ${kyc.identity.bvn}` : ""}</p>
      )}

      {askingFull && (
        <div className="space-y-2">
          <p className="text-xs font-medium">Documents</p>
          <ul className="space-y-2">
            {DOCS.map((d) => {
              const have = docs.filter((x) => x.kind === d.kind);
              return (
                <li key={d.kind} className="rounded-md border p-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      {have.length ? <BadgeCheck className="h-3.5 w-3.5 text-green-600" aria-hidden="true" /> : <FileText className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
                      {d.label}
                    </span>
                    {showForm && (
                      <>
                        <input ref={(el) => { fileFor.current[d.kind] = el; }} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { upload(d.kind, e.target.files?.[0]); e.target.value = ""; }} />
                        <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={Boolean(busy)} onClick={() => fileFor.current[d.kind]?.click()}>
                          {busy === `doc-${d.kind}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          {busy === `doc-${d.kind}` && progress[d.kind] !== undefined ? `${progress[d.kind]}%` : have.length ? "Add another" : "Upload"}
                        </Button>
                      </>
                    )}
                  </div>
                  {have.map((x) => (
                    <div key={x.id} className="mt-1 flex items-center justify-between gap-2 pl-5 text-muted-foreground">
                      <span className="truncate">{x.name}</span>
                      {showForm && (
                        <button type="button" className="shrink-0 rounded p-1 hover:bg-muted" onClick={() => remove(x)} aria-label={`Remove ${x.name}`} disabled={Boolean(busy)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
          <p className="text-[11px] text-muted-foreground">PDF or photo, up to 10 MB each. They&apos;re kept private and only BADE&apos;s checking team can open them.</p>
        </div>
      )}

      {showForm && (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="kyc-idtype" className="text-xs">Owner&apos;s or director&apos;s</Label>
            <select id="kyc-idtype" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
              <option value="nin">NIN</option>
              <option value="bvn">BVN</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="kyc-id" className="text-xs">{form.idType === "bvn" ? "BVN" : "NIN"} (11 digits)</Label>
            <Input id="kyc-id" inputMode="numeric" autoComplete="off" maxLength={14} value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
          </div>
          {askingFull && (
            <>
              <div className="space-y-1">
                <Label htmlFor="kyc-rc" className="text-xs">CAC registration number</Label>
                <Input id="kyc-rc" placeholder="RC1234567 or BN1234567" value={form.rc} onChange={(e) => setForm({ ...form, rc: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="kyc-tin" className="text-xs">TIN (if you have one)</Label>
                <Input id="kyc-tin" value={form.tin} onChange={(e) => setForm({ ...form, tin: e.target.value })} />
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={Boolean(busy)} className="gap-1.5">
              {busy === "submit" && <Loader2 className="h-4 w-4 animate-spin" />} Send for checking
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
