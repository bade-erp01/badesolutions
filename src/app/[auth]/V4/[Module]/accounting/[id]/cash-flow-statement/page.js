"use client";

// Cash flow statement (IAS 7) from the ledger: GET /api/COA/cash-flow?from=YYYY-MM&to=YYYY-MM
// (backend lib/accounting/cashFlow.js). Direct method first, then the reconciliation from net
// profit (indirect method). Admins and the CFO only (the server refuses anyone else).

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { AlertTriangle, CheckCircle2, Download, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Head } from "@/app/Components/Reports/IncomeStatementHead";
import { adjustmentHelp, cashFlowHelp, cashLineHelp, workingCapitalHelp } from "@/app/Components/Accounting/statementHelp";
import { ErrorMessage } from "../../../../../../../../Functions/Mics";

const SELECT = "h-9 rounded-md border bg-background px-2 text-sm";
const money = (n) => {
  const v = Number(n) || 0;
  const s = Math.abs(v).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `(${s})` : s;
};

function Row({ help, label, amount, strong, muted, indent }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5 text-sm", strong && "border-t font-semibold", muted && "text-muted-foreground")}>
      <span className={cn(indent && "pl-4")}><Head help={help} className="sm:whitespace-normal">{label}</Head></span>
      <span className={cn("tabular-nums", Number(amount) < 0 && "text-red-600")}>{money(amount)}</span>
    </div>
  );
}

function Section({ title, section, totalLabel, help, totalHelp }) {
  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"><Head help={help} className="uppercase tracking-wide">{title}</Head></h3>
      {section.lines.length ? section.lines.map((l) => <Row key={l.key} help={cashLineHelp(l.key)} label={l.label} amount={l.amount} indent />) : <p className="py-1.5 pl-4 text-sm text-muted-foreground">No cash moved for this.</p>}
      <Row help={totalHelp} label={totalLabel} amount={section.total} strong />
    </div>
  );
}

