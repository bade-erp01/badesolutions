"use client";

// Store analytics (backend controllers/storeAnalytics.js report, lib/store/analytics.js;
// docs/store-analytics.md): how shoppers find and use the online store. Visitors, page views,
// sources and devices come from the store's own counting (no cookies, no personal data); orders
// and revenue from the orders. Admins, the CFO and invoicers.
//   GET /api/store-analytics?from=YYYY-MM-DD&to=YYYY-MM-DD

import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { BarChart3, Loader2 } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "@/lib/api";
import { toast } from "sonner";

const PALETTE = {
  light: { s1: "#257de0", s2: "#f47230", ink2: "#666666", grid: "#e7e7e7", axis: "#c2c2c2" },
  dark: { s1: "#338ced", s2: "#e76624", ink2: "#9c9c9c", grid: "#303030", axis: "#474747" },
};
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n) => (Number(n) || 0).toLocaleString("en-NG");
const SOURCE = { direct: "Direct / typed", google: "Google", bing: "Bing", whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", x: "X (Twitter)", youtube: "YouTube", linkedin: "LinkedIn", email: "Email", sms: "SMS", ads: "Ads", other: "Other sites" };
const DEVICE = { mobile: "Phones", tablet: "Tablets", desktop: "Computers" };
const PAGE = { home: "Home", product: "Product pages", cart: "Cart", checkout: "Checkout", points: "My points", orders: "My orders", order: "Order pages", account: "Profile", register: "Sign-up", signin: "Sign-in", page: "Store pages", other: "Other" };

// Lagos days as YYYY-MM-DD
const lagos = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
function rangeFor(key) {
  const now = new Date();
  const today = lagos(now);
  const back = (n) => lagos(new Date(now.getTime() - n * 86400000));
  if (key === "7") return { from: back(6), to: today };
  if (key === "90") return { from: back(89), to: today };
  if (key === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (key === "lastMonth") {
    const [y, m] = today.split("-").map(Number);
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const last = new Date(Date.UTC(py, pm, 0)).getUTCDate();
    const mm = String(pm).padStart(2, "0");
    return { from: `${py}-${mm}-01`, to: `${py}-${mm}-${String(last).padStart(2, "0")}` };
  }
  return { from: back(29), to: today };
}
const RANGES = [
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["month", "This month"],
  ["lastMonth", "Last month"],
];

export default function StoreAnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const c = PALETTE[resolvedTheme === "dark" ? "dark" : "light"];
  const [key, setKey] = useState("30");
  const range = useMemo(() => rangeFor(key), [key]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      setLoading(true);
      const r = await api.get(`/api/store-analytics?from=${range.from}&to=${range.to}`);
      if (gone) return;
      setLoading(false);
      if (!r.ok) {
        setError(r.data?.error || r.error || "Couldn't load store analytics");
        toast.error(r.data?.error || r.error || "Couldn't load store analytics");
        return;
      }
      setError("");
      setData(r.data);
    })();
    return () => {
      gone = true;
    };
  }, [range]);

  if (error && !data) return <p className="p-6 text-sm text-destructive">{error}</p>;
  if (!data) return <p className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;

  const t = data.totals;
  const axis = { stroke: c.axis, tick: { fill: c.ink2, fontSize: 12 }, tickLine: false };
  const dayLabel = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
  const funnelTop = Math.max(1, ...data.funnel.map((f) => f.value));
  const empty = !t.visitors && !t.views && !t.orders;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold"><BarChart3 className="h-5 w-5 text-primary" /> Store analytics</h1>
          <p className="text-sm text-muted-foreground">
            How shoppers find and use your online store. Orders and revenue come from your orders; visits are counted without cookies or personal data.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <select aria-label="Period" value={key} onChange={(e) => setKey(e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
            {RANGES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>

      {!data.recorded && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Visits can&apos;t be recorded for this business yet (its database isn&apos;t ready for it). Orders and revenue still show. Contact BADE support.
        </p>
      )}
      {empty && data.recorded && (
        <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">No visits recorded in this period yet. Figures appear as shoppers use your store.</p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Visitors" value={num(t.visitors)} note={`${num(t.newVisitors)} new`} />
        <Kpi label="Page views" value={num(t.views)} note={t.visits ? `${(t.views / t.visits).toFixed(1)} per visit` : "—"} />
        <Kpi label="Orders" value={num(t.orders)} note="placed online (not cancelled)" />
        <Kpi label="Conversion" value={t.conversion == null ? "—" : `${t.conversion}%`} note="orders ÷ visitors" />
        <Kpi label="Revenue" value={naira(t.revenue)} note="online orders" />
        <Kpi label="Average order" value={naira(t.averageOrder)} note="revenue ÷ orders" />
      </div>

      <section className="rounded-xl border p-4">
        <h2 className="mb-3 text-sm font-semibold">Visitors and orders by day</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.days} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="day" tickFormatter={dayLabel} {...axis} minTickGap={16} />
              <YAxis yAxisId="v" {...axis} width={40} allowDecimals={false} />
              <YAxis yAxisId="o" orientation="right" {...axis} width={32} allowDecimals={false} />
              <Tooltip labelFormatter={dayLabel} />
              <Legend wrapperStyle={{ fontSize: 12, color: c.ink2 }} />
              <Bar yAxisId="v" dataKey="visitors" name="Visitors" fill={c.s1} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Line yAxisId="o" dataKey="orders" name="Orders" stroke={c.s2} strokeWidth={2} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border p-4">
          <h2 className="mb-3 text-sm font-semibold">From visit to order</h2>
          <ol className="space-y-2">
            {data.funnel.map((f, i) => {
              const prev = i ? data.funnel[i - 1].value : null;
              return (
                <li key={f.step} className="text-sm">
                  <div className="mb-1 flex justify-between gap-2">
                    <span>{f.step}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {num(f.value)}
                      {/* product views count views, not people: no percentage over 100 */}
                      {prev && f.value <= prev ? ` · ${Math.round((f.value / prev) * 100)}% of the step before` : prev ? ` · ${(f.value / Math.max(1, data.funnel[0].value)).toFixed(1)} per visitor` : ""}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (f.value / funnelTop) * 100)}%`, background: c.s1 }} />
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">&quot;Started checkout&quot; counts checkout attempts; orders still waiting for an online payment aren&apos;t counted as orders.</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Shares title="Where visitors come from" rows={data.sources} labels={SOURCE} color={c.s1} />
          <Shares title="Devices" rows={data.devices} labels={DEVICE} color={c.s2} />
        </section>
      </div>

      <section className="overflow-x-auto rounded-xl border">
        <h2 className="px-4 pt-4 text-sm font-semibold">Products</h2>
        <table className="mt-2 w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Product</th>
              <th className="px-3 py-2 text-right">Views</th>
              <th className="px-3 py-2 text-right">Added to cart</th>
              <th className="px-3 py-2 text-right">Add rate</th>
              <th className="px-3 py-2 text-right">Sold online (pieces)</th>
              <th className="px-4 py-2 text-right">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {data.products.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-3 text-muted-foreground">No product activity in this period.</td></tr>
            ) : data.products.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="px-4 py-2">{p.name || "A product no longer in the store"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(p.views)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(p.adds)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{p.addRate == null ? "—" : `${p.addRate}%`}</td>
                <td className="px-3 py-2 text-right tabular-nums">{num(p.sold)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{naira(p.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Terms title="What shoppers search for" rows={data.terms} empty="No searches yet." />
        <Terms title="Searches that found nothing" rows={data.noResults} empty="Every search found something." note="Products shoppers want that the store doesn't show: worth stocking, or naming the way shoppers do." />
        <Shares title="Pages viewed" rows={data.pages} labels={PAGE} color={c.s1} />
      </div>
    </div>
  );
}

function Kpi({ label, value, note }) {
  return (
    <div className="min-w-0 rounded-xl border p-3 sm:p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function Shares({ title, rows, labels, color }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <section className="rounded-xl border p-4">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((r) => (
            <li key={r.key}>
              <div className="flex justify-between gap-2">
                <span>{labels[r.key] || r.key}</span>
                <span className="tabular-nums text-muted-foreground">{num(r.value)} · {Math.round((r.value / total) * 100)}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-1.5 rounded-full" style={{ width: `${Math.max(2, (r.value / total) * 100)}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Terms({ title, rows, empty, note }) {
  return (
    <section className="rounded-xl border p-4">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      {note && <p className="mb-2 text-xs text-muted-foreground">{note}</p>}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="divide-y text-sm">
          {rows.map((r) => (
            <li key={r.key} className="flex justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">{r.key}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{num(r.value)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
