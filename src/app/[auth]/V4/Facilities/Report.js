"use client";

// The Facilities report. Values only for administrators, the CFO and accountants (the backend leaves
// them out for storekeepers).   GET /api/facilities/report?from=&to=&warehouse=

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, Loader2, Printer } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { businessCurrency } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCsv, fmtDay, fmtWhen, selectCls, todayLagos } from "./shared";

const GROUPS = [
  { key: "items", label: "Item" }, { key: "people", label: "Person" }, { key: "departments", label: "Department" },
  { key: "usedFor", label: "Class or place" }, { key: "storekeepers", label: "Handled by" }, { key: "months", label: "Month" },
];
const n0 = (n) => (Number(n) || 0).toLocaleString("en-NG");
const monthName = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const nameIn = (g, r) => (g === "months" ? monthName(r.name) : r.name);
// text typed by staff must not run as a formula in Excel
const plain = (v) => (typeof v === "string" && /^[=+\-@\t]/.test(v) ? `'${v}` : v);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function columns(money, sym) {
  const cash = (n) => `${sym}${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    ["Handed over", (r) => n0(r.handedOver)], ["Used", (r) => n0(r.used)], ["Returned", (r) => n0(r.returned)], ["Damaged", (r) => n0(r.damaged)], ["Lost", (r) => n0(r.lost)],
    ...(money ? [["Used, value", (r) => cash(r.usedValue)], ["Damaged and lost, value", (r) => cash(r.lostValue)]] : []),
  ];
}

/** A clean page of the report in a hidden frame, sent to the printer (or saved as PDF). */
function printReport(d, group, business, sym) {
  const cols = columns(d.money, sym);
  const cash = (n) => `${sym}${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
  const table = (head, rows) => `<table><thead><tr>${head.map((h, i) => `<th class="${i ? "n" : ""}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? "n" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const g = GROUPS.find((x) => x.key === group);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Facilities report</title><style>body{font:12px Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0}h2{font-size:14px;margin:20px 0 6px}p{margin:4px 0}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ccc;padding:5px 4px;text-align:left;vertical-align:top}.n{text-align:right}thead{display:table-header-group}tr{break-inside:avoid}</style></head><body>
  <h1>${esc(business)}</h1><p>Facilities report, ${esc(fmtDay(d.from))} to ${esc(fmtDay(d.to))}</p>
  <h2>By ${esc(g.label.toLowerCase())}</h2>${table([g.label, ...cols.map((c) => c[0])], [...d[group].map((r) => [nameIn(group, r), ...cols.map((c) => c[1](r))]), ["Total", ...cols.map((c) => c[1](d.totals))]])}
  <h2>Out with staff now</h2>${d.out.length ? table(["Item", "Person", "Request", "Bring back by", "Pieces", ...(d.money ? ["Value"] : [])], d.out.map((o) => [o.item, o.person, o.ref, `${fmtDay(o.dueOn)}${o.late ? " (late)" : ""}`, n0(o.pieces), ...(d.money ? [cash(o.value)] : [])])) : "<p>Nothing.</p>"}
  </body></html>`;
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0";
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
  f.srcdoc = html;
  document.body.appendChild(f);
}

function Tile({ label, value, note, alert }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums sm:text-xl">{value}</p>
      {note && <p className={`text-xs ${alert ? "text-destructive" : "text-muted-foreground"}`}>{note}</p>}
    </div>
  );
}

export default function Report({ onOpen }) {
  const { user } = useUser() || {};
  const business = user?.business;
  const sym = businessCurrency(business).Symbol;
  const [q, setQ] = useState({ from: `${todayLagos().slice(0, 8)}01`, to: todayLagos(), warehouse: "" });
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState("items");

  const load = useCallback(async (f) => {
    setBusy(true);
    const r = await api.get(`/api/facilities/report?${new URLSearchParams(f)}`);
    setBusy(false);
    if (!r.ok) return setError(r.error || "Couldn't load the report");
    setError("");
    setD(r.data);
  }, []);
  useEffect(() => { if (q.from && q.to) load(q); }, [q, load]);

  const cash = (n) => `${sym}${(Number(n) || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  const put = (k) => (e) => setQ((x) => ({ ...x, [k]: e.target.value }));
  const csv = () => downloadCsv(`facilities-${d.from}-to-${d.to}.csv`, [
    ["Date", "Request", "Store", "Item", "Person", "Department", "Purpose", "Class or place", "What", "Pieces", ...(d.money ? ["Value"] : []), "By", "Note"],
    ...d.movements.map((m) => [fmtWhen(m.at), m.ref, m.warehouse, m.item, m.person, m.department, m.purpose, m.usedFor, m.what, m.pieces, ...(d.money ? [m.value] : []), m.by, m.note].map(plain)),
  ]);

  const cols = columns(d?.money, sym);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1"><Label htmlFor="rf">From</Label><Input id="rf" type="date" className="w-auto" value={q.from} max={q.to} onChange={put("from")} /></div>
        <div className="space-y-1"><Label htmlFor="rt">To</Label><Input id="rt" type="date" className="w-auto" value={q.to} min={q.from} onChange={put("to")} /></div>
        {d?.warehouses?.length > 1 && (
          <div className="space-y-1"><Label htmlFor="rw">Store</Label><select id="rw" className={`${selectCls} w-auto!`} value={q.warehouse} onChange={put("warehouse")}><option value="">All</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        )}
        <Button variant="outline" disabled={!d?.movements.length} onClick={csv}><Download className="h-4 w-4" />Excel (CSV)</Button>
        <Button variant="outline" disabled={!d} onClick={() => printReport(d, group, business?.companyName || "", sym)}><Printer className="h-4 w-4" />Print</Button>
        {busy && <Loader2 className="mb-2 h-4 w-4 animate-spin text-muted-foreground" />}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Tile label="Requests" value={n0(d.totals.requests)} note={d.totals.declined ? `${d.totals.declined} declined` : null} />
            <Tile label="Used up" value={d.money ? cash(d.totals.usedValue) : n0(d.totals.used)} note={d.money ? `${n0(d.totals.used)} pieces` : "pieces"} />
            <Tile label="Out with staff now" value={d.money ? cash(d.outValue) : n0(d.totals.outPieces)} note={d.totals.latePieces ? `${n0(d.totals.latePieces)} late` : d.money ? `${n0(d.totals.outPieces)} pieces` : "pieces"} alert={d.totals.latePieces > 0} />
            <Tile label="Damaged and lost" value={d.money ? cash(d.totals.lostValue) : n0(d.totals.damaged + d.totals.lost)} note={`${n0(d.totals.damaged)} damaged, ${n0(d.totals.lost)} lost`} />
          </div>
          {d.unpriced > 0 && <p className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />{d.unpriced} hand-over{d.unpriced === 1 ? "" : "s"} had no buying price, so the value above and the accounts leave them out. Set the buying price on the product.</p>}

          <section className="space-y-2">
            <div className="flex items-center gap-2"><Label htmlFor="rg" className="shrink-0">Show by</Label><select id="rg" className={`${selectCls} w-auto!`} value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}</select></div>
            {!d[group].length ? <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">Nothing was handed over in this period.</p> : (
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader><TableRow><TableHead>{GROUPS.find((g) => g.key === group).label}</TableHead>{cols.map(([h]) => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader>
                  <TableBody>
                    {d[group].map((r, i) => <TableRow key={i}><TableCell className="font-medium">{nameIn(group, r)}</TableCell>{cols.map(([h, f]) => <TableCell key={h} className="text-right tabular-nums">{f(r)}</TableCell>)}</TableRow>)}
                    <TableRow className="font-semibold"><TableCell>Total</TableCell>{cols.map(([h, f]) => <TableCell key={h} className="text-right tabular-nums">{f(d.totals)}</TableCell>)}</TableRow>
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          {d.out.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Out with staff now</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {d.out.map((o, i) => (
                  <li key={i}><button type="button" onClick={() => onOpen(o.requestId)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-muted/50">
                    <span className="min-w-0"><span className="font-medium">{o.item}</span> · {o.person}<span className="block text-xs text-muted-foreground">{o.ref}{o.dueOn ? ` · due ${fmtDay(o.dueOn)}` : ""}</span></span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">{o.late && <Badge variant="destructive">Late</Badge>}{n0(o.pieces)}{d.money ? ` · ${cash(o.value)}` : ""}</span>
                  </button></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
