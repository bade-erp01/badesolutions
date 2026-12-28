"use client";

// A bank statement (Excel or CSV): opened in the browser, its cells sent as they are. The backend finds
// the columns; the person sees how it was read, corrects the columns if needed, and starts.

import { useState } from "react";
import { FileUp, Loader2, TriangleAlert } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorMessage } from "../../../../../Functions/Mics";
import { day, naira, send } from "./shared";

const FIELDS = [
  ["date", "Date"], ["text", "Description"], ["ref", "Reference"], ["debit", "Money out (debit)"], ["credit", "Money in (credit)"],
  ["amount", "Amount (one column for both)"], ["side", "DR or CR"], ["balance", "Balance"],
];
const MAX_MB = 10;
const selectClass = "h-9 w-full rounded-md border bg-background px-2 text-sm";

/** The sheet with the most rows, as rows of text and numbers. */
async function cellsOf(file) {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array", raw: true, cellFormula: false, cellHTML: false, sheetRows: 6002 });
  const sheets = book.SheetNames.map((n) => XLSX.utils.sheet_to_json(book.Sheets[n], { header: 1, raw: true, defval: "", blankrows: true }));
  const rows = sheets.sort((a, b) => b.length - a.length)[0] || [];
  return rows.map((r) => Array.from(r.slice(0, 40), (c) => (typeof c === "number" ? c : String(c ?? "").slice(0, 500))));
}

