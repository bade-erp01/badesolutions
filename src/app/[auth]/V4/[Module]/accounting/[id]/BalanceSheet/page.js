"use client";

// Balance sheet (statement of financial position) from the ledger: the position now and the
// month-end snapshots of the chosen year (backend lib/accounting/balanceSheet.js). Every line is
// a cumulative ledger balance; "Profit for the year to date" and "Retained earnings (prior
// years)" are the revenue and expense accounts not yet closed into equity, so the statement
// balances whenever the books do. Lines marked "adjustment" only appear in the "now" view.

import { useState, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Dencrypt } from "../../../../../../../../Functions/Functions";
import api from "@/lib/api";
import BackButton from "@/app/Components/BackBotton";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ErrorMessage, plsWait, SuccessToast } from "../../../../../../../../Functions/Mics";
import moment from "moment";
import Notch from "@/app/Components/Notch";
import { Head } from "@/app/Components/Reports/IncomeStatementHead";
import { balanceLineHelp, balanceSheetHelp } from "@/app/Components/Accounting/statementHelp";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const SECTIONS = [
  ["currentAssets", "Current assets"],
  ["nonCurrentAssets", "Non-current assets"],
  ["currentLiabilities", "Current liabilities"],
  ["nonCurrentLiabilities", "Non-current liabilities"],
  ["equity", "Equity"],
];
const decode = (v) => {
  try {
    return v ? Dencrypt(v) : null;
  } catch {
    return null;
  }
};
const isLedgerV2 = (s) => s && s.method === "ledger-v2" && s.sections;

