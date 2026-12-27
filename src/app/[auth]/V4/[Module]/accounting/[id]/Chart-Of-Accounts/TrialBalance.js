"use client";

// Trial balance (backend lib/accounting/trialBalance.js). "Month by month": choose a start and an end
// month; debits and credits are added up over the period, balances are carried forward. "As at a date":
// each account's balance on one day. Months run from the 2nd to the 1st; revenue and
// expenses start again every accounting year.

import { useEffect, useState } from "react";
import moment from "moment";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { AlertTriangle, CheckCircle2, Download, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Head } from "@/app/Components/Reports/IncomeStatementHead";
import { TRIAL_HEADS as HELP, accountHelp, trialHelp } from "@/app/Components/Accounting/statementHelp";
import { ErrorMessage } from "../../../../../../../../Functions/Mics";

const money = (n) => (Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const naira = (n) => `₦${money(n)}`;
const amount = (n) => (n ? naira(n) : "");
// a balance kept as debits − credits, shown on its side
const side = (n) => (n ? `${naira(Math.abs(n))} ${n > 0 ? "Dr" : "Cr"}` : "");
const TH = "px-3 py-2 text-right font-medium whitespace-nowrap";
const TD = "px-3 py-2 text-right tabular-nums whitespace-nowrap";
const SELECT = "h-9 rounded-md border bg-background px-2 text-sm";

function save(sheets, name) {
  const wb = XLSX.utils.book_new();
  for (const [title, rows, widths] of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, title);
  }
  saveAs(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" }), `${name}.xlsx`);
}

function Agrees({ totals }) {
  return (
    <Badge variant={totals.balanced ? "secondary" : "destructive"} className="gap-1 py-1">
      {totals.balanced ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      {totals.balanced ? "Debits equal credits" : `Off by ${naira(Math.abs(totals.difference))}`}
    </Badge>
  );
}

/** Customers in credit are shown apart from Accounts Receivable, or why they aren't. */
function AdvancesNote({ advances }) {
  if (advances && !advances.amount) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {advances
        ? `${naira(advances.amount)} the business owes to ${advances.customers} customer${advances.customers === 1 ? "" : "s"} in credit is shown as Customer advances, not taken off Accounts Receivable.`
        : "Accounts Receivable is after customers in credit: how much they were owed on this date wasn't saved."}
    </p>
  );
}

function Tabs({ value, onChange, options, label }) {
  return (
    <nav className="inline-flex rounded-lg border p-1 text-xs" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("rounded-md px-3 py-1.5", value === v ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
          {text}
        </button>
      ))}
    </nav>
  );
}

export default function TrialBalance() {
  const [mode, setMode] = useState("months");
  return (
    <div className="space-y-4">
      <Tabs value={mode} onChange={setMode} label="Trial balance type" options={[["months", "Month by month"], ["day", "As at a date"]]} />
      {mode === "months" ? <ByMonth /> : <AsAt />}
    </div>
  );
}

