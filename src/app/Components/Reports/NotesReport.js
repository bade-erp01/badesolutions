"use client";

// Credit note / debit note report for a date range (customers or vendors):
// GET /api/notes/report?kind=…&from=YYYY-MM-DD&to=YYYY-MM-DD[&status=] (backend lib/accounting/notesReport.js).
// Used from the floating menu of the four note pages. Admins, the CFO and accountants.

import { useState } from "react";
import moment from "moment";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AlertTriangle, Download, FileBarChart, FileText, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ErrorMessage } from "../../../../Functions/Mics";

const TITLES = {
  "customer-credit": "Customer credit notes",
  "customer-debit": "Customer debit notes",
  "vendor-credit": "Vendor credit notes",
  "vendor-debit": "Vendor debit notes",
};
const FIELD = "h-9 rounded-md border bg-background px-2 text-sm";
const money = (n) => (Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = (day) => moment(day, "YYYY-MM-DD").format("D MMM YYYY");
const STATUS_STYLE = { Closed: "bg-emerald-100 text-emerald-800", Open: "bg-amber-100 text-amber-800", Reversed: "bg-red-100 text-red-800" };

export default function NotesReport({ kind, business }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(moment().startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(moment().format("YYYY-MM-DD"));
  const [status, setStatus] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const title = TITLES[kind] || "Notes";
  const who = kind?.startsWith("vendor") ? "Vendor" : "Customer";

  const load = async () => {
    if (!from || !to) return ErrorMessage("Choose a start and an end date.");
    if (from > to) return ErrorMessage("The start date must not be after the end date.");
    setLoading(true);
    const r = await api.get(`/api/notes/report?kind=${kind}&from=${from}&to=${to}${status ? `&status=${status}` : ""}`);
    setLoading(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not load the report");
    setData(r.data);
  };

  const period = data ? `${show(data.from)} – ${show(data.to)}${data.status ? ` (${data.status} only)` : ""}` : "";
  const fileName = data ? `${title.replace(/ /g, "_")}_${data.from}_to_${data.to}` : "report";

  const exportXlsx = () => {
    const rows = [
      [`${business?.companyName || ""}`],
      [`${title}: ${period}`],
      [],
      ["Number", "Date", who, "Reason", "Amount", "Status", "Raised by", "Approved by"],
      ...data.rows.map((r) => [r.number, r.date, r.party, r.reference, r.amount, r.status, r.raisedBy, r.approvedBy]),
      [],
      ["", "", "", "Total", data.totals.amount],
      ...Object.entries(data.totals.byStatus).map(([s, x]) => ["", "", "", `${s} (${x.count})`, x.amount]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [14, 12, 30, 40, 16, 10, 20, 20].map((wch) => ({ wch }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Notes");
    if (data.byParty.length) {
      const ws2 = XLSX.utils.aoa_to_sheet([[who, "Notes", "Amount (not reversed)"], ...data.byParty.map((p) => [p.party, p.count, p.amount])]);
      ws2["!cols"] = [{ wch: 34 }, { wch: 8 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws2, `By ${who.toLowerCase()}`);
    }
    saveAs(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/octet-stream" }), `${fileName}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF("landscape", "pt", "a4");
    doc.setFontSize(14);
    doc.text(business?.companyName || "", 40, 40);
    doc.setFontSize(11);
    doc.text(`${title}: ${period}`, 40, 60);
    autoTable(doc, {
      startY: 75,
      head: [["Number", "Date", who, "Reason", "Amount", "Status", "Raised by", "Approved by"]],
      body: data.rows.map((r) => [r.number, show(r.date), r.party, r.reference, money(r.amount), r.status, r.raisedBy, r.approvedBy]),
      foot: [["", "", "", "Total", money(data.totals.amount), "", "", ""]],
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [30, 41, 59] },
      footStyles: { fillColor: [241, 245, 249], textColor: 20, fontStyle: "bold" },
      columnStyles: { 3: { cellWidth: 180 }, 4: { halign: "right" } },
    });
    let y = doc.lastAutoTable.finalY + 20;
    doc.setFontSize(9);
    for (const [s, x] of Object.entries(data.totals.byStatus)) {
      doc.text(`${s}: ${x.count} note(s), ${money(x.amount)}`, 40, y);
      y += 14;
    }
    doc.save(`${fileName}.pdf`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="flex w-full items-center gap-2 rounded-md p-4 text-xs text-white shadow-sm transition-colors duration-200 hover:bg-gray-700">
          <FileBarChart className="h-5 w-5" />
          {title} report
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-6xl overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{title} report</DialogTitle>
          <DialogDescription>Every note dated in the period, with totals by status. Closed notes are in the books; Reversed ones were undone.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs">
            Start date
            <input type="date" aria-label="Start date" className={FIELD} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex flex-col text-xs">
            End date
            <input type="date" aria-label="End date" className={FIELD} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="flex flex-col text-xs">
            Status
            <select aria-label="Status" className={FIELD} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="Closed">Closed</option>
              <option value="Open">Open</option>
              <option value="Reversed">Reversed</option>
            </select>
          </label>
          <Button size="sm" onClick={load} disabled={loading}>
            {loading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Show
          </Button>
          {data && data.rows.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={exportXlsx}><Download className="mr-1 h-4 w-4" />Excel</Button>
              <Button variant="outline" size="sm" onClick={exportPdf}><FileText className="mr-1 h-4 w-4" />PDF</Button>
            </>
          )}
        </div>

        {data && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{period}</p>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">All notes</p>
                <p className="text-lg font-semibold tabular-nums">{money(data.totals.amount)}</p>
                <p className="text-xs text-muted-foreground">{data.totals.count} note(s)</p>
              </div>
              {Object.entries(data.totals.byStatus).map(([s, x]) => (
                <div key={s} className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">{s === "Closed" ? "Closed (in the books)" : s}</p>
                  <p className="text-lg font-semibold tabular-nums">{money(x.amount)}</p>
                  <p className="text-xs text-muted-foreground">{x.count} note(s)</p>
                </div>
              ))}
            </div>

            {data.oddDates.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{data.oddDates.length} note(s) carry a date far from the day they were made, probably a typing mistake:</p>
                  <ul className="mt-1 list-disc pl-5 text-xs">
                    {data.oddDates.map((x) => <li key={x.number}>{x.number}: dated {show(x.date)}, made on {show(x.savedOn)}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {data.rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No notes in this period.</p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Number</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">{who}</th>
                      <th className="px-3 py-2">Reason</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Raised by</th>
                      <th className="px-3 py-2">Approved by</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap px-3 py-2 font-medium">{r.number}</td>
                        <td className="whitespace-nowrap px-3 py-2">{show(r.date)}</td>
                        <td className="px-3 py-2">{r.party}</td>
                        <td className="max-w-xs truncate px-3 py-2" title={r.reference}>{r.reference}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{money(r.amount)}</td>
                        <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status] || ""}`}>{r.status}</span></td>
                        <td className="px-3 py-2">{r.raisedBy}</td>
                        <td className="px-3 py-2">{r.approvedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t bg-muted/40 font-semibold">
                    <tr>
                      <td className="px-3 py-2" colSpan={4}>Total ({data.totals.count})</td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(data.totals.amount)}</td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {data.byParty.length > 1 && (
              <details className="rounded-md border p-3 text-sm">
                <summary className="cursor-pointer font-medium">By {who.toLowerCase()} (not counting reversed notes)</summary>
                <div className="mt-2 divide-y">
                  {data.byParty.map((p) => (
                    <div key={p.party} className="flex justify-between py-1.5">
                      <span>{p.party || "—"} <span className="text-xs text-muted-foreground">({p.count})</span></span>
                      <span className="tabular-nums">{money(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
