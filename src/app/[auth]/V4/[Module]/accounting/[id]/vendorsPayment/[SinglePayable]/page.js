"use client";

// One vendor payment (backend: controllers/authControllers.js RegisterPayables, SingleVendorPayment,
// VendorPayment_Patch, PayableDelete). A registered payment is PENDING: nothing has moved. When an
// accountant or an administrator posts it, in one transaction: the vendor is owed less, the bank
// account goes down, the bank statement gets its line and the journal Dr Accounts Payable /
// Cr Bank is posted. A posted payment can be reversed (the exact opposite); a pending one deleted.

import { useState } from "react";
import { useRouter } from "next/navigation";
import moment from "moment";
import { Banknote, CheckCircle2, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Dencrypt } from "../../../../../../../../../Functions/Functions";
import api from "@/lib/api";
import { SuccessToast, ErrorMessage } from "../../../../../../../../../Functions/Mics";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS = {
  pending: { label: "Pending: not posted yet", className: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30" },
  posted: { label: "Posted", className: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30" },
  reversed: { label: "Reversed", className: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30" },
  voided: { label: "Deleted", className: "bg-muted text-muted-foreground border-border" },
};

// what each action does, for the confirmation
const ACTIONS = {
  posted: {
    title: "Post this payment?",
    text: (p) => `${naira(p.Amount)} leaves ${p.bankAccount?.NAME || "the bank account"} and ${p.vendor?.Name || "the vendor"} is owed ${naira(p.Amount)} less. The bank statement line and the journal (Dr Accounts Payable, Cr Bank) are posted.`,
    button: "Post payment",
  },
  Reversed: {
    title: "Reverse this payment?",
    text: (p) => `The exact opposite is posted: ${naira(p.Amount)} goes back to ${p.bankAccount?.NAME || "the bank account"} and ${p.vendor?.Name || "the vendor"} is owed ${naira(p.Amount)} again (Dr Bank, Cr Accounts Payable).`,
    button: "Reverse payment",
    reason: true,
  },
  delete: {
    title: "Delete this payment?",
    text: () => "It was never posted, so nothing moves. It is kept as deleted in the vendor's records.",
    button: "Delete payment",
    reason: true,
  },
};

export default function Page({ data, userInfo }) {
  const payment = Dencrypt(data);
  const router = useRouter();
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!payment || !payment._id) {
    return (
      <section className="p-6 sm:p-10 bg-card text-card-foreground border rounded-xl shadow-sm text-center">
        <p className="text-sm text-muted-foreground">This vendor payment can&apos;t be found.</p>
      </section>
    );
  }

  const user = userInfo?.user || {};
  const canAct = user.isAccountant === true || user.isAdmin === true;
  const status = STATUS[payment.ledgerStatus] || { label: payment.ledgerStatus || "—", className: "" };
  const a = action ? ACTIONS[action] : null;

  const open = (name) => {
    setReason("");
    setAction(name);
  };

  const run = async () => {
    if (!a) return;
    if (a.reason && !reason.trim()) return;
    setBusy(true);
    const r = action === "delete"
      ? await api.del(`/api/Payable/${payment._id}`, { body: { reason: reason.trim() } })
      : await api.patch(`/api/Payable/update/${payment._id}`, { action, ...(a.reason ? { reason: reason.trim() } : {}) });
    setBusy(false);
    const name = action;
    setAction(null);
    if (!r.ok || !r.data?.message) return ErrorMessage(r.data?.error || r.error || "That didn't work. Nothing was changed.");
    SuccessToast(r.data.message);
    if (name === "delete") router.back();
    else router.refresh();
  };

  const log = Array.isArray(payment.ActivityLog) ? payment.ActivityLog.filter((l) => l && l.logMsg) : [];

  return (
    <section className="p-4 sm:p-6 md:p-10 bg-card text-card-foreground border shadow-sm rounded-xl space-y-8">
      <div className="flex flex-col items-center text-center gap-2">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Banknote className="h-8 w-8" />
        </span>
        <h2 className="text-xl sm:text-2xl font-semibold text-foreground break-words">{payment.vendor?.Name?.toUpperCase() || "Vendor"}</h2>
        <p className="text-sm text-muted-foreground font-medium">{payment.billReferenceNo?.toUpperCase()}</p>
        <p className="text-3xl font-bold text-foreground mt-1">{naira(payment.Amount)}</p>
        <Badge variant="outline" className={status.className}>{status.label}</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Detail label="Paid from" value={payment.bankAccount?.NAME || "Unavailable"} />
        <Detail label="Payment date" value={payment.PaymentDate ? moment(payment.PaymentDate).format("DD MMM YYYY") : "—"} />
        <Detail label="Registered by" value={payment.AccountatntId} />
        <Detail label="Posted on" value={payment.postingDate ? moment(payment.postingDate).format("DD MMM YYYY, HH:mm") : payment.ledgerStatus === "pending" ? "Not posted yet" : "—"} />
        {payment.ledgerStatus === "posted" && payment.Balance !== undefined && payment.Balance !== null && (
          <Detail label="Vendor balance after this payment" value={naira(payment.Balance)} />
        )}
        {payment.remarks && <Detail label="Remarks" value={payment.remarks} />}
      </div>

      {canAct && payment.ledgerStatus === "pending" && (
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => open("posted")}>
            <CheckCircle2 className="h-4 w-4" /> Post payment
          </Button>
          <Button variant="outline" className="text-red-700 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-500/40 dark:hover:bg-red-500/10" onClick={() => open("delete")}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
      )}
      {canAct && payment.ledgerStatus === "posted" && (
        <div className="flex justify-center">
          <Button variant="outline" className="text-orange-700 border-orange-200 hover:bg-orange-50 dark:text-orange-400 dark:border-orange-500/40 dark:hover:bg-orange-500/10" onClick={() => open("Reversed")}>
            <RotateCcw className="h-4 w-4" /> Reverse payment
          </Button>
        </div>
      )}
      {!canAct && payment.ledgerStatus === "pending" && (
        <p className="text-center text-sm text-muted-foreground">Waiting for an accountant or an administrator to post it.</p>
      )}

      {log.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">History</p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {log.map((l, i) => <li key={i} className="border-l-2 border-border pl-3">{l.logMsg}</li>)}
          </ul>
        </div>
      )}

      <Dialog open={Boolean(a)} onOpenChange={(v) => { if (!busy && !v) setAction(null); }}>
        <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
          {a && (
            <>
              <DialogHeader>
                <DialogTitle>{a.title}</DialogTitle>
                <DialogDescription>{a.text(payment)}</DialogDescription>
              </DialogHeader>
              {a.reason && (
                <div className="space-y-1.5">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why?" disabled={busy} maxLength={300} />
                </div>
              )}
              <DialogFooter>
                <Button variant="secondary" disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
                <Button
                  disabled={busy || (a.reason && !reason.trim())}
                  onClick={run}
                  className={`text-white ${action === "posted" ? "bg-emerald-600 hover:bg-emerald-700" : action === "delete" ? "bg-red-600 hover:bg-red-700" : "bg-orange-600 hover:bg-orange-700"}`}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {busy ? "Working…" : a.button}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-sm font-semibold text-muted-foreground mb-1">{label}</p>
      <p className="text-base text-foreground break-words">{value || "—"}</p>
    </div>
  );
}
