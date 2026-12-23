"use client";

// Pay salaries straight to each employee's bank account through the business's own Paystack
// account (optional Payroll payouts app; backend lib/payroll/payouts.js):
//   GET  /api/payroll-payouts/payroll/:id            settings, each employee's account, progress
//   GET  /api/payroll-payouts/banks                  banks Paystack pays into
//   PUT  /api/payroll-payouts/accounts/:employeeId   { bankCode, bankName, accountNumber, confirmName? }
//   PUT  /api/payroll-payouts/settings               { bankAccountId } (admins)
//   POST /api/payroll-payouts/payroll/:id/pay        { bankAccount } (admins / CFO)
//   POST /api/payroll-payouts/payroll/:id/refresh
//   POST /api/payroll-payouts/payroll/:id/retry/:employeeId
// The Paystack account is the business's own, connected by BADE staff (V4/Bade-Collects).

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Landmark, Loader2, RefreshCw, Send, ShieldCheck } from "lucide-react";
import backendApi from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../../../../../Functions/Mics";
import FundPaystack from "@/app/Components/FundPaystack";

const naira = (v) => `₦${(Number(v) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS = {
  queued: ["Waiting", "secondary"],
  sending: ["Sending", "secondary"],
  unknown: ["Checking", "secondary"],
  pending: ["In progress", "secondary"],
  success: ["Paid", "default"],
  failed: ["Failed", "destructive"],
  reversed: ["Reversed", "destructive"],
};

async function call(path, { method = "GET", body, idempotent = false } = {}) {
  const r = await backendApi(`/api${path}`, {
    method,
    headers: idempotent ? { "idempotency-key": `${method}-${path}-${crypto.randomUUID()}` } : {},
    body: body || undefined,
  });
  if (!r.ok) throw Object.assign(new Error(r.error || r.data?.error || "Something went wrong"), { status: r.status });
  return r.data || {};
}

export default function PaystackPayouts({ payrollId, user, onPaid }) {
  const { auth } = useParams() || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [banks, setBanks] = useState(null);
  const [ledgers, setLedgers] = useState([]);
  const [editing, setEditing] = useState(null); // employee whose account is being set
  const [form, setForm] = useState({ bankCode: "", accountNumber: "" });
  const [confirm, setConfirm] = useState(null); // { accountName, employeeName, message }
  const [payOpen, setPayOpen] = useState(false);
  const [ledger, setLedger] = useState("");

  const isAdmin = Boolean(user?.isAdmin);
  // payroll is for HR managers and admins only (the server enforces it)
  const canPay = Boolean(user?.isAdmin || user?.isHRM);
  const canAccounts = canPay;

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await call(`/payroll-payouts/payroll/${payrollId}`));
    } catch (err) {
      setError(err.message);
    }
  }, [payrollId]);
  useEffect(() => {
    load();
  }, [load]);

  // while transfers are in progress, ask again every 30 seconds
  useEffect(() => {
    if (data?.payout?.status !== "processing") return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [data?.payout?.status, load]);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusy("");
    }
  };

  const openAccount = (e) =>
    run(`acc-${e.employeeId}`, async () => {
      if (!banks) setBanks((await call("/payroll-payouts/banks")).banks || []);
      setForm({ bankCode: e.account?.bankCode || "", accountNumber: "" });
      setConfirm(null);
      setEditing(e);
    });

  const saveAccount = (confirmName = false) =>
    run("save-account", async () => {
      const bank = (banks || []).find((b) => b.code === form.bankCode);
      const r = await call(`/payroll-payouts/accounts/${editing.employeeId}`, {
        method: "PUT",
        idempotent: true,
        body: { bankCode: form.bankCode, bankName: bank?.name || "", accountNumber: form.accountNumber, confirmName },
      });
      if (r.needsConfirmation) return setConfirm(r);
      SuccessToast(`Account saved: ${r.account.accountName}`);
      setEditing(null);
      setConfirm(null);
      await load();
    });

  const openPay = () =>
    run("open-pay", async () => {
      const list = await call("/Bank/Accounts");
      setLedgers(Array.isArray(list) ? list : []);
      setLedger(data?.settings?.bankAccountId || "");
      setPayOpen(true);
    });

  const pay = () =>
    run("pay", async () => {
      // the books' Paystack account is remembered for next time (admins)
      if (isAdmin && ledger && ledger !== data?.settings?.bankAccountId) {
        await call("/payroll-payouts/settings", { method: "PUT", idempotent: true, body: { bankAccountId: ledger } });
      }
      const r = await call(`/payroll-payouts/payroll/${payrollId}/pay`, { method: "POST", idempotent: true, body: { bankAccount: ledger } });
      setData(r);
      setPayOpen(false);
      SuccessToast("Salaries sent to Paystack. Each transfer's result shows here as Paystack confirms it.");
      onPaid && onPaid();
    });

  const refresh = () => run("refresh", async () => setData(await call(`/payroll-payouts/payroll/${payrollId}/refresh`, { method: "POST" })));
  const retry = (e) =>
    run(`retry-${e.employeeId}`, async () => {
      setData(await call(`/payroll-payouts/payroll/${payrollId}/retry/${e.employeeId}`, { method: "POST", idempotent: true }));
      SuccessToast(`${e.name}'s salary was sent again.`);
    });

  const toPay = useMemo(() => (data?.employees || []).filter((e) => e.net > 0), [data]);
  const notReady = toPay.filter((e) => !e.ready);

  if (error) return null; // no access, or the payroll isn't there: the page shows its own state
  if (!data) return null;
  const s = data.settings || {};

  if (!s.available) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Landmark className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Pay salaries straight into each employee&apos;s bank account from your Paystack account with the <b>Payroll payouts</b> app (₦30,000, paid once).
            </p>
          </div>
          {isAdmin && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/${auth}/Apps`}>App store</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const payout = data.payout;
  const pendingPayroll = data.payrollStatus === "Pending" && !payout;

  return (
    <Card>
      <CardHeader className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Landmark className="h-5 w-5" /> Pay through Paystack
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            {payout && (
              <Button size="sm" variant="outline" className="gap-2" onClick={refresh} disabled={Boolean(busy)}>
                {busy === "refresh" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Check now
              </Button>
            )}
            {pendingPayroll && canPay && (
              <Button size="sm" className="gap-2" onClick={openPay} disabled={Boolean(busy) || !s.connected || notReady.length > 0 || !toPay.length || (data.funding && !data.funding.enough && data.funding.balance !== null)}>
                <Send className="h-4 w-4" /> Pay {naira(data.total)} through Paystack
              </Button>
            )}
          </div>
        </div>
        <CardDescription>
          {!s.connected ? (
            <>
              This needs your own Paystack account. Contact BADE support and we&apos;ll connect it for you. Switch off transfer OTP in Paystack (Preferences → Transfers) so salaries can be sent from BADE.
            </>
          ) : payout ? (
            `${payout.counts.success} paid · ${payout.counts.pending} in progress · ${payout.counts.failed} failed. Failed transfers go back into your Paystack bank account in the books; fix the account and retry.`
          ) : notReady.length ? (
            `${notReady.length} employee${notReady.length > 1 ? "s need" : " needs"} a checked bank account before the payroll can be paid.`
          ) : (
            `Each employee's net pay goes to their account from your Paystack balance (${s.mode === "live" ? "live" : "test"} account). Paystack charges its transfer fee per payment.`
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* the business's own Paystack balance must cover it first (backend lib/payroll/funding.js) */}
        {pendingPayroll && canPay && data.funding && (
          <FundPaystack funding={data.funding} paystackBank={data.funding.paystackBank} canRecord={canAccounts} checking={busy === "check"} onCheck={() => run("check", load)} />
        )}
        <div className="divide-y rounded-md border">
          {toPay.map((e) => {
            const st = e.payout ? STATUS[e.payout.status] || [e.payout.status, "secondary"] : null;
            return (
              <div key={e.employeeId} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{e.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.account ? (
                      <>
                        {e.account.bankName} ••••{e.account.accountEnd} · {e.account.accountName}
                        {!e.account.nameMatches && <span className="ml-1 text-amber-600">(name confirmed by hand)</span>}
                        {!e.ready && <span className="ml-1 text-amber-600">(check it again)</span>}
                      </>
                    ) : (
                      <span className="text-amber-600">No bank account for payouts</span>
                    )}
                  </p>
                  {e.payout?.reason && <p className="text-xs text-red-600">{e.payout.reason}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{naira(e.payout?.amount ?? e.net)}</span>
                  {st && <Badge variant={st[1]}>{st[0]}</Badge>}
                  {e.payout?.status === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  {canAccounts && (!e.payout || ["failed", "reversed"].includes(e.payout.status)) && (
                    <Button size="sm" variant="outline" onClick={() => openAccount(e)} disabled={Boolean(busy)}>
                      {busy === `acc-${e.employeeId}` && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                      {e.account ? "Change account" : "Add account"}
                    </Button>
                  )}
                  {canPay && ["failed", "reversed"].includes(e.payout?.status) && (
                    <Button size="sm" onClick={() => retry(e)} disabled={Boolean(busy) || !e.ready || !e.payout.refunded} title={!e.payout.refunded ? "Being put back in the books…" : undefined}>
                      {busy === `retry-${e.employeeId}` && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                      Retry
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>

      {/* an employee's bank account */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.name}: bank account</DialogTitle>
            <DialogDescription>Paystack checks the account and shows the name on it before it is saved.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="pp-bank">Bank</Label>
              <select id="pp-bank" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.bankCode} onChange={(ev) => { setForm((f) => ({ ...f, bankCode: ev.target.value })); setConfirm(null); }}>
                <option value="">Choose the bank</option>
                {(banks || []).map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pp-acct">Account number</Label>
              <Input id="pp-acct" inputMode="numeric" maxLength={10} value={form.accountNumber} onChange={(ev) => { setForm((f) => ({ ...f, accountNumber: ev.target.value.replace(/\D/g, "") })); setConfirm(null); }} placeholder="10 digits" />
            </div>
            {confirm && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{confirm.message}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy === "save-account"}>
              Cancel
            </Button>
            {confirm ? (
              <Button variant="destructive" onClick={() => saveAccount(true)} disabled={busy === "save-account"}>
                {busy === "save-account" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                It&apos;s the right account: save it
              </Button>
            ) : (
              <Button onClick={() => saveAccount(false)} disabled={busy === "save-account" || !form.bankCode || form.accountNumber.length !== 10}>
                {busy === "save-account" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                <ShieldCheck className="mr-1 h-4 w-4" /> Check and save
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* paying */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pay salaries through Paystack</DialogTitle>
            <DialogDescription>
              {toPay.length} transfer{toPay.length === 1 ? "" : "s"}, {naira(data.total)} in all, from your Paystack balance. This can&apos;t be undone: the money goes to the employees&apos; accounts.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="pp-ledger">Your Paystack balance in the books</Label>
            <select id="pp-ledger" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={ledger} onChange={(ev) => setLedger(ev.target.value)}>
              <option value="">Choose the bank account</option>
              {ledgers.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.NAME || a.name} {a.Balance != null ? `(${naira(a.Balance)})` : ""}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">The salaries are posted from this account, like paying the payroll by hand.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)} disabled={busy === "pay"}>
              Cancel
            </Button>
            <Button onClick={pay} disabled={busy === "pay" || !ledger}>
              {busy === "pay" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
              Send {naira(data.total)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
