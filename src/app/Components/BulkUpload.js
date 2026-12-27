"use client";

// Bulk uploads from BADE's Excel template: "Bulk create" for products (Products page) and customers
// (CRM), ₦1,500 per upload; "Bulk update" of existing products (Products page), ₦2,000 per upload.
// Steps: download the template (for updates: filled with every product) → upload it → BADE checks
// every row (errors by row/column, free, as often as needed; updates show each change) → pay
// (Paystack) → the records are created / updated in the background.
// Backend: lib/bulkImport.js, controllers/bulkUpload.js
//   GET /api/<kind>/bulk/template · POST /api/<kind>/bulk/validate { fileName, data }
//   GET /api/<kind>/bulk/status · POST /api/<kind>/bulk/pay · DELETE /api/<kind>/bulk
// Coming back from Paystack (?payment=…&bulk=<kind>) opens this dialog on its progress.

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Download, FileSpreadsheet, Loader2, Upload, XCircle } from "lucide-react";
import api, { API_URL } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;

const KINDS = {
  products: { one: "product", many: "products", verb: "created", doing: "Creating", action: "create", button: "Bulk create", title: "Bulk create products", intro: "Create up to {max} products at once from BADE's Excel template", note: "Products are created with zero stock.", template: "Made for your business: your vendors, categories and price lists." },
  customers: { one: "customer", many: "customers", verb: "created", doing: "Creating", action: "create", button: "Bulk create", title: "Bulk create customers", intro: "Create up to {max} customers at once from BADE's Excel template", note: "New customers start blocked until an administrator activates them, like every new customer.", template: "Made for your business: your staff for the sales person column." },
  "product-updates": { one: "product", many: "products", verb: "updated", doing: "Updating", action: "update", button: "Bulk update", title: "Bulk update products", intro: "Change up to {max} existing products at once from BADE's Excel template", note: "Only product details change (pieces, category, prices, VAT, promos); stock quantities are never changed.", template: "Filled with every product and its current details: change only what you need.", changes: true },
};