function ByMonth() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [layout, setLayout] = useState("total");

  const load = async (a, b) => {
    setLoading(true);
    const r = await api.get(a ? `/api/COA/trial-balance?from=${a}&to=${b}` : "/api/COA/trial-balance?period=1");
    setLoading(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not load the trial balance");
    setData(r.data);
    setFrom(r.data.from);
    setTo(r.data.to);
  };
  useEffect(() => {
    load();
  }, []);

  const exportXlsx = () => {
    const cols = (n) => [n > 0 ? n : "", n < 0 ? -n : ""];
    const t = data.totals;
    const total = [
      [`Trial balance: ${data.dates}`],
      [],
      ["Code", "Account", "Opening debit", "Opening credit", "Debits", "Credits", "Closing debit", "Closing credit"],
      ...data.rows.map((x) => [x.code, x.name, ...cols(x.opening), x.debit || "", x.credit || "", ...cols(x.closing)]),
      ["", "Total", t.opening.debit, t.opening.credit, t.movement.debit, t.movement.credit, t.closing.debit, t.closing.credit],
    ];
    const each = [
      ["", "", ...data.months.flatMap((m) => [m.name, ""]), "Total", ""],
      ["Code", "Account", ...data.months.flatMap(() => ["Debits", "Credits"]), "Debits", "Credits"],
      ...data.rows.map((x) => [x.code, x.name, ...x.months.flatMap((m) => [m.debit || "", m.credit || ""]), x.debit || "", x.credit || ""]),
      ["", "Total", ...data.months.flatMap((m) => [m.totals.debit, m.totals.credit]), t.movement.debit, t.movement.credit],
    ];
    save(
      [
        ["Period", total, [8, 40, 18, 18, 18, 18, 18, 18]],
        ["Each month", each, [8, 40, ...each[1].slice(2).map(() => 18)]],
      ],
      `TrialBalance_${data.from}_to_${data.to}`,
    );
  };

  const changed = data ? data.months.filter((m) => m.changed.length) : [];
  const options = data?.available || [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-xs">
          From
          <select aria-label="From month" className={SELECT} value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }}>
            {options.map((m) => <option key={m.month} value={m.month}>{m.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-xs">
          To
          <select aria-label="To month" className={SELECT} value={to} onChange={(e) => { setTo(e.target.value); if (e.target.value < from) setFrom(e.target.value); }}>
            {options.map((m) => <option key={m.month} value={m.month}>{m.name}</option>)}
          </select>
        </label>
        <Button size="sm" onClick={() => load(from, to)} disabled={loading || !from}>
          {loading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Show
        </Button>
        {data && (
          <>
            <Agrees totals={[data.totals.movement, data.totals.opening, ...data.months.map((m) => m.totals)].find((t) => !t.balanced) || data.totals.closing} />
            <Button variant="outline" size="sm" onClick={exportXlsx}>
              <Download className="mr-1 h-4 w-4" />
              Excel
            </Button>
          </>
        )}
      </div>

      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{data.dates}</p>
            <Tabs value={layout} onChange={setLayout} label="Layout" options={[["total", "Total for the period"], ["each", "Each month"]]} />
          </div>
          {data.crossesYear && (
            <p className="text-xs text-muted-foreground">This period runs over a year end: revenue and expenses add up from its first month, across both years.</p>
          )}
          <AdvancesNote advances={data.customerAdvances?.closing} />
          {changed.map((m) => (
            <details key={m.month} className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <summary className="cursor-pointer">
                {m.name} has changed since it was saved on {moment(m.savedAt).format("D MMM YYYY")} ({m.changed.length} account{m.changed.length === 1 ? "" : "s"}).
              </summary>
              <ul className="mt-2 space-y-1">
                {m.changed.map((c) => (
                  <li key={c._id}>{c.code} {c.name}: saved {side(c.saved) || naira(0)}, now {side(c.now) || naira(0)}</li>
                ))}
              </ul>
            </details>
          ))}
          <Card className="overflow-hidden rounded-xl">
            <CardContent className="overflow-x-auto p-0">{layout === "total" ? <PeriodTable data={data} /> : <MonthsTable data={data} />}</CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function PeriodTable({ data }) {
  const t = data.totals;
  return (
    <table className="w-full text-sm">
      <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
        <tr>
          <th className="px-3 py-2 font-medium">Code</th>
          <th className="px-3 py-2 font-medium">Account</th>
          <th className={TH}><Head help={HELP.opening}>Opening balance</Head></th>
          <th className={TH}><Head help={HELP.debits}>Debits</Head></th>
          <th className={TH}><Head help={HELP.credits}>Credits</Head></th>
          <th className={TH}><Head help={HELP.closingDebit}>Closing debit</Head></th>
          <th className={TH}><Head help={HELP.closingCredit}>Closing credit</Head></th>
        </tr>
      </thead>
      <tbody>
        {data.rows.length === 0 && <Empty cols={7} text="No entries up to this period." />}
        {data.rows.map((x) => (
          <tr key={x._id} className="border-b border-border/60">
            <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{x.code}</td>
            <td className="px-3 py-2"><Head help={trialHelp(x)}>{x.name}</Head></td>
            <td className={cn(TD, "text-muted-foreground")}>{side(x.opening)}</td>
            <td className={TD}>{amount(x.debit)}</td>
            <td className={TD}>{amount(x.credit)}</td>
            <td className={TD}>{x.closing > 0 ? naira(x.closing) : ""}</td>
            <td className={TD}>{x.closing < 0 ? naira(-x.closing) : ""}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 font-semibold">
          <td />
          <td className="px-3 py-2"><Head help={HELP.total}>Total</Head></td>
          <td className={cn(TD, "text-xs")}>{t.opening.balanced ? "" : `Off by ${naira(Math.abs(t.opening.difference))}`}</td>
          <td className={TD}>{naira(t.movement.debit)}</td>
          <td className={TD}>{naira(t.movement.credit)}</td>
          <td className={TD}>{naira(t.closing.debit)}</td>
          <td className={TD}>{naira(t.closing.credit)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function MonthsTable({ data }) {
  const rows = data.rows.filter((x) => x.debit || x.credit);
  const t = data.totals.movement;
  return (
    <table className="w-full text-sm">
      <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
        <tr>
          <th className="sticky left-0 bg-muted px-3 py-2 font-medium" rowSpan={2}>Account</th>
          {data.months.map((m) => (
            <th key={m.month} colSpan={2} className="border-l px-3 py-2 text-center font-medium">
              {m.name}
              <span className="block font-normal">{m.savedAt ? `Saved ${moment(m.savedAt).format("D MMM YYYY")}` : m.current ? "So far" : "Not saved"}</span>
            </th>
          ))}
          <th colSpan={2} className="border-l px-3 py-2 text-center font-medium">Total</th>
        </tr>
        <tr>
          {[...data.months.map((m) => m.month), "total"].map((k) => (
            <MonthHead key={k} />
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <Empty cols={data.months.length * 2 + 3} text="No entries in this period." />}
        {rows.map((x) => (
          <tr key={x._id} className="border-b border-border/60">
            <td className="sticky left-0 bg-card px-3 py-2"><Head help={trialHelp(x)}>{x.name}</Head></td>
            {x.months.map((m, i) => (
              <MonthCells key={data.months[i].month} debit={m.debit} credit={m.credit} />
            ))}
            <MonthCells debit={x.debit} credit={x.credit} strong />
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2">
          <td className="sticky left-0 bg-card px-3 py-2 font-semibold"><Head help={HELP.total}>Total</Head></td>
          {data.months.map((m) => (
            <MonthCells key={m.month} debit={m.totals.debit} credit={m.totals.credit} strong />
          ))}
          <MonthCells debit={t.debit} credit={t.credit} strong />
        </tr>
      </tfoot>
    </table>
  );
}

const MonthHead = () => (
  <>
    <th className={cn(TH, "border-l")}><Head help={HELP.debits}>Debits</Head></th>
    <th className={TH}><Head help={HELP.credits}>Credits</Head></th>
  </>
);
const MonthCells = ({ debit, credit, strong }) => (
  <>
    <td className={cn(TD, "border-l", strong && "font-semibold")}>{amount(debit)}</td>
    <td className={cn(TD, strong && "font-semibold")}>{amount(credit)}</td>
  </>
);
const Empty = ({ cols, text }) => (
  <tr>
    <td colSpan={cols} className="px-4 py-10 text-center text-muted-foreground">{text}</td>
  </tr>
);

// each account's balance on one day, in the Debit or Credit column
function AsAt() {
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
  const exportXlsx = () =>
    save(
      [["Trial balance", [["Code", "Account", "Debit", "Credit"], ...data.rows.map((x) => [x.code, x.name, x.debit || "", x.credit || ""]), [], ["", "Total", data.totals.debit, data.totals.credit]], [8, 40, 18, 18]]],
      `TrialBalance_${data.asOf}`,
    );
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
            <Agrees totals={data.totals} />
            <Button variant="outline" size="sm" onClick={exportXlsx}>
              <Download className="mr-1 h-4 w-4" />
              Excel
            </Button>
          </>
        )}
      </div>
      {data && (
        <>
          <p className="text-xs text-muted-foreground">Revenue and expenses are from {moment(data.yearFrom).format("D MMMM YYYY")}; the other accounts are balances on the day.</p>
          <AdvancesNote advances={data.customerAdvances} />
          <Card className="overflow-hidden rounded-xl">
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Code</th>
                    <th className="px-3 py-2 font-medium">Account</th>
                    <th className={TH}><Head help={HELP.dayDebit}>Debit</Head></th>
                    <th className={TH}><Head help={HELP.dayCredit}>Credit</Head></th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 && <Empty cols={4} text="No balances at this date." />}
                  {data.rows.map((x) => (
                    <tr key={x._id} className="border-b border-border/60">
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{x.code}</td>
                      <td className="px-3 py-2"><Head help={accountHelp(x)}>{x.name}</Head></td>
                      <td className={TD}>{amount(x.debit)}</td>
                      <td className={TD}>{amount(x.credit)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 font-semibold">
                    <td />
                    <td className="px-3 py-2"><Head help={HELP.total}>Total</Head></td>
                    <td className={TD}>{naira(data.totals.debit)}</td>
                    <td className={TD}>{naira(data.totals.credit)}</td>
                  </tr>
                </tfoot>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