export default function BalanceSheet({ data }) {
  const [snapshots, setSnapshots] = useState(decode(data.data) || []);
  const [current, setCurrent] = useState(decode(data.current));
  const [year, setYear] = useState(new Date().getFullYear());

  const startYear = 2026;
  const years = Array.from({ length: moment().year() - startYear + 1 }, (_, i) => startYear + i);

  // month-end snapshots worked out the ledger way (older ones were computed wrongly and are left out)
  const monthly = useMemo(
    () => snapshots.filter(isLedgerV2).sort((a, b) => Number(a.generatedAt) - Number(b.generatedAt)),
    [snapshots],
  );
  const chartData = monthly.map((s) => ({
    month: moment(Number(s.generatedAt), "M").format("MMM"),
    assets: s.totals.assets,
    liabilities: s.totals.liabilities,
    equity: s.totals.equity,
  }));

  const FetchSnapShot = async (y) => {
    try {
      plsWait(`Fetching the balance sheets for ${y}`);
      const res = await api.get(`/api/Generate/BalanceSheet?period=${y}`);
      if (!res.ok) throw new Error(res.error || "Failed to fetch the balance sheet");
      setSnapshots(decode(res.data.data) || []);
      setCurrent(decode(res.data.current));
      setYear(y);
      SuccessToast("");
    } catch (err) {
      ErrorMessage(err.message);
    }
  };

  return (
    <div className="flex flex-col">
      <Notch>
        <BackButton />
        <Separator className="my-2" />
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-full">{year}</Button>
          </PopoverTrigger>
          <PopoverContent className="w-[200px] p-2">
            <div className="grid grid-cols-3 gap-2">
              {years.map((y) => (
                <Button key={y} variant={y === year ? "default" : "ghost"} className={cn("w-full")} onClick={() => FetchSnapShot(y)}>
                  {y}
                </Button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </Notch>

      <main className="flex-1 min-w-0">
        <Card className="border-0">
          <CardHeader>
            <CardTitle className="text-lg sm:text-xl font-bold text-center">Balance Sheet</CardTitle>
            {current && (
              <p className="text-center text-sm text-muted-foreground">
                As at {moment(current.asOf).format("D MMM YYYY, h:mm a")}{" "}
                <Badge variant={current.balanced ? "secondary" : "destructive"}>{current.balanced ? "Balanced" : `Off by ${naira(current.totals.difference)}`}</Badge>
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-8">
            {current ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                  <Total help={balanceSheetHelp(current).assets} title="Assets" value={current.totals.assets} className="text-purple-500" />
                  <Total help={balanceSheetHelp(current).liabilities} title="Liabilities" value={current.totals.liabilities} className="text-red-500" />
                  <Total help={balanceSheetHelp(current).equityTotal} title="Equity" value={current.totals.equity} className="text-green-600" />
                </div>
                <Statement bs={current} />
                {(current.checks || []).length > 0 && (
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 space-y-1">
                    <p className="font-semibold">Checks</p>
                    {current.checks.map((c, i) => (
                      <p key={i}>{c.message}</p>
                    ))}
                  </div>
                )}
                {(current.adjustments || []).length > 0 && (
                  <div className="text-xs text-muted-foreground space-y-1">
                    {current.adjustments.map((a, i) => (
                      <p key={i}>• {a.note}</p>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-center text-sm text-muted-foreground">The balance sheet could not be worked out right now.</p>
            )}

            <Separator />
            <div>
              <h2 className="text-sm font-semibold text-center mb-2">Month ends in {year}</h2>
              {chartData.length ? (
                <div className="h-64 sm:h-80 p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="month" stroke="#9CA3AF" />
                      <YAxis stroke="#9CA3AF" />
                      <Tooltip formatter={(v) => naira(v)} contentStyle={{ backgroundColor: "#1F2937", borderColor: "#374151", color: "#F9FAFB" }} />
                      <Legend />
                      <Line type="monotone" dataKey="assets" stroke="#A78BFA" />
                      <Line type="monotone" dataKey="liabilities" stroke="#F87171" />
                      <Line type="monotone" dataKey="equity" stroke="#34D399" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-center text-xs text-muted-foreground">No month-end balance sheet yet for {year}. One is saved on the 2nd of every month.</p>
              )}
            </div>
          </CardContent>
          <footer className="px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <BalanceSheetExport monthly={monthly} current={current} />
          </footer>
        </Card>
      </main>
    </div>
  );
}

function Total({ title, help, value, className }) {
  return (
    <Card className="border-gray-100">
      <CardHeader>
        <CardTitle className="text-base"><Head help={help}>{title}</Head></CardTitle>
      </CardHeader>
      <CardContent>
        <span className={cn("text-lg sm:text-xl font-bold break-all", className)}>{naira(value)}</span>
      </CardContent>
    </Card>
  );
}

function Statement({ bs }) {
  const t = bs.totals;
  const help = balanceSheetHelp(bs);
  const subtotal = { currentAssets: t.currentAssets, nonCurrentAssets: t.nonCurrentAssets, currentLiabilities: t.currentLiabilities, nonCurrentLiabilities: t.nonCurrentLiabilities, equity: t.equity };
  const totalAfter = { nonCurrentAssets: ["Total assets", t.assets, help.assets], nonCurrentLiabilities: ["Total liabilities", t.liabilities, help.liabilities], equity: ["Total liabilities and equity", t.liabilitiesAndEquity, help.both] };
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <tbody>
          {SECTIONS.map(([key, label]) => (
            <SectionRows key={key} section={key} help={help.sections[key]} subtotalHelp={help.subtotals[key]} label={label} rows={(bs.sections && bs.sections[key]) || []} subtotal={subtotal[key]} total={totalAfter[key]} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionRows({ section, help, subtotalHelp, label, rows, subtotal, total }) {
  return (
    <>
      <tr>
        <td colSpan={2} className="pt-4 pb-1 font-semibold"><Head help={help}>{label}</Head></td>
      </tr>
      {rows.length === 0 && (
        <tr>
          <td className="pl-4 text-muted-foreground">None</td>
          <td className="text-right">{naira(0)}</td>
        </tr>
      )}
      {rows.map((r, i) => (
        <tr key={`${r.accountId || r.name}-${i}`} className="border-b border-gray-100">
          <td className={cn("pl-4 py-1", (r.computed || r.adjustment) && "italic")}>
            {r.code ? `${r.code} · ` : ""}
            <Head help={balanceLineHelp(r, section)} className={cn((r.computed || r.adjustment) && "italic")}>{r.name}</Head>
          </td>
          <td className={cn("text-right py-1 tabular-nums", r.balance < 0 && "text-red-600")}>{naira(r.balance)}</td>
        </tr>
      ))}
      <tr>
        <td className="pl-4 py-1 font-medium"><Head help={subtotalHelp}>Total {label.toLowerCase()}</Head></td>
        <td className="text-right py-1 font-medium tabular-nums">{naira(subtotal)}</td>
      </tr>
      {total && (
        <tr className="border-t-2">
          <td className="py-2 font-bold"><Head help={total[2]}>{total[0]}</Head></td>
          <td className="text-right py-2 font-bold tabular-nums">{naira(total[1])}</td>
        </tr>
      )}
    </>
  );
}

// download a balance sheet (now, or a month end) as a spreadsheet
export function BalanceSheetExport({ monthly, current }) {
  const [choice, setChoice] = useState("");

  const handleExport = (value) => {
    const entry = value === "now" ? current : monthly.find((s) => String(s.generatedAt) === String(value));
    if (!entry) {
      ErrorMessage("No balance sheet for that month.");
      return;
    }
    const asAt = value === "now" ? moment(entry.asOf).format("D MMM YYYY h:mm a") : moment(entry.asOf).format("D MMM YYYY");
    const rows = [{ Line: "Balance sheet as at", Amount: asAt }, { Line: "", Amount: "" }];
    const t = entry.totals;
    const sub = { currentAssets: t.currentAssets, nonCurrentAssets: t.nonCurrentAssets, currentLiabilities: t.currentLiabilities, nonCurrentLiabilities: t.nonCurrentLiabilities, equity: t.equity };
    const after = { nonCurrentAssets: ["Total assets", t.assets], nonCurrentLiabilities: ["Total liabilities", t.liabilities], equity: ["Total liabilities and equity", t.liabilitiesAndEquity] };
    for (const [key, label] of SECTIONS) {
      rows.push({ Line: label, Amount: "" });
      for (const r of entry.sections[key] || []) rows.push({ Line: `   ${r.code ? `${r.code} · ` : ""}${r.name}`, Amount: r.balance });
      rows.push({ Line: `Total ${label.toLowerCase()}`, Amount: sub[key] });
      if (after[key]) rows.push({ Line: after[key][0], Amount: after[key][1] });
      rows.push({ Line: "", Amount: "" });
    }
    rows.push({ Line: "Balanced", Amount: entry.balanced ? "Yes" : `No (difference ${t.difference})` });
    for (const c of entry.checks || []) rows.push({ Line: `Check: ${c.message}`, Amount: "" });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [{ wch: 60 }, { wch: 20 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Balance sheet");
    const buf = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buf], { type: "application/octet-stream" }), `BalanceSheet_${value === "now" ? moment().format("YYYY-MM-DD") : `${entry.period}-${String(entry.generatedAt).padStart(2, "0")}`}.xlsx`);
  };

  return (
    <div className="space-y-2">
      <h2 className="text-base sm:text-lg font-semibold">Download balance sheet</h2>
      <Select
        value={choice}
        onValueChange={(v) => {
          setChoice(v);
          handleExport(v);
        }}
      >
        <SelectTrigger className="w-full sm:w-[240px]">
          <SelectValue placeholder="Choose a date" />
        </SelectTrigger>
        <SelectContent>
          {current && <SelectItem value="now">Now</SelectItem>}
          {monthly.map((s) => (
            <SelectItem key={s.generatedAt} value={String(s.generatedAt)}>
              {moment(Number(s.generatedAt), "M").format("MMMM")} (as at {moment(s.asOf).format("D MMM YYYY")})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
