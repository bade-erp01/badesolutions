"use client";

// Chart of accounts (backend lib/accounting/chartView.js): accounts grouped as on the statements
// (assets, liabilities, equity, revenue, expenses) with subtotals, balances on each account's
// normal side (deduction accounts — Accumulated Depreciation, Returns — shown as deductions),
// the trial balance check, accounts kept from a sub-ledger (Bank, Accounts Receivable, equity)
// with any gap to the ledger, duplicate names, search, Excel export, and a side panel with an
// account's ledger lines for a period.

import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { AlertTriangle, CheckCircle2, Download, Loader2, Search } from "lucide-react";
import api from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "../../../../../../../../Functions/Mics";

const GROUPS = [
  ["Asset", "Assets"],
  ["Liability", "Liabilities"],
  ["Equity", "Equity"],
  ["Revenue", "Revenue"],
  ["Expense", "Expenses"],
];
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// a deduction account (contra) reduces its group: its balance counts negatively
const signed = (a) => (a.contra ? -(Number(a.balance) || 0) : Number(a.balance) || 0);

const FinancialOverview = ({ data }) => {
  const accounts = useMemo(() => (Array.isArray(data) ? data : data?.COA) || [], [data]);
  const trial = Array.isArray(data) ? null : data?.trialBalance;
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const [view, setView] = useState("accounts"); // "accounts" | "trial"

  const filtered = useMemo(() => {
    const v = search.trim().toLowerCase();
    if (!v) return accounts;
    return accounts.filter((a) => [a.name, a.code, a.type].some((x) => String(x || "").toLowerCase().includes(v)));
  }, [accounts, search]);

  const totals = useMemo(() => {
    const t = {};
    for (const [g] of GROUPS) t[g] = accounts.filter((a) => (a.group || a.type) === g).reduce((s, a) => s + signed(a), 0);
    return t;
  }, [accounts]);
  const duplicates = accounts.filter((a) => a.duplicate);
  const gaps = accounts.filter((a) => a.source && a.source !== "ledger" && Math.abs(a.subledgerGap || 0) >= 1);

  const exportXlsx = () => {
    const rows = [];
    for (const [g, label] of GROUPS) {
      const list = accounts.filter((a) => (a.group || a.type) === g);
      if (!list.length) continue;
      rows.push({ Code: "", Account: label, Debit: "", Credit: "", Balance: "" });
      for (const a of list) rows.push({ Code: a.code, Account: `${a.contra ? "Less: " : ""}${a.name}`, Debit: a.debit ?? "", Credit: a.credit ?? "", Balance: signed(a) });
      rows.push({ Code: "", Account: `Total ${label.toLowerCase()}`, Debit: "", Credit: "", Balance: totals[g] });
      rows.push({});
    }
    if (trial) rows.push({ Code: "", Account: "Trial balance (Σ debits / Σ credits)", Debit: trial.debit, Credit: trial.credit, Balance: trial.difference });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 8 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Chart of accounts");
    saveAs(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" }), `ChartOfAccounts_${moment().format("YYYY-MM-DD")}.xlsx`);
  };

  return (
    <div className="space-y-6 p-1 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Chart of accounts</h1>
          <p className="text-sm text-muted-foreground">Balances from the ledger, on each account&apos;s normal side. Click an account to see its entries.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {trial && (
            <Badge variant={trial.balanced ? "secondary" : "destructive"} className="gap-1 py-1">
              {trial.balanced ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {trial.balanced ? "Trial balance agrees" : `Trial balance off by ${naira(trial.difference)}`}
            </Badge>
          )}
          <Button variant="outline" size="sm" onClick={exportXlsx}>
            <Download className="mr-1 h-4 w-4" />
            Excel
          </Button>
        </div>
      </div>

      <nav className="inline-flex rounded-lg border p-1 text-sm" aria-label="Views">
        {[["accounts", "Accounts"], ["trial", "Trial balance"]].map(([v, label]) => (
          <button key={v} type="button" onClick={() => setView(v)} className={cn("rounded-md px-3 py-1.5", view === v ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
            {label}
          </button>
        ))}
      </nav>

      {view === "trial" ? (
        <TrialBalance />
      ) : (
      <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {GROUPS.map(([g, label]) => (
          <Card key={g} className="rounded-xl">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-base font-semibold tabular-nums">{naira(totals[g])}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {(gaps.length > 0 || duplicates.length > 0) && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {gaps.map((a) => (
            <p key={`gap-${a._id}`}>
              <strong>{a.name}</strong>: the {a.source} show {naira(a.storedBalance)}, the ledger {naira(a.ledgerBalance)} (difference {naira(a.subledgerGap)}). Entries were made without a journal and need reconciling.
            </p>
          ))}
          {duplicates.length > 0 && <p>Accounts with the same name appear more than once: {[...new Set(duplicates.map((a) => a.name))].join(", ")}. Post to one of them only.</p>}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, code or type" className="pl-8" />
      </div>

      <Card className="overflow-hidden rounded-xl">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Code</th>
                  <th className="px-4 py-2 font-medium">Account</th>
                  <th className="hidden px-4 py-2 text-right font-medium md:table-cell">Debits</th>
                  <th className="hidden px-4 py-2 text-right font-medium md:table-cell">Credits</th>
                  <th className="px-4 py-2 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody>
                {GROUPS.map(([g, label]) => {
                  const list = filtered.filter((a) => (a.group || a.type) === g);
                  if (!list.length) return null;
                  return <GroupRows key={g} label={label} list={list} total={totals[g]} onOpen={setOpen} showTotal={!search.trim()} />;
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No account matches “{search}”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      </>
      )}

      <AccountSheet account={open} onClose={() => setOpen(null)} />
    </div>
  );
};

// Trial balance as at a date: each account's balance in the Debit or Credit column, totals equal
function TrialBalance() {
  const [asOf, setAsOf] = useState(moment().format("YYYY-MM-DD"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    const r = await api.get(`/api/COA/trial-balance?asOf=${asOf}`);
    setLoading(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not load the trial balance");
    setData(r.data);
  };
  useEffect(() => {
    load();
  }, []);
  const exportXlsx = () => {
    if (!data) return;
    const rows = data.rows.map((x) => ({ Code: x.code, Account: x.name, Debit: x.debit || "", Credit: x.credit || "" }));
    rows.push({}, { Code: "", Account: "Total", Debit: data.totals.debit, Credit: data.totals.credit });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 8 }, { wch: 40 }, { wch: 18 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Trial balance");
    saveAs(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" }), `TrialBalance_${data.asOf}.xlsx`);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">
          As at
          <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
        </label>
        <Button size="sm" onClick={load} disabled={loading}>
          {loading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Show
        </Button>
        {data && (
          <>
            <Badge variant={data.totals.balanced ? "secondary" : "destructive"} className="gap-1 py-1">
              {data.totals.balanced ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {data.totals.balanced ? "Debits equal credits" : `Off by ${naira(data.totals.difference)}`}
            </Badge>
            <Button variant="outline" size="sm" onClick={exportXlsx}>
              <Download className="mr-1 h-4 w-4" />
              Excel
            </Button>
          </>
        )}
      </div>
      {data && (
        <Card className="overflow-hidden rounded-xl">
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Code</th>
                  <th className="px-4 py-2 font-medium">Account</th>
                  <th className="px-4 py-2 text-right font-medium">Debit</th>
                  <th className="px-4 py-2 text-right font-medium">Credit</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                      No balances at this date.
                    </td>
                  </tr>
                )}
                {data.rows.map((x) => (
                  <tr key={x._id} className="border-b border-border/60">
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{x.code}</td>
                    <td className="px-4 py-2">{x.name}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{x.debit ? naira(x.debit) : ""}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{x.credit ? naira(x.credit) : ""}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 font-semibold">
                  <td />
                  <td className="px-4 py-2">Total</td>
                  <td className="px-4 py-2 text-right tabular-nums">{naira(data.totals.debit)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{naira(data.totals.credit)}</td>
                </tr>
              </tfoot>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function GroupRows({ label, list, total, onOpen, showTotal }) {
  return (
    <>
      <tr className="bg-muted/30">
        <td colSpan={5} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </td>
      </tr>
      {list.map((a) => (
        <tr key={a._id} onClick={() => onOpen(a)} className="cursor-pointer border-b border-border/60 hover:bg-accent/50">
          <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{a.code}</td>
          <td className="px-4 py-2.5">
            <span className={cn(a.contra && "pl-4")}>{a.contra ? `Less: ${a.name}` : a.name}</span>
            <span className="ml-2 inline-flex gap-1 align-middle">
              {a.source && a.source !== "ledger" && <Badge variant="outline" className="text-[10px]">from {a.source}</Badge>}
              {a.duplicate && <Badge variant="destructive" className="text-[10px]">duplicate</Badge>}
            </span>
          </td>
          <td className="hidden px-4 py-2.5 text-right tabular-nums text-muted-foreground md:table-cell">{a.debit !== undefined ? naira(a.debit) : ""}</td>
          <td className="hidden px-4 py-2.5 text-right tabular-nums text-muted-foreground md:table-cell">{a.credit !== undefined ? naira(a.credit) : ""}</td>
          <td className={cn("px-4 py-2.5 text-right font-medium tabular-nums", signed(a) < 0 && "text-red-600")}>{naira(signed(a))}</td>
        </tr>
      ))}
      {showTotal && (
        <tr className="border-b-2">
          <td />
          <td className="px-4 py-2 font-semibold">Total {label.toLowerCase()}</td>
          <td className="hidden md:table-cell" />
          <td className="hidden md:table-cell" />
          <td className="px-4 py-2 text-right font-semibold tabular-nums">{naira(total)}</td>
        </tr>
      )}
    </>
  );
}

function AccountSheet({ account, onClose }) {
  const [from, setFrom] = useState(moment().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(moment().format("YYYY-MM-DD"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (more = false) => {
    if (!account) return;
    setLoading(true);
    const p = new URLSearchParams({ from, to });
    if (more && data?.lines?.length) p.set("before", data.lines[data.lines.length - 1]._id);
    const r = await api.get(`/api/COA/${account._id}/ledger?${p.toString()}`);
    setLoading(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not load the entries");
    setData((prev) => (more && prev ? { ...r.data, lines: [...prev.lines, ...r.data.lines] } : r.data));
  };

  // load this month's entries when an account is opened
  useEffect(() => {
    setData(null);
    if (account) load();
  }, [account?._id]);

  return (
    <Sheet open={Boolean(account)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            {account?.code} · {account?.name}
          </SheetTitle>
        </SheetHeader>
        {account && (
          <div className="space-y-4 px-4 pb-6 text-sm">
            {account.source && account.source !== "ledger" && (
              <p className="rounded-md bg-muted p-2 text-xs">
                Elsewhere in the app this account shows the {account.source} ({naira(account.storedBalance)}); the ledger shows {naira(account.ledgerBalance)}.
              </p>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs">
                From
                <Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="text-xs">
                To
                <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
              </label>
              <Button size="sm" onClick={() => load()} disabled={loading}>
                {loading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Show
              </Button>
            </div>
            {!data && loading && (
              <div className="flex justify-center py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}
            {data && (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Figure label="Opening" value={data.opening} />
                  <Figure label="Movement" value={data.movement} />
                  <Figure label="Closing" value={data.closing} />
                </div>
                <table className="w-full">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1">Date</th>
                      <th className="py-1">Entry</th>
                      <th className="py-1 text-right">Debit</th>
                      <th className="py-1 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lines.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-muted-foreground">
                          No entries in this period.
                        </td>
                      </tr>
                    )}
                    {data.lines.map((l) => (
                      <tr key={l._id} className="border-b border-border/60 align-top">
                        <td className="whitespace-nowrap py-1.5 pr-2 text-xs">{moment(l.date).format("D MMM YY")}</td>
                        <td className="py-1.5 pr-2 text-xs">{l.description}</td>
                        <td className="py-1.5 text-right tabular-nums">{l.debit ? naira(l.debit) : ""}</td>
                        <td className="py-1.5 text-right tabular-nums">{l.credit ? naira(l.credit) : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-medium">
                      <td colSpan={2} className="py-2">
                        Period totals
                      </td>
                      <td className="py-2 text-right tabular-nums">{naira(data.totals.debit)}</td>
                      <td className="py-2 text-right tabular-nums">{naira(data.totals.credit)}</td>
                    </tr>
                  </tfoot>
                </table>
                {data.more && (
                  <Button variant="ghost" size="sm" className="w-full" onClick={() => load(true)} disabled={loading}>
                    Load more
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Figure({ label, value }) {
  return (
    <div className="rounded-md border p-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold tabular-nums">{naira(value)}</p>
    </div>
  );
}

export default FinancialOverview;