/** @param {{ kind: "products" | "customers", className?: string }} props */
export default function BulkUpload({ kind = "products", className = "" }) {
  const K = KINDS[kind] || KINDS.products;
  const base = `/api/${kind}/bulk`;
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [batch, setBatch] = useState(null); // GET status
  const [errors, setErrors] = useState(null); // [{ row, column, message }] from the last check
  const [busy, setBusy] = useState("");
  const [uploadAnother, setUploadAnother] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    const r = await api.get(`${base}/status`);
    if (r.ok) setBatch(r.data);
    else ErrorMessage(r.error || "Could not load bulk upload");
    return r.ok ? r.data : null;
  }, []);

  // back from Paystack: open on the batch's progress
  useEffect(() => {
    if (params.get("bulk") === kind) {
      setOpen(true);
      const p = params.get("payment");
      if (p === "failed" || p === "rejected") ErrorMessage(p === "failed" ? "The payment didn't go through. Nothing was charged." : "The payment couldn't be applied. BADE support has been told.");
    }
  }, [params, kind]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  // while the products are being created, refresh every 3 seconds
  useEffect(() => {
    if (!open || !batch || !["paid", "creating"].includes(batch.status)) return undefined;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [open, batch, load]);

  const downloadTemplate = async () => {
    setBusy("template");
    try {
      const res = await fetch(`${API_URL}${base}/template`, { credentials: "include" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not download the template");
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `bade-bulk-${kind}-template.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusy("");
    }
  };

  const upload = async (file) => {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) return ErrorMessage("Upload the Excel template (.xlsx) downloaded from BADE.");
    if (file.size > 2 * 1024 * 1024) return ErrorMessage("The file is larger than 2 MB.");
    setBusy("upload");
    setErrors(null);
    try {
      const data = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = () => reject(new Error("Could not read the file"));
        fr.readAsDataURL(file);
      });
      const r = await api.post(`${base}/validate`, { fileName: file.name, data });
      if (r.status === 422 && r.data && Array.isArray(r.data.errors)) {
        setErrors(r.data.errors);
        return;
      }
      if (!r.ok) throw new Error(r.data?.error || r.error || "The file could not be checked");
      setBatch(r.data.batch);
      setUploadAnother(false);
      SuccessToast(K.changes ? `${r.data.batch.count} ${r.data.batch.count === 1 ? K.one : K.many} will change` : `All ${r.data.batch.count} ${K.many} are correct`);
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const pay = async () => {
    setBusy("pay");
    const r = await api.post(`${base}/pay`, {});
    // no charge (a business's first products): created straight away, no Paystack
    if (r.ok && r.data?.free) {
      setBusy("");
      SuccessToast(r.data.message || "Being created now");
      return load();
    }
    if (!r.ok || !r.data?.url) {
      setBusy("");
      return ErrorMessage(r.data?.error || r.error || "Could not start the payment");
    }
    window.location.assign(r.data.url);
  };

  const discard = async () => {
    setBusy("discard");
    const r = await api.del(base);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not discard");
    setBatch(r.data);
    setErrors(null);
  };

  const status = batch?.status;
  const live = status === "paid" || status === "creating";
  const showUpload = !live && (uploadAnother || !batch || ["none", "expired", "done"].includes(status));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || "flex w-full items-center gap-3 rounded-md p-3 text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"}
      >
        <FileSpreadsheet className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-300" />
        <span className="text-xs">{K.button}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{K.title}</DialogTitle>
            <DialogDescription>
              {batch?.free
                ? <>{K.intro.replace("{max}", batch?.maxRows || 200)}, free for your first {K.many}. Every row is checked first. {K.note}</>
                : <>{K.intro.replace("{max}", batch?.maxRows || (K.changes ? 500 : 200))}, {kind === "products" ? "free while you have no products yet, then" : "for"} {naira(batch?.price || (K.changes ? 2000 : 1500))} per
              upload. Every row is checked before you pay. {K.note}</>}
            </DialogDescription>
          </DialogHeader>

          {!batch && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
          )}

          {/* being created */}
          {batch && live && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="flex items-center gap-2 font-medium"><Loader2 className="h-4 w-4 animate-spin" /> {K.doing} your {K.many}…</p>
              <div className="h-2 w-full overflow-hidden rounded bg-muted">
                <div className="h-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.round(((batch.created || 0) / Math.max(1, batch.count)) * 100))}%` }} />
              </div>
              <p className="text-sm text-muted-foreground">{batch.created || 0} of {batch.count} {K.verb}. You can close this; you&apos;ll get a notification when it&apos;s done.</p>
            </div>
          )}

          {/* finished */}
          {batch && status === "done" && !uploadAnother && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="flex items-center gap-2 font-medium text-green-700 dark:text-green-400"><CheckCircle2 className="h-5 w-5" /> {batch.created} {batch.created === 1 ? K.one : K.many} {K.verb} from {batch.fileName}</p>
              {batch.failed?.length > 0 && (
                <div className="text-sm">
                  <p className="font-medium text-amber-700 dark:text-amber-400">{batch.failed.length} row(s) were not {K.verb}:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                    {batch.failed.map((f) => <li key={f.row}>Row {f.row} ({f.name}): {f.error}</li>)}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => window.location.reload()}>See {K.many}</Button>
                <Button variant="outline" onClick={() => setUploadAnother(true)}>Upload another file</Button>
              </div>
            </div>
          )}

          {/* checked and waiting for payment */}
          {batch && status === "validated" && !uploadAnother && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="flex items-center gap-2 font-medium text-green-700 dark:text-green-400"><CheckCircle2 className="h-5 w-5" /> {batch.fileName}: {K.changes ? `${batch.count} ${batch.count === 1 ? K.one : K.many} will change` : `all ${batch.count} ${K.many} are correct`}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr><th className="py-1 pr-3">Row</th>{(batch.columns || []).map((c) => <th key={c.key} className="py-1 pr-3">{c.label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {(batch.preview || []).map((p) => (
                      <tr key={p.row} className="border-t">
                        <td className="py-1 pr-3">{p.row}</td>
                        {(batch.columns || []).map((c) => <td key={c.key} className="py-1 pr-3">{c.money ? naira(p[c.key]) : p[c.key]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {batch.count > (batch.preview || []).length && <p className="mt-1 text-xs text-muted-foreground">…and {batch.count - batch.preview.length} more.</p>}
              </div>
              <p className="text-xs text-muted-foreground">Checked by {batch.createdBy}. {batch.free ? "Create them" : "Pay"} within 24 hours, or upload the file again.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={pay} disabled={!!busy}>
                  {busy === "pay" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{batch.free ? "Free: " : `Pay ${naira(batch.price)} and `}{K.action} {batch.count} {batch.count === 1 ? K.one : K.many}
                </Button>
                <Button variant="outline" onClick={() => setUploadAnother(true)} disabled={!!busy}>Upload a different file</Button>
                <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={discard} disabled={!!busy}>
                  {busy === "discard" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Discard
                </Button>
              </div>
            </div>
          )}

          {/* download + upload */}
          {batch && showUpload && (
            <div className="space-y-4">
              {status === "expired" && <p className="text-sm text-amber-700 dark:text-amber-400">Your last checked file expired after 24 hours. Upload it again.</p>}
              <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">1. Download the template</p>
                  <p className="text-xs text-muted-foreground">{K.template}</p>
                </div>
                <Button variant="outline" onClick={downloadTemplate} disabled={!!busy}>
                  {busy === "template" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}Template (.xlsx)
                </Button>
              </div>
              <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">2. Upload the filled template</p>
                  <p className="text-xs text-muted-foreground">{K.changes ? `BADE shows every change before you pay. Up to ${batch.maxRows || 500} changed products.` : `BADE checks every row before you pay. Up to ${batch.maxRows || 200} ${K.many}.`}</p>
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                <Button onClick={() => fileRef.current?.click()} disabled={!!busy}>
                  {busy === "upload" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}{busy === "upload" ? "Checking…" : "Upload and check"}
                </Button>
              </div>
              {uploadAnother && status === "validated" && (
                <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setUploadAnother(false)}>Back to the checked file</button>
              )}
            </div>
          )}

          {/* problems found */}
          {errors && errors.length > 0 && (
            <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
              <p className="flex items-center gap-2 font-medium text-red-700 dark:text-red-400"><XCircle className="h-5 w-5" /> {errors.length} problem{errors.length === 1 ? "" : "s"} found. Fix them in the file and upload it again (nothing was charged).</p>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground"><tr><th className="py-1 pr-3">Row</th><th className="py-1 pr-3">Column</th><th className="py-1">Problem</th></tr></thead>
                  <tbody>
                    {errors.map((e, i) => (
                      <tr key={i} className="border-t border-red-200 dark:border-red-900"><td className="py-1 pr-3">{e.row ?? "—"}</td><td className="py-1 pr-3">{e.column ?? "—"}</td><td className="py-1">{e.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