export default function Upload({ accountId, last, onCancel, onStarted }) {
  const [file, setFile] = useState(null); // { name, grid }
  const [seen, setSeen] = useState(null); // the preview
  const [f, setF] = useState({ opening: "", closing: "", to: "" });
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState(false);

  const look = async (grid, mapping) => {
    setBusy(true);
    const r = await api.post(`/api/bank-accounts/${accountId}/reconciliations/preview`, { grid, ...(mapping ? { mapping } : {}) });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error);
    setSeen(r.data);
    if (!r.data.ready) setChoosing(true);
    setF({ opening: r.data.opening ?? "", closing: r.data.closing ?? "", to: r.data.to || "" });
    return undefined;
  };
  const pick = async (e) => {
    const x = e.target.files?.[0];
    e.target.value = "";
    if (!x) return;
    if (!/\.(xlsx|xls|csv)$/i.test(x.name)) return ErrorMessage("Choose an Excel (.xlsx, .xls) or CSV file.");
    if (x.size > MAX_MB * 1024 * 1024) return ErrorMessage(`The file is larger than ${MAX_MB} MB. Download a shorter period.`);
    setBusy(true);
    setSeen(null);
    setChoosing(false);
    try {
      const grid = await cellsOf(x);
      setFile({ name: x.name, grid });
      await look(grid);
    } catch {
      ErrorMessage("This file couldn't be opened. Download it from your bank again as Excel or CSV.");
    }
    setBusy(false);
    return undefined;
  };
  const change = (part) => look(file.grid, { ...seen.mapping, ...part });
  const setColumn = (field, v) => {
    const columns = { ...seen.mapping.columns };
    for (const k of Object.keys(columns)) if (v !== "" && columns[k] === Number(v)) delete columns[k];
    if (v === "") delete columns[field];
    else columns[field] = Number(v);
    change({ columns });
  };
  const begin = async () => {
    setBusy(true);
    const out = await send(`/api/bank-accounts/${accountId}/reconciliations`, { grid: file.grid, mapping: seen.mapping, ...f, fileName: file.name });
    setBusy(false);
    if (out) onStarted(out.id);
  };

  const width = seen ? Math.max(1, ...seen.sample.map((r) => r.length)) : 0;
  const nameOf = (i) => seen.headings[i] || `Column ${i + 1}`;
  const sum = seen?.ready ? Math.round((Number(f.opening || 0) + seen.moneyIn - seen.moneyOut) * 100) / 100 : 0;
  const agrees = seen?.ready && f.opening !== "" && f.closing !== "" && Math.abs(sum - Number(f.closing)) < 0.01;

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{file ? file.name : "Upload the bank's statement"}</p>
          <p className="text-xs text-muted-foreground">
            {last ? `Start the statement on the day after ${day(last.to)}.` : "Excel or CSV, as downloaded from the bank. One month is a good length."}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
      </div>

      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed p-5 text-sm hover:bg-muted/50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
        {file ? "Choose another file" : "Choose the file"}
        <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={pick} disabled={busy} />
      </label>

      {seen && !seen.ready && <Note>{seen.why}</Note>}

      {seen && choosing && (
        <div className="space-y-3 rounded-md bg-muted/40 p-3">
          <p className="text-sm font-medium">Which column is which?</p>
          <div className="overflow-x-auto rounded border bg-background">
            <table className="text-xs">
              <tbody>
                {seen.sample.slice(0, 12).map((r, i) => (
                  <tr key={i} className={i === seen.mapping.header ? "bg-blue-100 font-semibold dark:bg-blue-950" : ""}>
                    <td className="border-r px-2 py-1 text-muted-foreground">{i + 1}</td>
                    {Array.from({ length: width }, (_, k) => <td key={k} className="max-w-40 truncate px-2 py-1">{r[k]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Labelled label="Row with the headings">
              <select className={selectClass} value={seen.mapping.header} onChange={(e) => change({ header: Number(e.target.value) })} disabled={busy}>
                <option value={-1}>No headings</option>
                {seen.sample.map((r, i) => <option key={i} value={i}>Row {i + 1}</option>)}
              </select>
            </Labelled>
            {FIELDS.map(([k, label]) => (
              <Labelled key={k} label={label}>
                <select className={selectClass} value={seen.mapping.columns[k] ?? ""} onChange={(e) => setColumn(k, e.target.value)} disabled={busy}>
                  <option value="">Not in the file</option>
                  {Array.from({ length: width }, (_, i) => <option key={i} value={i}>{nameOf(i)}</option>)}
                </select>
              </Labelled>
            ))}
            <Labelled label="Dates are written">
              <select className={selectClass} value={seen.mapping.dateOrder} onChange={(e) => change({ dateOrder: e.target.value })} disabled={busy}>
                <option value="dmy">Day first (28/12/2026)</option>
                <option value="mdy">Month first (12/28/2026)</option>
              </select>
            </Labelled>
          </div>
        </div>
      )}

      {seen?.ready && (
        <>
          <div>
            <p className="text-sm">
              <b>{seen.lineCount} lines</b>, {day(seen.from)} to {day(seen.to)}. Money in {naira(seen.moneyIn)}, money out {naira(seen.moneyOut)}.
              {!choosing && <button type="button" className="ml-2 text-blue-600 underline" onClick={() => setChoosing(true)}>Change the columns</button>}
            </p>
            <div className="mt-2 divide-y rounded border text-xs">
              {seen.first.map((l) => (
                <div key={l.n} className="flex justify-between gap-3 px-2 py-1.5">
                  <span className="min-w-0 truncate">{day(l.date)} · {l.text || l.ref || "No description"}</span>
                  <span className={`shrink-0 tabular-nums ${l.net < 0 ? "text-red-600" : "text-green-700"}`}>{naira(l.net)}</span>
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Check that dates, money in and money out look right.</p>
          </div>
          {seen.problemCount > 0 && (
            <Note>
              {seen.problemCount} row{seen.problemCount === 1 ? "" : "s"} couldn&apos;t be read: {seen.problems.slice(0, 5).map((p) => `row ${p.row} (${p.why.toLowerCase()})`).join(", ")}. Correct the columns or the file.
            </Note>
          )}
          {seen.broken && <Note>The bank&apos;s balance stops following at row {seen.broken.row} ({day(seen.broken.date)}): a line may be missing from the file.</Note>}
          <div className="grid gap-3 sm:grid-cols-3">
            <Labelled label="Opening balance (₦)"><Input type="number" step="0.01" value={f.opening} onChange={(e) => setF({ ...f, opening: e.target.value })} /></Labelled>
            <Labelled label="Closing balance (₦)"><Input type="number" step="0.01" value={f.closing} onChange={(e) => setF({ ...f, closing: e.target.value })} /></Labelled>
            <Labelled label="Statement's last day"><Input type="date" min={seen.to} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Labelled>
          </div>
          {f.opening !== "" && f.closing !== "" && !agrees && (
            <Note>Opening balance + money in − money out is {naira(sum)}, not {naira(f.closing)}. A line may be missing, or a column chosen wrongly.</Note>
          )}
          <div className="flex justify-end">
            <Button onClick={begin} disabled={busy || !agrees || seen.problemCount > 0}>
              {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Start matching
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function Labelled({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium">{label}</span>
      {children}
    </label>
  );
}
export function Note({ children }) {
  return (
    <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
