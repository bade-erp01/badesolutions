"use client";

// The downloads of an invoice with digital products (backend controllers/digitalDownloads.js):
// whether the customer can download, how many downloads each file has used, the customer's
// downloads page, and (admins and staff who can cancel invoices) allow more, close, open again,
// email the link again.

import { useCallback, useEffect, useState } from "react";
import { Copy, Download, Loader2, Lock, Mail, Plus, Unlock } from "lucide-react";
import api from "@/lib/api";
import { askFor, confirm, toastError, toastSuccess, wait } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const MB = 1024 * 1024;
const size = (b) => (!b ? "" : b >= 1024 * MB ? `${(b / (1024 * MB)).toFixed(2)} GB` : b >= MB ? `${(b / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** "open" | "closed" | "notYet" */
function stateOf(d) {
  if (d.available && d.open) return "open";
  if (d.closedAt && !d.open) return "closed";
  return "notYet";
}

export default function InvoiceDownloads({ billId, canChange = false }) {
  const [view, setView] = useState({ loading: true, data: null, error: "" });
  const base = `/api/bills/${encodeURIComponent(billId)}/downloads`;

  const load = useCallback(async () => {
    const r = await api.get(base);
    if (!r.ok) return setView({ loading: false, data: null, error: r.data?.error || r.error || "Couldn't load the downloads." });
    return setView({ loading: false, data: r.data || {}, error: "" });
  }, [base]);
  useEffect(() => { load(); }, [load]);

  /** Sends a change, shows the answer, reloads. */
  const send = async (path, body, waitText) => {
    wait(waitText);
    const r = await api.post(`${base}/${path}`, body);
    if (!r.ok) return toastError(r.data?.error || r.error || "That didn't work. Try again.");
    toastSuccess(r.data?.message || "Done");
    return load();
  };

  const allowMore = async (item) => {
    const values = await askFor({
      title: `More downloads of ${item.product}`,
      text: "Each file of this product gets this many extra downloads.",
      confirmText: "Allow",
      fields: [{ name: "extra", label: "Extra downloads (1 to 100)", type: "number", value: "3", min: 1, max: 100, step: 1, required: true }],
      validate: (v) => {
        const n = Number(v.extra);
        if (!Number.isInteger(n) || n < 1 || n > 100) return "Enter a whole number from 1 to 100.";
        return undefined;
      },
    });
    if (!values) return;
    await send("allow", { lineId: item.lineId, extra: Number(values.extra) }, "Saving…");
  };

  const close = async () => {
    const ok = await confirm({
      title: "Close the downloads?",
      text: "The customer can no longer download the files of this invoice. You can open them again later.",
      confirmText: "Close downloads",
      danger: true,
    });
    if (!ok) return;
    const values = await askFor({
      title: "Why are you closing them?",
      text: "The customer sees this on the downloads page. You can leave it empty.",
      confirmText: "Close downloads",
      danger: true,
      fields: [{ name: "reason", label: "Reason (optional)", type: "textarea", maxLength: 300, placeholder: "For example: refunded" }],
    });
    if (!values) return;
    await send("close", values.reason ? { reason: values.reason } : {}, "Closing…");
  };

  const reopen = () => send("reopen", {}, "Opening…");
  const emailAgain = () => send("send", {}, "Sending…");

  const copyLink = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      toastSuccess("Link copied.");
    } catch {
      toastError("Couldn't copy the link. Select it and copy it by hand.");
    }
  };

  const d = view.data;
  const state = d ? stateOf(d) : null;

  return (
    <section className="mb-6 rounded-lg border border-border bg-card p-4 sm:p-6" aria-labelledby="invoice-downloads">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="invoice-downloads" className="flex items-center gap-2 text-base font-semibold">
            <Download className="h-4 w-4" aria-hidden="true" /> Downloads
            {state === "open" && <Badge className="bg-green-600 text-white hover:bg-green-600">Open</Badge>}
            {state === "closed" && <Badge variant="destructive">Closed</Badge>}
            {state === "notYet" && <Badge variant="secondary">Not yet</Badge>}
          </h3>
          <p className="text-sm text-muted-foreground">The files the customer downloads for the digital products on this invoice.</p>
        </div>
        {canChange && d && (
          <div className="flex flex-wrap gap-2">
            {d.link && state === "open" && (
              <Button type="button" variant="outline" size="sm" onClick={emailAgain} className="gap-1">
                <Mail className="h-4 w-4" aria-hidden="true" /> Email the link again
              </Button>
            )}
            {state === "closed" ? (
              <Button type="button" variant="outline" size="sm" onClick={reopen} className="gap-1">
                <Unlock className="h-4 w-4" aria-hidden="true" /> Open again
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={close} className="gap-1 text-destructive">
                <Lock className="h-4 w-4" aria-hidden="true" /> Close downloads
              </Button>
            )}
          </div>
        )}
      </div>

      {view.loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…</p>
      ) : view.error ? (
        <p className="mt-4 text-sm text-destructive">{view.error}</p>
      ) : (
        <>
          {d.reason && (
            <p className="mt-4 rounded-md border border-border bg-muted/40 p-3 text-sm">
              {d.reason}
              {state === "closed" && d.closedAt ? <span className="block text-xs text-muted-foreground">Closed {when(d.closedAt)}{d.closedBy ? ` by ${d.closedBy}` : ""}.</span> : null}
            </p>
          )}
          {state === "open" && d.openedAt && (
            <p className="mt-3 text-xs text-muted-foreground">Open since {when(d.openedAt)}.{d.emailedAt ? ` Link emailed ${when(d.emailedAt)}.` : " The link has not been emailed yet."}</p>
          )}

          {d.link && (
            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">The customer&apos;s downloads page</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-md border border-border bg-muted/40 px-2 py-1.5 text-xs">{d.link}</code>
                <Button type="button" variant="outline" size="sm" onClick={() => copyLink(d.link)} className="gap-1">
                  <Copy className="h-4 w-4" aria-hidden="true" /> Copy
                </Button>
              </div>
            </div>
          )}

          {(d.items || []).length === 0 ? (
            <p className="mt-4 rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No files to download yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {d.items.map((item) => (
                <li key={item.lineId} className="rounded-md border border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
                    <p className="text-sm font-medium">{item.product}</p>
                    {canChange && (item.files || []).length > 0 && (
                      <Button type="button" variant="outline" size="sm" onClick={() => allowMore(item)} className="gap-1">
                        <Plus className="h-4 w-4" aria-hidden="true" /> Allow more
                      </Button>
                    )}
                  </div>
                  {(item.files || []).length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">This product has no files yet.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {item.files.map((f) => (
                        <li key={f.fileId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm">{f.name}</p>
                            <p className="text-xs text-muted-foreground">{[size(f.size), `version ${f.version || 1}`].filter(Boolean).join(" · ")}</p>
                          </div>
                          <p className={`text-xs ${f.left === 0 ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                            Used {f.used || 0}, {f.left || 0} left
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
