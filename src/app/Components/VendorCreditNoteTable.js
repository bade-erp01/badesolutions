'use client';

// Vendor credit notes and vendor debit notes (one table for both pages, Path.id says which).
import { useMemo, useState } from 'react';
import Link from "next/link";
import moment from "moment";
import { useParams } from "next/navigation";
import { Search } from "lucide-react";
import { Encrypt } from "../../../Functions/Mics";

const STATUS_STYLE = {
  Closed: "bg-emerald-100 text-emerald-800",
  Open: "bg-amber-100 text-amber-800",
  Reversed: "bg-red-100 text-red-800",
};
const money = (n) => (Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "YYYY-MM-DD" (new notes) or "M/D/YYYY" (older ones)
const showDate = (d) => {
  const m = moment(String(d || ""), ["YYYY-MM-DD", "M/D/YYYY"], true);
  return m.isValid() ? m.format("D MMM YYYY") : String(d || "");
};

export default function VendorCreditnoteTable({ data, vendorsList }) {
  const Path = useParams();
  const isDebit = Path.id === "Vendor-DebitNote";
  const notes = useMemo(() => (Array.isArray(data) ? data : data?.VendorMemos || data?.VendorDebitNotes || []), [data]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 15;

  const vendorName = (id) => (vendorsList || []).find((v) => String(v._id) === String(id))?.Name || "—";
  // the same shape as the customer notes: /<auth>/V4/<Module>/<Module>/<page>/<page>/<id>
  const link = (id) => {
    const section = isDebit ? "Vendor-DebitNote" : "Vendor-CreditNote";
    return `/${Path.auth}/V4/${Path.Module}/${Path.Module}/${section}/${section}/${Encrypt(id)}`;
  };

  const q = query.trim().toLowerCase();
  const filtered = q
    ? notes.filter((n) => [n.CreditId, n.DebitId, vendorName(n.VendorId), n.reference, n.raisedBy, n.status].some((v) => String(v || "").toLowerCase().includes(q)))
    : notes;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(page, totalPages);
  const shown = filtered.slice((current - 1) * perPage, current * perPage);
  const label = isDebit ? "vendor debit notes" : "vendor credit notes";

  return (
    <div className="w-full space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isDebit ? "Vendor Debit Notes" : "Vendor Credit Notes"}</h1>
          <p className="text-sm text-muted-foreground">
            {isDebit ? "Extra charges from vendors: we owe them more once a note is closed." : "Credits from vendors (returns, allowances): we owe them less once a note is closed."}
          </p>
        </div>
        <label className="relative">
          <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            aria-label={`Search ${label}`}
            className="h-9 w-64 rounded-md border bg-background pl-8 pr-2 text-sm"
            placeholder="Search number, vendor, reason…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Raised by</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  {notes.length ? "No notes match your search." : `No ${label} yet. Create one from the menu (bottom right).`}
                </td>
              </tr>
            ) : (
              shown.map((note) => (
                <tr key={note._id} className="hover:bg-muted/40">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={link(note._id)} className="font-medium text-blue-600 hover:underline">
                      {note.CreditId || note.DebitId}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{showDate(note.Date)}</td>
                  <td className="px-4 py-3">{vendorName(note.VendorId)}</td>
                  <td className="max-w-xs truncate px-4 py-3" title={note.reference}>{note.reference}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{money(note.Total)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[note.status] || "bg-muted"}`}>{note.status}</span>
                  </td>
                  <td className="px-4 py-3">{note.raisedBy}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > perPage && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button className="rounded-md border px-3 py-1.5 disabled:opacity-50" onClick={() => setPage(current - 1)} disabled={current === 1}>← Previous</button>
          <span className="text-muted-foreground">Page {current} of {totalPages} · {filtered.length} notes</span>
          <button className="rounded-md border px-3 py-1.5 disabled:opacity-50" onClick={() => setPage(current + 1)} disabled={current === totalPages}>Next →</button>
        </div>
      )}
    </div>
  );
}