function exportXlsx(d) {
  const rows = [
    [`Cash flow statement: ${d.name} (${d.dates})`],
    [],
    ["Cash flows from operating activities"],
    ...d.operating.lines.map((l) => ["", l.label, l.amount]),
    ["", "Net cash from operating activities", d.operating.total],
    [],
    ["Cash flows from investing activities"],
    ...d.investing.lines.map((l) => ["", l.label, l.amount]),
    ["", "Net cash from investing activities", d.investing.total],
    [],
    ["Cash flows from financing activities"],
    ...d.financing.lines.map((l) => ["", l.label, l.amount]),
    ["", "Net cash from financing activities", d.financing.total],
    [],
    ...(d.notFlows.openingBalances ? [["", "Opening balances brought in (not a cash flow)", d.notFlows.openingBalances]] : []),
    ...(d.unclassified.amount ? [["", "Not classified", d.unclassified.amount]] : []),
    ["", "Net change in cash", d.netChange],
    ["", "Cash at the start of the period", d.openingCash],
    ["", "Cash at the end of the period", d.closingCash],
    [],
    ["Reconciliation of net profit to operating cash (indirect method)"],
    ["", "Net profit for the period", d.indirect.netProfit],
    ...d.indirect.adjustments.map((x) => ["", x.label, x.amount]),
    ...d.indirect.workingCapital.map((x) => ["", x.label, x.amount]),
    ["", "Net cash from operating activities", d.indirect.total],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 4 }, { wch: 55 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Cash flow");
  saveAs(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" }), `CashFlow_${d.from}_to_${d.to}.xlsx`);
}

export default function CashFlowStatement() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (a, b) => {
    setLoading(true);
    const r = await api.get(a ? `/api/COA/cash-flow?from=${a}&to=${b}` : "/api/COA/cash-flow");
    setLoading(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not load the cash flow statement");
    setData(r.data);
    setFrom(r.data.from);
    setTo(r.data.to);
  };
  useEffect(() => {
    load();
  }, []);

  const options = data?.available || [];
  const ok = data && !data.checks.length;
  const help = data ? cashFlowHelp(data) : {};
  return (
    <div className="w-full space-y-4 p-2 sm:p-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Cash Flow Statement</CardTitle>
          <CardDescription>Where the business&apos;s cash came from and went, from the books (cash, petty cash and every bank account).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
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
              <Button variant="outline" size="sm" onClick={() => exportXlsx(data)}>
                <Download className="mr-1 h-4 w-4" />
                Excel
              </Button>
            )}
          </div>
          {data && (
            <p className="text-sm">
              <span className="font-medium">{data.name}</span> <span className="text-muted-foreground">({data.dates})</span>
            </p>
          )}
        </CardContent>
      </Card>

      {!data && loading && (
        <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Working it out from the books…</p>
      )}

      {data && (
        <>
          <div className={cn("flex items-start gap-2 rounded-md border p-3 text-sm", ok ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900")}>
            {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
            <div className="space-y-1">
              {ok ? <p>Every naira of the change in cash is explained, and both methods agree.</p> : data.checks.map((c) => <p key={c.type}>{c.message}</p>)}
            </div>
          </div>

          <div className="grid w-full items-start gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardContent className="space-y-5 pt-6">
              <Section help={help.operating} totalHelp={help.sectionTotal} title="Operating activities" section={data.operating} totalLabel="Net cash from operating activities" />
              <Section help={help.investing} totalHelp={help.sectionTotal} title="Investing activities" section={data.investing} totalLabel="Net cash from investing activities" />
              <Section help={help.financing} totalHelp={help.sectionTotal} title="Financing activities" section={data.financing} totalLabel="Net cash from financing activities" />
              <div>
                {!!data.notFlows.openingBalances && <Row help={help.openingBalances} label="Opening balances brought in (books cut-over; not a cash flow)" amount={data.notFlows.openingBalances} muted />}
                {!!data.unclassified.amount && <Row help={help.unclassified} label="Not classified (cash lines without a matching entry)" amount={data.unclassified.amount} muted />}
                <Row help={help.netChange} label="Net change in cash" amount={data.netChange} strong />
                <Row help={help.openingCash} label="Cash at the start of the period" amount={data.openingCash} />
                <Row help={help.closingCash} label="Cash at the end of the period" amount={data.closingCash} strong />
              </div>
              {!!data.notFlows.transfers && (
                <p className="text-xs text-muted-foreground">Transfers between the business&apos;s own cash and bank accounts ({money(data.notFlows.transfers)}) are not cash flows and are left out.</p>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">From net profit to operating cash</CardTitle>
              <CardDescription>The indirect method: it must give the same operating cash as above.</CardDescription>
            </CardHeader>
            <CardContent>
              <Row help={help.netProfit} label="Net profit for the period" amount={data.indirect.netProfit} />
              {data.indirect.adjustments.map((x) => <Row key={x.label} help={adjustmentHelp(x.label)} label={`Add back: ${x.label}`} amount={x.amount} indent />)}
              {data.indirect.workingCapital.map((x) => <Row key={x.account} help={workingCapitalHelp(x)} label={x.label} amount={x.amount} indent />)}
              <Row help={help.indirectTotal} label="Net cash from operating activities" amount={data.indirect.total} strong />
              {Math.abs(data.indirect.difference) >= 1 && <Row help={help.difference} label="Difference from the direct method" amount={data.indirect.difference} muted />}
            </CardContent>
          </Card>

          {data.cashAccounts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Cash and bank accounts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between border-b pb-1 text-xs text-muted-foreground"><span>Account</span><span className="flex gap-8"><span>Start</span><span>End</span></span></div>
                {data.cashAccounts.map((a) => (
                  <div key={a.name} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
                    <span><Head help={help.account}>{a.name}</Head></span>
                    <span className="flex gap-8 tabular-nums"><span>{money(a.opening)}</span><span>{money(a.closing)}</span></span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {data.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {data.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
          </div>
          </div>
        </>
      )}
    </div>
  );
}
