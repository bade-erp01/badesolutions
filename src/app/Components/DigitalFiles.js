"use client";

// The files of a digital product (backend lib/digital/files.js, controllers/digitalFiles.js):
// upload, replace with a new version, download to check, remove. The file goes from the browser
// straight to storage with a one-time link; the backend never receives it.

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileUp, Loader2, RefreshCw, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { confirm, toastError, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";

const MB = 1024 * 1024;
const size = (b) => (b >= 1024 * MB ? `${(b / (1024 * MB)).toFixed(2)} GB` : b >= MB ? `${(b / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

/** PUTs the file to the signed link, reporting progress (fetch can't, so XMLHttpRequest). */
function putFile(upload, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload.method || "PUT", upload.url);
    for (const [k, v] of Object.entries(upload.headers || {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`The upload failed (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error("The upload failed. Check your connection and try again."));
    xhr.send(file);
  });
}

export default function DigitalFiles({ productId, canEdit = false }) {
  const [state, setState] = useState({ loading: true, files: [], usage: null, error: "" });
  const [busy, setBusy] = useState(null); // { label, progress }
  const input = useRef(null);
  const replacing = useRef(null);
  const base = `/api/digital/products/${encodeURIComponent(productId)}/files`;

  const load = useCallback(async () => {
    const r = await api.get(base);
    if (!r.ok) return setState({ loading: false, files: [], usage: null, error: r.data?.error || r.error || "Couldn't load the files." });
    return setState({ loading: false, files: r.data.files || [], usage: r.data.usage || null, error: "" });
  }, [base]);
  useEffect(() => { load(); }, [load]);

  const upload = async (file, replaces) => {
    if (!file) return;
    // A new version: ask first whether the people who bought it hear about it.
    let notifyBuyers = false;
    if (replaces) {
      const old = state.files.find((f) => f.id === replaces);
      notifyBuyers = await confirm({
        title: "Tell the people who bought it?",
        text: `They get an email saying a new version of ${old?.name || file.name} is ready.`,
        confirmText: "Yes, email them",
        cancelText: "No",
      });
    }
    setBusy({ label: file.name, progress: 0 });
    try {
      const started = await api.post(base, { name: file.name, size: file.size, ...(replaces ? { replaces } : {}) });
      if (!started.ok) throw new Error(started.data?.error || started.error || "The upload couldn't start.");
      await putFile(started.data.upload, file, (p) => setBusy({ label: file.name, progress: p }));
      const done = await api.post(`${base}/${encodeURIComponent(started.data.uploadId)}/finish`, notifyBuyers ? { notifyBuyers: true } : {});
      if (!done.ok) throw new Error(done.data?.error || done.error || "The file couldn't be saved.");
      if (replaces && done.data?.notifying) toastSuccess("New version saved. Buyers are being emailed.");
      else toastSuccess(replaces ? `${file.name}: new version saved. Buyers get it from now on.` : `${file.name} added.`);
      await load();
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const pick = (replaces = null) => {
    replacing.current = replaces;
    if (input.current) { input.current.value = ""; input.current.click(); }
  };

  const download = async (f) => {
    const r = await api.get(`${base}/${encodeURIComponent(f.id)}/download`);
    if (!r.ok || !r.data?.url) return toastError(r.data?.error || r.error || "Couldn't make a download link.");
    window.open(r.data.url, "_blank", "noopener");
  };

  const remove = async (f) => {
    const ok = await confirm({ title: `Remove ${f.name}?`, text: "People who bought this product will no longer be able to download it.", confirmText: "Remove", danger: true });
    if (!ok) return;
    const r = await api.del(`${base}/${encodeURIComponent(f.id)}`);
    if (!r.ok) return toastError(r.data?.error || r.error || "Couldn't remove it.");
    toastSuccess(`${f.name} removed.`);
    return load();
  };

  const u = state.usage;
  const full = u ? Math.min(100, Math.round(((u.used + u.pending) / u.limit) * 100)) : 0;

  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-6" aria-labelledby="digital-files">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="digital-files" className="text-base font-semibold">Files for download</h3>
          <p className="text-sm text-muted-foreground">What the customer downloads after paying. Up to 10 files, 200 MB each.</p>
        </div>
        {canEdit && (
          <Button type="button" onClick={() => pick(null)} disabled={Boolean(busy) || state.files.length >= (u?.filesPerProduct || 10)} className="gap-2">
            <FileUp className="h-4 w-4" aria-hidden="true" /> Add a file
          </Button>
        )}
      </div>
      <input ref={input} type="file" className="hidden" onChange={(e) => upload(e.target.files?.[0], replacing.current)} />

      {busy && (
        <div className="mt-4 rounded-md border border-border p-3" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Uploading {busy.label}… {busy.progress}%</div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${busy.progress}%` }} /></div>
        </div>
      )}

      {state.loading ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
      ) : state.error ? (
        <p className="mt-4 text-sm text-destructive">{state.error}</p>
      ) : state.files.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No files yet. Customers can't download anything until you add one.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-md border border-border">
          {state.files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{f.name}</p>
                <p className="text-xs text-muted-foreground">{size(f.size)} · version {f.version} · {when(f.uploadedAt)}{f.uploadedBy ? ` by ${f.uploadedBy}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => download(f)} className="gap-1"><Download className="h-4 w-4" aria-hidden="true" /> Download</Button>
                {canEdit && <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => pick(f.id)} className="gap-1"><RefreshCw className="h-4 w-4" aria-hidden="true" /> New version</Button>}
                {canEdit && <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => remove(f)} className="gap-1 text-destructive"><Trash2 className="h-4 w-4" aria-hidden="true" /> Remove</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {u && (
        <div className="mt-4">
          <div className="flex justify-between text-xs text-muted-foreground"><span>Space used by all your digital products</span><span>{size(u.used)} of {size(u.limit)}</span></div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded bg-muted"><div className={`h-full ${full > 90 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${full}%` }} /></div>
        </div>
      )}
    </section>
  );
}
