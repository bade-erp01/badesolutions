"use client";

// Loyalty points report (backend controllers/storeLoyalty.js report; docs/store-loyalty.md):
// what the business owes shoppers in points against the ledger (Loyalty Points Owed), points
// earned / used / given back / expired / referral rewards month by month, and the top holders and
// referrers. Admins, the CFO and accountants.
//   GET /api/store-loyalty/report?months=12

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gift, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { toast } from "sonner";

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n) => (Number(n) || 0).toLocaleString("en-NG");
const monthName = (m) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-NG", { month: "short", year: "numeric" });
const COLS = [
  ["earned", "Earned"],
  ["referrals", "Referral rewards"],
  ["adjusted", "Adjusted"],
  ["spent", "Used on orders"],
  ["givenBack", "Given back"],
  ["expired", "Expired"],
];

export default function LoyaltyPointsPage() {
  const base = useErpBase();
  const [months, setMonths] = useState(12);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let gone = false;
    (async () => {
      const r = await api.get(`/api/store-loyalty/report?months=${months}`);
      if (gone) return;
      if (!r.ok) {
        setError(r.data?.error || r.error || "Couldn't load the report");
        toast.error(r.data?.error || r.error || "Couldn't load the report");
        return;
      }
      setError("");
      setData(r.data);
    })();
    return () => {
      gone = true;
    };
  }, [months]);

  if (error) return <p className="p-6 text-sm text-destructive">{error}</p>;
  if (!data) return <p className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  const diff = Number(data.owed.difference) || 0;
  const rows = [...data.months].reverse();
  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold"><Gift className="h-5 w-5 text-primary" /> Loyalty points</h1>
          <p className="text-sm text-muted-foreground">
            Points your online-store shoppers hold, and what they&apos;re worth in your books.{" "}
            {!data.on && "Loyalty is switched off now: shoppers keep the points they earned. "}
            <Link href={`${base}/Settings?tab=loyalty`} className="text-primary hover:underline">Settings</Link>
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Months
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            {[3, 6, 12, 24, 36].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Points ready" value={num(data.points.ready)} note={`${num(data.points.holders)} shoppers · ${naira(data.owed.readyValue)} at ${naira(data.pointValue)} a point`} />
        <Kpi label="Points on the way" value={num(data.points.pending)} note="Ready once each order's return period ends (not in the books yet)" />
        <Kpi label="Loyalty Points Owed (ledger)" value={naira(data.owed.ledger)} note="The liability in your balance sheet" />
        <Kpi
          label="Difference"
          value={naira(diff)}
          note={Math.abs(diff) < 0.01 ? "The ledger matches the points held." : "Points earned at another point value, or journals still waiting to be written."}
          warn={Math.abs(diff) >= 0.01}
        />
      </div>
      {data.owed.unbooked > 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {data.owed.unbooked} journal(s) for points are waiting to be written; tonight&apos;s run tries again.
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Month</th>
              {COLS.map(([k, label]) => <th key={k} className="px-3 py-2 text-right">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className="border-t">
                <td className="px-3 py-2 font-medium">{monthName(r.month)}</td>
                {COLS.map(([k]) => <td key={k} className="px-3 py-2 text-right tabular-nums">{r[k] ? naira(r[k]) : "–"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">Amounts in naira, as booked to Loyalty Points Owed: earned, referral rewards and points added raise it; points used, given back to shoppers is the opposite of used, and expired points go to Other Income.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <TopList title="Most points held" rows={data.topHolders} unit="points" />
        <TopList title="Top referrers" rows={data.topReferrers} unit="friends" empty="No referral rewards yet." />
      </div>
    </div>
  );

  function TopList({ title, rows: list, unit, empty = "No points held yet." }) {
    return (
      <div className="rounded-xl border p-4">
        <h2 className="mb-2 text-sm font-semibold">{title}</h2>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ol className="divide-y text-sm">
            {list.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-1.5">
                <Link href={`${base}/crm/crm/${c.id}`} className="min-w-0 truncate text-primary hover:underline">{c.name || "Customer"}</Link>
                <span className="shrink-0 tabular-nums">{num(c.value)} {unit}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }
}

function Kpi({ label, value, note, warn = false }) {
  return (
    <div className={`rounded-xl border p-4 ${warn ? "border-amber-300 dark:border-amber-900" : ""}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${warn ? "text-amber-700 dark:text-amber-400" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
