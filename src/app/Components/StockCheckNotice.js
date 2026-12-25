"use client";

// Stock safety net on an invoice (backend: controllers/billStock.js, lib/inventory/stockSweep.js).
// Shows when the invoice's stock was never taken out, a cancelled invoice's stock was never put
// back, or a partial return doesn't match its stock movements, with "Redo stock adjustment" for
// administrators and invoicers (signed with the ops code).
// Also says when the automatic check fixed it.
// Right after posting, cancelling or a return the stock is still being updated (`pending`): nothing
// is shown, and it asks again until that is over.

import { useCallback, useEffect, useState } from "react";
import { ExclamationTriangleIcon, CheckCircleIcon, ArrowPathIcon } from "@heroicons/react/24/solid";
import api from "@/lib/api";
import { askFor, closeWait, confirm } from "@/lib/feedback";
import { ErrorMessage, SuccessToast, plsWait } from "../../../Functions/Mics";

const CHECKED = ["ORDER", "INVOICE", "CANCELLED", "LOCKED"];
const RECHECK_MS = 30 * 1000;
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

  useEffect(() => {
    if (!state?.pending) return;
    const timer = setTimeout(load, RECHECK_MS);
    return () => clearTimeout(timer);
  }, [state, load]);

  const askOps = async () => {
    const values = await askFor({
      title: "Enter your Operational Code",
      confirmText: "OK",
      fields: [
        {
          name: "ops",
          type: "password",
          label: "This adjusts the stock of the invoice's warehouse.",
          placeholder: "Provide OPS CODE",
        },
      ],
      validate: (v) => (!v.ops ? "You need to enter your code!" : undefined),
    });
    return values?.ops || null;
  };

  const redo = async () => {
    const issue = state?.issue;
    if (!issue) return;
    const go = await confirm({
      icon: "question",
      title: issue.kind === "return" ? "Put the stock back?" : "Take the stock out?",
      content: (
        <>
          <p>{issue.kind === "return" ? "These lines go back into" : "These lines come out of"} the invoice&apos;s warehouse:</p>
          <ul className="mt-2 ml-[18px] list-disc text-left text-[13px]">
            {(issue.lines || []).map((l, i) => (
              <li key={i}>
                {String(l.name ?? "")}: {String(l.cartons ?? "")} carton(s){l.pieces ? `, ${l.pieces} piece(s)` : ""}
              </li>
            ))}
          </ul>
        </>
      ),
      confirmText: "Continue",
    });
    if (!go) return;
    const ops = await askOps();
    if (!ops) return;

    plsWait("Adjusting the stock…");
    let r = await api.post(`/api/Bill/${id}/stockRedo`, { ops });
    closeWait();
    if (!r.ok && r.data?.needsConfirm) {
      const sure = await confirm({
        icon: "warning",
        title: "Have you checked the stock?",
        content: (
          <>
            <p>{String(r.data.error || "")}</p>
            <p className="mt-2 text-[13px]">Only continue if you have checked that these goods are still counted in the warehouse.</p>
          </>
        ),
        confirmText: "Yes, I checked: continue",
      });
      if (!sure) return;
      plsWait("Adjusting the stock…");
      r = await api.post(`/api/Bill/${id}/stockRedo`, { ops, confirm: true });
      closeWait();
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
