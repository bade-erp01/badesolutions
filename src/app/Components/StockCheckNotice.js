"use client";

// Stock safety net on an invoice (backend: controllers/billStock.js, lib/inventory/stockSweep.js).
// Shows when the invoice's stock was never taken out, a cancelled invoice's stock was never put
// back, or a partial return doesn't match its stock movements, with "Redo stock adjustment" for
// administrators and invoicers (signed with the ops code).
// Also says when the automatic check fixed it.

import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { ExclamationTriangleIcon, CheckCircleIcon, ArrowPathIcon } from "@heroicons/react/24/solid";
import api from "@/lib/api";
import { ErrorMessage, SuccessToast, plsWait } from "../../../Functions/Mics";
import { escapeHtml } from "@/lib/security/escapeHtml";

const CHECKED = ["ORDER", "INVOICE", "CANCELLED", "LOCKED"];
const day = (d) => (d ? new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "");

export default function StockCheckNotice({ bill, onFixed }) {
  const [state, setState] = useState(null);
  const status = String(bill?.billStatus || "").toUpperCase();
  const id = bill?._id;

  const load = useCallback(async () => {
    if (!id || !CHECKED.includes(status)) return;
    const r = await api.get(`/api/Bill/${id}/stockCheck`);
    if (r.ok) setState(r.data);
  }, [id, status]);

  useEffect(() => {
    load();
  }, [load]);

  const askOps = async () => {
    const { value } = await Swal.fire({
      title: "Enter your Operational Code",
      input: "password",
      inputLabel: "This adjusts the stock of the invoice's warehouse.",
      inputPlaceholder: "Provide OPS CODE",
      inputAutoFocus: true,
      showCancelButton: true,
      inputValidator: (v) => (!v ? "You need to enter your code!" : undefined),
    });
    return value || null;
  };

  const redo = async () => {
    const issue = state?.issue;
    if (!issue) return;
    const list = (issue.lines || []).map((l) => `<li>${escapeHtml(l.name)}: ${escapeHtml(l.cartons)} carton(s)${l.pieces ? `, ${escapeHtml(l.pieces)} piece(s)` : ""}</li>`).join("");
    const go = await Swal.fire({
      icon: "question",
      title: issue.kind === "return" ? "Put the stock back?" : "Take the stock out?",
      html: `<p style="font-size:14px">${issue.kind === "return" ? "These lines go back into" : "These lines come out of"} the invoice's warehouse:</p><ul style="font-size:13px;text-align:left;margin:8px 0 0 18px;list-style:disc">${list}</ul>`,
      showCancelButton: true,
      confirmButtonText: "Continue",
    });
    if (!go.isConfirmed) return;
    const ops = await askOps();
    if (!ops) return;

    plsWait("Adjusting the stock…");
    let r = await api.post(`/api/Bill/${id}/stockRedo`, { ops });
    Swal.close();
    if (!r.ok && r.data?.needsConfirm) {
      const sure = await Swal.fire({
        icon: "warning",
        title: "Have you checked the stock?",
        html: `<p style="font-size:14px">${escapeHtml(r.data.error || "")}</p><p style="font-size:13px;margin-top:8px">Only continue if you have checked that these goods are still counted in the warehouse.</p>`,
        showCancelButton: true,
        confirmButtonText: "Yes, I checked: continue",
      });
      if (!sure.isConfirmed) return;
      plsWait("Adjusting the stock…");
      r = await api.post(`/api/Bill/${id}/stockRedo`, { ops, confirm: true });
      Swal.close();
    }
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The stock could not be adjusted.");
    SuccessToast(r.data?.message || "Stock adjusted");
    await load();
    onFixed?.();
  };

  if (!state) return null;
  const { issue, stockCheck, canRedo } = state;

  if (!issue) {
    if (stockCheck?.state !== "fixed") return null;
    return (
      <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
        <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {stockCheck.reason}
          {stockCheck.by ? ` by ${stockCheck.by}` : ""}
          {stockCheck.at ? ` on ${day(stockCheck.at)}` : ""}. It had been missed when this invoice was processed.
        </span>
      </div>
    );
  }

  const manual = issue.kind === "partial" || issue.kind === "mismatch";
  return (
    <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <div className="flex items-start gap-2">
        <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold">{issue.kind === "return" ? "Stock not put back" : issue.kind === "sale" ? "Stock not taken out" : "Stock needs checking"}</p>
          <p className="mt-1">{issue.reason}.</p>
          {issue.short?.length > 0 && (
            <p className="mt-1 text-xs">Short now: {issue.short.map((s) => `${s.name} (needs ${s.need}, has ${s.have ?? "no stock row"})`).join("; ")}</p>
          )}
          {manual && <p className="mt-1 text-xs">Correct it with a stock adjustment after counting the goods; this can&apos;t be redone automatically.</p>}
          {!manual && !canRedo && <p className="mt-1 text-xs">Ask an administrator or an invoicer to redo it.</p>}
        </div>
        {!manual && canRedo && (
          <button
            type="button"
            onClick={redo}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Redo stock adjustment
          </button>
        )}
      </div>
    </div>
  );
}
