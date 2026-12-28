"use client";

// Bank accounts (backend lib/accounting/bankAccounts.js): the business's accounts with their
// balances; add an account (with its opening balance), transfer between two accounts, rename,
// and — administrators and the CFO — adjust an account to its bank statement balance, the
// difference going to a reason (bank charges, interest, opening balance or suspense). Reconcile
// (Components/Accounting/BankRec) matches an uploaded statement line by line. Every
// change posts a statement line and a journal; a balance is never typed in directly.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeftRight, ListChecks, Landmark, Loader2, Pencil, Plus, Scale } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorMessage, SuccessToast } from "../../../../../../../../Functions/Mics";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const todayKey = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export default function BankAccountsManager({ accounts = [], user }) {
  const params = useParams();
  const router = useRouter();
  const [dialog, setDialog] = useState(null); // { kind: "create" | "transfer" | "rename" | "adjust", account? }
  const canManage = Boolean(user?.isAdmin || user?.isCFO || user?.isAccountant);
  const canAdjust = Boolean(user?.isAdmin || user?.isCFO);
  const active = accounts.filter((a) => !a.inactive);
  const total = active.reduce((s, a) => s + (Number(a.Balance) || 0), 0);
  const done = (msg) => {
    setDialog(null);
    SuccessToast(msg);
    router.refresh();
  };

  return (
    <div className="space-y-4 p-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Bank accounts</h1>
          <p className="text-sm text-muted-foreground">
            {active.length} active · {naira(total)} in all
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setDialog({ kind: "create" })}>
              <Plus className="mr-1 h-4 w-4" />
              New account
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "transfer" })} disabled={active.length < 2}>
              <ArrowLeftRight className="mr-1 h-4 w-4" />
              Transfer
            </Button>
          </div>
        )}
      </div>

      {accounts.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <Landmark className="mx-auto mb-2 h-8 w-8" />
          No bank accounts yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <div key={a._id} className="flex flex-col justify-between gap-3 rounded-lg border p-4 shadow-sm">
              <Link href={`/${params.auth}/V4/accounting/accounting/Bank-Accounts/Bank-Accounts/${a._id}`} className="block">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.NAME}</p>
                    <p className="text-xs text-muted-foreground">
                      {[a.bankName, a.AccountNum].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {a.inactive && <Badge variant="outline">Off</Badge>}
                </div>
                <p className="mt-3 text-lg font-semibold tabular-nums">{naira(a.Balance)}</p>
              </Link>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/${params.auth}/V4/accounting/accounting/Bank-Accounts/Bank-Accounts/Reconcile/${a._id}`}>
                      <ListChecks className="mr-1 h-3.5 w-3.5" />
                      Reconcile
                    </Link>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "rename", account: a })}>
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Rename
                  </Button>
                  {canAdjust && (
                    <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "adjust", account: a })}>
                      <Scale className="mr-1 h-3.5 w-3.5" />
                      Adjust to statement
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {dialog?.kind === "create" && <CreateDialog onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "transfer" && <TransferDialog accounts={active} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "rename" && <RenameDialog account={dialog.account} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "adjust" && <AdjustDialog account={dialog.account} onClose={() => setDialog(null)} onDone={done} />}
    </div>
  );
}

function Shell({ title, children, onClose, onSubmit, busy, submitLabel, disabled }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">{children}</div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={busy || disabled}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

// one request key per dialog: a double click can't post twice (idempotency on the server)
function useSubmit(path, method = "post") {
  const [busy, setBusy] = useState(false);
  const [key] = useState(newKey);
  const submit = async (body) => {
    setBusy(true);
    const r = await api[method](path, body, { headers: { "Idempotency-Key": key } });
    setBusy(false);
    if (!r.ok) {
      ErrorMessage(r.error || "Something went wrong");
      return null;
    }
    return r.data;
  };
  return [submit, busy];
}

function CreateDialog({ onClose, onDone }) {
  const [f, setF] = useState({ NAME: "", AccountNum: "", bankName: "", openingBalance: "", date: todayKey() });
  const [submit, busy] = useSubmit("/api/bank-accounts");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Shell
      title="New bank account"
      onClose={onClose}
      busy={busy}
      submitLabel="Add account"
      disabled={!f.NAME.trim() || !f.AccountNum.trim()}
      onSubmit={async () => {
        const out = await submit({ ...f, openingBalance: Number(f.openingBalance) || 0 });
        if (out) onDone(`${f.NAME} added`);
      }}
    >
      <Field label="Account name">
        <Input value={f.NAME} onChange={set("NAME")} placeholder="e.g. Main Access" maxLength={80} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Account number">
          <Input value={f.AccountNum} onChange={set("AccountNum")} maxLength={30} />
        </Field>
        <Field label="Bank">
          <Input value={f.bankName} onChange={set("bankName")} placeholder="e.g. Access Bank" maxLength={80} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Opening balance (₦)" hint="As on the bank statement. Negative for an overdraft.">
          <Input type="number" step="0.01" value={f.openingBalance} onChange={set("openingBalance")} />
        </Field>
        <Field label="As at">
          <Input type="date" value={f.date} onChange={set("date")} />
        </Field>
      </div>
    </Shell>
  );
}

function TransferDialog({ accounts, onClose, onDone }) {
  const [f, setF] = useState({ from: "", to: "", amount: "", reference: "", date: todayKey(), note: "" });
  const [submit, busy] = useSubmit("/api/bank-accounts/transfer");
  const from = accounts.find((a) => a._id === f.from);
  const amount = Number(f.amount) || 0;
  const tooMuch = from && amount > Number(from.Balance);
  return (
    <Shell
      title="Transfer between accounts"
      onClose={onClose}
      busy={busy}
      submitLabel="Transfer"
      disabled={!f.from || !f.to || f.from === f.to || !(amount > 0) || tooMuch || !f.reference.trim()}
      onSubmit={async () => {
        const out = await submit({ ...f, amount });
        if (out) onDone(`${naira(amount)} transferred`);
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="From" hint={from ? `Balance ${naira(from.Balance)}` : undefined}>
          <AccountSelect accounts={accounts} value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
        </Field>
        <Field label="To">
          <AccountSelect accounts={accounts.filter((a) => a._id !== f.from)} value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₦)" hint={tooMuch ? "More than the account holds" : undefined}>
          <Input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setF((x) => ({ ...x, amount: e.target.value }))} />
        </Field>
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} />
        </Field>
      </div>
      <Field label="Reference" hint="The bank's transfer reference; each can be used once.">
        <Input value={f.reference} onChange={(e) => setF((x) => ({ ...x, reference: e.target.value }))} maxLength={40} />
      </Field>
      <Field label="Note (optional)">
        <Input value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} maxLength={300} />
      </Field>
    </Shell>
  );
}

function RenameDialog({ account, onClose, onDone }) {
  const [f, setF] = useState({ NAME: account.NAME || "", AccountNum: account.AccountNum || "", bankName: account.bankName || "", inactive: Boolean(account.inactive) });
  const [submit, busy] = useSubmit(`/api/bank-accounts/${account._id}`, "patch");
  return (
    <Shell
      title={`Edit ${account.NAME}`}
      onClose={onClose}
      busy={busy}
      submitLabel="Save"
      disabled={!f.NAME.trim() || !f.AccountNum.trim()}
      onSubmit={async () => {
        const out = await submit(f);
        if (out) onDone("Bank account updated");
      }}
    >
      <Field label="Account name">
        <Input value={f.NAME} onChange={(e) => setF((x) => ({ ...x, NAME: e.target.value }))} maxLength={80} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Account number">
          <Input value={f.AccountNum} onChange={(e) => setF((x) => ({ ...x, AccountNum: e.target.value }))} maxLength={30} />
        </Field>
        <Field label="Bank">
          <Input value={f.bankName} onChange={(e) => setF((x) => ({ ...x, bankName: e.target.value }))} maxLength={80} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={f.inactive} onChange={(e) => setF((x) => ({ ...x, inactive: e.target.checked }))} />
        Switched off (no new payments into or out of it)
      </label>
      <p className="text-xs text-muted-foreground">The balance changes only through payments, transfers and adjustments to the statement.</p>
    </Shell>
  );
}

// the backend refuses more than this as bank charges (bankAccounts.js BIG_CHARGE)
const BIG_CHARGE = 1000000;

function AdjustDialog({ account, onClose, onDone }) {
  const [reasons, setReasons] = useState([]);
  const [f, setF] = useState({ statementBalance: "", reason: "", note: "", date: todayKey() });
  const [submit, busy] = useSubmit(`/api/bank-accounts/${account._id}/adjust`);
  useEffect(() => {
    api.get("/api/bank-accounts/adjust-reasons").then((r) => r.ok && setReasons(r.data.reasons || []));
  }, []);
  const statement = f.statementBalance === "" ? null : Number(f.statementBalance);
  const diff = statement === null || !Number.isFinite(statement) ? null : Math.round((statement - Number(account.Balance)) * 100) / 100;
  return (
    <Shell
      title={`Adjust ${account.NAME} to the bank statement`}
      onClose={onClose}
      busy={busy}
      submitLabel="Post adjustment"
      disabled={diff === null || diff === 0 || !f.reason || !f.note.trim() || (f.reason === "bank-charges" && Math.abs(diff) > BIG_CHARGE)}
      onSubmit={async () => {
        const out = await submit({ ...f, statementBalance: statement });
        if (out) onDone(out.changed ? `Adjusted by ${naira(out.difference)}` : "Already matches the statement");
      }}
    >
      <p className="text-xs text-muted-foreground">BADE shows {naira(account.Balance)}. Enter the balance on the bank statement; the difference is posted to the reason you choose.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Statement balance (₦)">
          <Input type="number" step="0.01" value={f.statementBalance} onChange={(e) => setF((x) => ({ ...x, statementBalance: e.target.value }))} />
        </Field>
        <Field label="Statement date">
          <Input type="date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} />
        </Field>
      </div>
      {diff !== null && (
        <p className={diff ? "font-medium" : "text-muted-foreground"}>
          {diff ? `Difference: ${diff > 0 ? "+" : ""}${naira(diff)}` : "No difference: nothing to adjust."}
        </p>
      )}
      {Math.abs(diff || 0) > BIG_CHARGE && (
        <p className="text-xs text-amber-700">This is a large difference. Use Reconcile to find what it is; it can&apos;t be posted as bank charges.</p>
      )}
      <Field label="Reason">
        <Select value={f.reason} onValueChange={(v) => setF((x) => ({ ...x, reason: v }))}>
          <SelectTrigger>
            <SelectValue placeholder="Why is it different?" />
          </SelectTrigger>
          <SelectContent>
            {reasons.map((r) => (
              <SelectItem key={r.value} value={r.value} disabled={r.value === "bank-charges" && Math.abs(diff || 0) > BIG_CHARGE}>
                {r.label} → {r.account}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Explanation" hint="Kept with the adjustment for the audit trail.">
        <Textarea value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} maxLength={300} />
      </Field>
    </Shell>
  );
}

function AccountSelect({ accounts, value, onChange }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Choose" />
      </SelectTrigger>
      <SelectContent>
        {accounts.map((a) => (
          <SelectItem key={a._id} value={a._id}>
            {a.NAME} · {a.AccountNum}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
