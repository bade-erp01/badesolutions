"use client";

// An online-store customer cancelled this order, or asked to (backend lib/store/cancel.js).
//   requested  approve = cancel the order as usual (the customer is emailed); or Decline here
//              with a note the customer gets by email
//   cancelled / approved / declined: shown for the record (refund due when they had paid)

import { useState } from "react";
import moment from "moment";
import { askFor } from "@/lib/feedback";
import api from "@/lib/api";
import { ErrorMessage, SuccessToast } from "../../../../../../../Functions/Mics";

const when = (d) => (d ? moment(d).format("DD MMM YYYY, hh:mm A") : "");

export default function CustomerCancelBanner({ bill, onChange }) {
  const [busy, setBusy] = useState(false);
  const cc = bill?.customerCancel;
  if (!cc || !cc.status) return null;

  const decline = async () => {
    const answer = await askFor({
      title: "Decline the cancellation request",
      fields: [
        {
          name: "note",
          type: "textarea",
          label: "Tell the customer why (they get it by email)",
          placeholder: "e.g. The order has already been dispatched to you.",
          maxLength: 300,
        },
      ],
      confirmText: "Decline request",
      validate: (values) => (!values.note || values.note.trim().length < 3 ? "Write a short reason" : undefined),
    });
    if (!answer) return;
    const note = answer.note;
    setBusy(true);
    const r = await api.post(`/api/online-orders/${bill._id}/cancel-request/decline`, { note: note.trim() });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Couldn't decline the request");
    SuccessToast(r.data?.message || "Request declined");
    onChange?.({ ...bill, customerCancel: r.data.customerCancel });
  };

  if (cc.status === "requested") {
    return (
      <section className="mb-6 rounded-md border-l-4 border-amber-500 bg-amber-50 px-4 py-3 dark:bg-amber-950/30" aria-label="Customer cancellation request">
        <p className="text-xs font-semibold uppercase text-amber-800 dark:text-amber-300">The customer asked to cancel this order</p>
        <p className="mt-1 text-sm text-amber-950 dark:text-amber-100">
          {when(cc.at)} · Reason: {cc.reason}
          {cc.refundDue ? " · They have already paid: a refund will be due if you cancel." : ""}
        </p>
        <p className="mt-2 text-xs text-amber-900/80 dark:text-amber-200/80">
          To approve, cancel the order as usual; the customer is emailed. Otherwise decline it and say why.
        </p>
        <button
          type="button"
          onClick={decline}
          disabled={busy}
          className="mt-3 inline-flex h-8 items-center rounded-md border border-amber-600 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:text-amber-100 dark:hover:bg-amber-900/40"
        >
          {busy ? "Declining…" : "Decline request"}
        </button>
      </section>
    );
  }

  const text = {
    cancelled: `Cancelled by the customer from the online store on ${when(cc.at)}. Reason: ${cc.reason}`,
    approved: `The customer asked to cancel on ${when(cc.at)} (${cc.reason}); approved by ${cc.decidedBy || "staff"} on ${when(cc.decidedAt)}.`,
    declined: `The customer asked to cancel on ${when(cc.at)} (${cc.reason}); declined by ${cc.decidedBy || "staff"} on ${when(cc.decidedAt)}: ${cc.note || ""}`,
  }[cc.status];
  if (!text) return null;
  return (
    <section className="mb-6 rounded-md border-l-4 border-border bg-muted/50 px-4 py-3" aria-label="Customer cancellation">
      <p className="text-xs font-semibold uppercase text-muted-foreground">Online-store cancellation</p>
      <p className="mt-1 text-sm">{text}</p>
      {cc.refundDue && cc.status !== "declined" && (
        <p className="mt-1 text-sm font-medium text-red-700 dark:text-red-300">The customer had paid: refund due (done by hand).</p>
      )}
    </section>
  );
}
