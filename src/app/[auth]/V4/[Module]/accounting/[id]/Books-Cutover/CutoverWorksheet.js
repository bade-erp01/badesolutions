"use client";

// Books cut-over (backend lib/accounting/cutover.js): the opening balances at the day before the
// cut-over. Accountants / admins / the CFO enter each bank account's statement balance (and
// correct any ledger figure that is wrong) and save; the CFO approves that exact version; an
// administrator or the CFO posts it after the last month's close. Posting writes one opening
// journal, sets each bank account to its statement figure, gives each bank account its own
// ledger account and locks the books up to the day before. Opening this page changes nothing.

import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, CalendarCheck, Landmark, Loader2, Lock, Save, Send } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../../../../Functions/Mics";

const naira = (n) => `${Number(n) < 0 ? "−" : ""}₦${Math.abs(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "");
const STATUS = {
  "not started": { label: "Not started", variant: "outline" },
  draft: { label: "Draft: waiting for the CFO", variant: "secondary" },
  approved: { label: "Approved by the CFO", variant: "default" },
  posting: { label: "Posting (stopped part-way: post again to finish)", variant: "destructive" },
  posted: { label: "Posted", variant: "default" },
};

export default function CutoverWorksheet({ user }) {
  const [sheet, setSheet] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [edits, setEdits] = useState({}); // key → { opening, note }
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null); // "approve" | "post"
  const canPrepare = Boolean(user?.isAdmin || user?.isCFO || user?.isAccountant);
  const canApprove = Boolean(user?.isCFO);
  const canPost = Boolean(user?.isAdmin || user?.isCFO);

  const load = useCallback(async () => {
    const r = await api.get("/api/accounting/cutover");
    if (!r.ok) return setLoadError(r.error || "Couldn't load the cut-over");
    setLoadError("");
    setSheet(r.data);
    setEdits({});
  }, []);
  useEffect(() => { load(); }, [load]);

  const posted = sheet?.status === "posted" || sheet?.status === "posting";
  const dirty = Object.keys(edits).length > 0;
  const value = (r) => (edits[r.key]?.opening !== undefined ? edits[r.key].opening : String(r.opening));
  const noteOf = (r) => (edits[r.key]?.note !== undefined ? edits[r.key].note : r.note || "");
  const setEdit = (r, field, v) => setEdits((e) => ({ ...e, [r.key]: { opening: value(r), note: noteOf(r), ...e[r.key], [field]: v } }));

  // names for the journal preview
  const names = useMemo(() => {
    const m = new Map();
    for (const r of sheet?.rows || []) if (r.accountId) m.set(String(r.accountId), `${r.code ? `${r.code} ` : ""}${r.name}`);
    if (sheet?.openingBalanceEquity?.accountId) m.set(String(sheet.openingBalanceEquity.accountId), "Opening Balance Equity");
    return m;
  }, [sheet]);
  const accountName = (id) => names.get(String(id)) || (String(id).startsWith("new:") ? String(id).slice(4) : "Bank");

  const save = async () => {
    const lines = [];
    for (const [key, e] of Object.entries(edits)) {
      const n = Number(String(e.opening).replace(/,/g, ""));
      if (!Number.isFinite(n)) return ErrorMessage("Enter numbers only (a minus sign for an overdrawn account)");
      lines.push({ key, opening: n, note: e.note || "" });
    }
    setBusy("save");
    const r = await api.put("/api/accounting/cutover", { lines });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Couldn't save");
    SuccessToast(sheet?.status === "approved" ? "Saved. The CFO must approve it again." : "Saved. The CFO can now review and approve it.");
    setSheet(r.data);
    setEdits({});
  };

  const act = async (kind) => {
    setBusy(kind);
    const r = kind === "approve"
      ? await api.post("/api/accounting/cutover/approve", { version: sheet.version }, { headers: { "Idempotency-Key": newKey() } })
      : await api.post("/api/accounting/cutover/post", {}, { headers: { "Idempotency-Key": newKey() } });
    setBusy("");
    setConfirm(null);
    if (!r.ok) {
      ErrorMessage(r.error || "Something went wrong");
      return load();
    }
    SuccessToast(kind === "approve" ? "Opening balances approved" : "Cut-over posted: the books are locked up to " + r.data.asAt);
    setSheet(r.data);
    setEdits({});
  };

  if (loadError) return <div className="p-6 text-sm text-destructive">{loadError}</div>;
  if (!sheet) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading the worksheet…</div>;

  const st = STATUS[sheet.status] || STATUS["not started"];
  const banks = sheet.rows.filter((r) => r.kind === "bank");
  const groups = ["Assets", "Liabilities", "Equity"].map((g) => [g, sheet.rows.filter((r) => r.group === g)]).filter(([, rows]) => rows.length);
  const obe = sheet.openingBalanceEquity?.change || 0;
  const editable = canPrepare && !posted;

  return (
    <div className="space-y-5 p-1">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold"><CalendarCheck className="h-5 w-5" />Books cut-over: {sheet.day}</h1>
          <p className="text-sm text-muted-foreground">Opening balances as at the end of {sheet.asAt}. Everything before is locked once this is posted.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={st.variant}>{st.label}</Badge>
            {sheet.version > 0 && <span>Version {sheet.version}</span>}
            {sheet.preparedBy && <span>· prepared by {sheet.preparedBy} {when(sheet.preparedAt)}</span>}
            {sheet.approvedBy && <span>· approved by {sheet.approvedBy} {when(sheet.approvedAt)}</span>}
            {sheet.postedBy && <span>· posted by {sheet.postedBy} {when(sheet.postedAt)}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {editable && (
            <Button size="sm" onClick={save} disabled={!dirty || !!busy}>
              {busy === "save" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
              Save
            </Button>
          )}
          {canApprove && sheet.status === "draft" && (
            <Button size="sm" variant="outline" onClick={() => setConfirm("approve")} disabled={dirty || !!busy}>
              <BadgeCheck className="mr-1 h-4 w-4" />Approve (CFO)
            </Button>
          )}
          {canPost && (sheet.status === "approved" || sheet.status === "posting") && (
            <Button size="sm" variant="destructive" onClick={() => setConfirm("post")} disabled={dirty || !!busy}>
              <Send className="mr-1 h-4 w-4" />{sheet.status === "posting" ? "Finish posting" : "Post the cut-over"}
            </Button>
          )}
        </div>
      </div>

      {!posted && (
        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <p className="font-medium">What to do</p>
          <ol className="ml-4 list-decimal space-y-0.5 text-muted-foreground">
            <li>Enter each bank account&apos;s balance from its bank statement at the end of {sheet.asAt} (cash accounts: the cash count). Use a minus sign for an overdrawn account; 0 for an account that is closed.</li>
            <li>Correct any other figure that is wrong (stock from the count, supplier balances, VAT). Add a note to explain a change. Then save.</li>
            <li>The CFO checks the figures and the Opening Balance Equity below, and approves. Any change after that needs approving again.</li>
            <li>After the {sheet.asAt.slice(0, 7)} month-end close (at 01:15 on the day set on the Income Statement page), an administrator or the CFO posts it.</li>
          </ol>
        </div>
      )}

      {/* bank accounts */}
      <section className="rounded-lg border">
        <h2 className="flex items-center gap-2 border-b px-3 py-2 text-sm font-semibold"><Landmark className="h-4 w-4" />Bank accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-3 py-2 text-left">Account</th>
                <th className="px-3 py-2 text-right">BADE balance</th>
                <th className="px-3 py-2 text-right">Bank statement balance</th>
                <th className="px-3 py-2 text-right">Difference</th>
                <th className="px-3 py-2 text-left">Note</th>
              </tr>
            </thead>
            <tbody>
              {banks.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">No bank accounts</td></tr>}
              {banks.map((r) => {
                const v = Number(String(value(r)).replace(/,/g, ""));
                const diff = Number.isFinite(v) ? v - r.bade : 0;
                return (
                  <tr key={r.key} className="border-b last:border-0">
                    <td className="px-3 py-2">{r.name} {r.inactive && <Badge variant="outline" className="ml-1">Off</Badge>}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{naira(r.bade)}</td>
                    <td className="px-3 py-2 text-right">
                      {editable ? <Input className="ml-auto h-8 w-44 text-right tabular-nums" inputMode="decimal" value={value(r)} onChange={(e) => setEdit(r, "opening", e.target.value)} /> : <span className="tabular-nums">{naira(r.opening)}</span>}
                    </td>
                    <td className={`px-3 py-2 text-right tabular-nums ${Math.abs(diff) >= 0.01 ? "font-medium text-amber-600" : "text-muted-foreground"}`}>{naira(diff)}</td>
                    <td className="px-3 py-2">{editable ? <Input className="h-8 min-w-40" value={noteOf(r)} placeholder="e.g. statement 30 Nov" onChange={(e) => setEdit(r, "note", e.target.value)} /> : <span className="text-muted-foreground">{r.note}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">Bank in the ledger at the cut-over: {naira(sheet.bankLedger)}</p>
      </section>

      {/* other balance sheet accounts */}
      {groups.map(([g, rows]) => (
        <section key={g} className="rounded-lg border">
          <h2 className="border-b px-3 py-2 text-sm font-semibold">{g}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-3 py-2 text-left">Account</th>
                  <th className="px-3 py-2 text-right">Ledger</th>
                  <th className="px-3 py-2 text-right">Opening balance</th>
                  <th className="px-3 py-2 text-left">Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b last:border-0">
                    <td className="px-3 py-2">{r.code} {r.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{naira(r.ledger)}</td>
                    <td className="px-3 py-2 text-right">
                      {editable && r.editable
                        ? <Input className="ml-auto h-8 w-44 text-right tabular-nums" inputMode="decimal" value={value(r)} onChange={(e) => setEdit(r, "opening", e.target.value)} />
                        : <span className="inline-flex items-center gap-1 tabular-nums" title={r.lockedBecause || ""}>{!r.editable && <Lock className="h-3 w-3 text-muted-foreground" />}{naira(r.opening)}</span>}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {editable && r.editable ? <Input className="h-8 min-w-40" value={noteOf(r)} onChange={(e) => setEdit(r, "note", e.target.value)} /> : r.lockedBecause || r.note}
                      {r.subledger !== undefined && <div>Customers owe {naira(r.subledger)}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {/* the journal */}
      <section className="rounded-lg border">
        <h2 className="border-b px-3 py-2 text-sm font-semibold">Opening journal {dirty && <span className="font-normal text-amber-600">(save to see your changes)</span>}</h2>
        <div className="flex flex-wrap items-baseline gap-2 px-3 pt-3">
          <span className="text-sm text-muted-foreground">Opening Balance Equity (the balancing figure the CFO signs off):</span>
          <span className={`text-lg font-bold tabular-nums ${obe < 0 ? "text-destructive" : ""}`}>{naira(obe)}</span>
        </div>
        {sheet.journal.entries.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">The ledger already matches every opening balance: nothing to post.</p>
        ) : (
          <div className="overflow-x-auto p-3">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b"><th className="py-1 text-left">Account</th><th className="py-1 text-right">Debit</th><th className="py-1 text-right">Credit</th><th className="py-1 pl-3 text-left">Why</th></tr>
              </thead>
              <tbody>
                {sheet.journal.entries.map((e, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="py-1">{accountName(e.account)}</td>
                    <td className="py-1 text-right tabular-nums">{e.type === "debit" ? naira(e.amount) : ""}</td>
                    <td className="py-1 text-right tabular-nums">{e.type === "credit" ? naira(e.amount) : ""}</td>
                    <td className="py-1 pl-3 text-xs text-muted-foreground">{e.memo}</td>
                  </tr>
                ))}
                <tr className="font-semibold"><td className="py-1">Total</td><td className="py-1 text-right tabular-nums">{naira(sheet.journal.debit)}</td><td className="py-1 text-right tabular-nums">{naira(sheet.journal.credit)}</td><td /></tr>
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">Dated {sheet.day} 00:00. Balance sheet accounts only: the income statement is not affected.</p>
          </div>
        )}
      </section>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm === "approve" ? "Approve these opening balances?" : "Post the cut-over?"}</DialogTitle>
          </DialogHeader>
          {confirm === "approve" ? (
            <p className="text-sm text-muted-foreground">
              You approve version {sheet.version}: the bank statement balances, the other opening balances and an Opening Balance Equity of <b>{naira(obe)}</b>.
              If anything changes after this, it needs your approval again.
            </p>
          ) : (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>This posts the opening journal dated {sheet.day}, sets each bank account to its statement balance, gives each bank account its own ledger account and <b>locks the books up to {sheet.asAt}</b>.</p>
              <p>It can only be posted after the {sheet.asAt.slice(0, 7)} month-end close. It can&apos;t be undone from here.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)} disabled={!!busy}>Cancel</Button>
            <Button variant={confirm === "post" ? "destructive" : "default"} onClick={() => act(confirm)} disabled={!!busy}>
              {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              {confirm === "approve" ? "Approve" : "Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
