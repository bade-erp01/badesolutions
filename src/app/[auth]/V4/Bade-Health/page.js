"use client";

// BADE staff only (isDev): server health (backend lib/health.js, GET /api/bade/health): every part
// now, response times and the background worker over the last 24 h / 7 days, and when each part
// was down. Colors follow the dataviz reference palette: series slots 1-3 (validated light and
// dark), status colors only with an icon and a word.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { AlertTriangle, CheckCircle2, Loader2, MinusCircle, RefreshCw, XCircle } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PALETTE = {
  light: { s1: "#257de0", s2: "#f47230", s3: "#00b894", ink: "#191919", ink2: "#666666", grid: "#e7e7e7", axis: "#c2c2c2", surface: "#ffffff" },
  dark: { s1: "#338ced", s2: "#e76624", s3: "#00a888", ink: "#efefef", ink2: "#9c9c9c", grid: "#303030", axis: "#474747", surface: "#191919" },
};
const STATUS = {
  green: { color: "#0aac23", label: "OK", Icon: CheckCircle2 },
  amber: { color: "#fbb315", label: "Degraded", Icon: AlertTriangle },
  red: { color: "#dc3c3d", label: "Down", Icon: XCircle },
};
const LONG = { g: "green", a: "amber", r: "red" };
const RANGES = [{ key: "24h", label: "Last 24 hours", ms: 24 * 3600e3 }, { key: "7d", label: "Last 7 days", ms: 7 * 24 * 3600e3 }];
const hhmm = (t) => new Date(t).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });
const dayTime = (t) => new Date(t).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// the three Redis databases (backend lib/redis.js databases()), in the order they are tried
const REDIS_STATE = {
  "in-use": { label: "In use", Icon: CheckCircle2, color: "#0aac23" },
  standby: { label: "Working, on standby", Icon: CheckCircle2, color: "#0aac23" },
  exhausted: { label: "Exhausted", Icon: AlertTriangle, color: "#fbb315" },
  unreachable: { label: "Unreachable", Icon: XCircle, color: "#dc3c3d" },
  duplicate: { label: "Same as an earlier one", Icon: AlertTriangle, color: "#fbb315" },
  memory: { label: "In-memory", Icon: MinusCircle },
  "not-set": { label: "Not set", Icon: MinusCircle },
};

function RedisDatabases({ list }) {
  if (!list?.length) return null;
  return (
    <ul className="space-y-1.5 border-t pt-2">
      {list.map((d) => {
        const s = REDIS_STATE[d.state] || REDIS_STATE["not-set"];
        return (
          <li key={d.setting} className="text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{d.setting}</span>
              <span className="inline-flex items-center gap-1">
                <s.Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" style={s.color ? { color: s.color } : undefined} aria-hidden="true" />
                {s.label}
              </span>
            </div>
            {d.host && <p className="break-all text-muted-foreground">{d.host}{d.checkedAt ? ` · checked ${hhmm(d.checkedAt)}` : ""}</p>}
            {d.reason && <p className="break-words text-muted-foreground">{d.reason}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.red;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium">
      <s.Icon className="h-4 w-4" style={{ color: s.color }} aria-hidden="true" />
      {s.label}
    </span>
  );
}

// a label at the end of each line (series identity is never color alone)
const endLabel = (name, color, total) => function EndLabel({ x, y, index }) {
  if (index !== total - 1 || x == null || y == null) return null;
  return <text x={x + 6} y={y} dy={4} fontSize={11} fill={color}>{name}</text>;
};

function ChartTooltip({ active, payload, label, unit, c }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border px-2.5 py-1.5 text-xs shadow-sm" style={{ background: c.surface, color: c.ink }}>
      <p className="mb-1" style={{ color: c.ink2 }}>{dayTime(label)}</p>
      {payload.filter((p) => p.value != null).map((p) => (
        <p key={p.dataKey} className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-3" style={{ background: p.color }} />
          {p.name}: <b>{p.value}{unit}</b>
        </p>
      ))}
    </div>
  );
}

export default function BadeHealthPage() {
  const { user: session } = useUser() || {};
  const { resolvedTheme } = useTheme();
  const c = PALETTE[resolvedTheme === "dark" ? "dark" : "light"];
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState("24h");
  const [table, setTable] = useState(false);

  const load = useCallback(async () => {
    const r = await api.get("/api/bade/health");
    if (r.ok) { setData(r.data); setError(""); } else setError(r.data?.error || r.error || "Could not load the health check");
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  const samples = useMemo(() => {
    const ms = RANGES.find((r) => r.key === range).ms;
    const since = Date.now() - ms;
    return (data?.history || []).filter((s) => new Date(s.t).getTime() >= since).map((s) => ({ ...s, t: new Date(s.t).getTime() }));
  }, [data, range]);

  if (session?.user?.isDev !== true) return <p className="p-6 text-sm text-muted-foreground">This page is for BADE staff.</p>;

  const axisProps = { stroke: c.axis, tick: { fill: c.ink2, fontSize: 11 }, tickLine: false };
  const xAxis = <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={range === "24h" ? hhmm : (t) => new Date(t).toLocaleDateString("en-NG", { day: "numeric", month: "short" })} {...axisProps} />;
  const series = [
    { key: "cosmosMs", name: "Cosmos DB", color: c.s1 },
    { key: "jobsMs", name: "Job queue DB", color: c.s2 },
    { key: "redisMs", name: "Redis", color: c.s3 },
  ];

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Server health</h1>
          <p className="text-sm text-muted-foreground">
            Checked {data ? dayTime(data.checkedAt) : "…"} · samples every 5 minutes, kept 7 days. Alerts go by email to BADE staff when a part is down twice in a row.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <button key={r.key} type="button" onClick={() => setRange(r.key)} className={`rounded-full px-3 py-1 text-xs ${range === r.key ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>{r.label}</button>
          ))}
          <Button size="sm" variant="outline" onClick={load} aria-label="Check again"><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!data && !error && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking…</p>}

      {data && (
        <>
          {/* now: one tile per part */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.components.map((p) => (
              <Card key={p.key}>
                <CardContent className="space-y-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{p.label}</p>
                    <StatusBadge status={p.status} />
                  </div>
                  {p.note && <p className="text-xs text-muted-foreground">{p.note}</p>}
                  <p className="text-xs text-muted-foreground">
                    {Object.entries(p.metrics || {}).filter(([, v]) => v !== null && v !== undefined && typeof v !== "object").slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                  </p>
                  {p.key === "redis" && <RedisDatabases list={p.metrics?.databases} />}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* response times (one unit: ms) */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Response times (ms)</CardTitle>
                <CardDescription>How long each database took to answer a ping.</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setTable((v) => !v)}>{table ? "Show chart" : "Show as table"}</Button>
            </CardHeader>
            <CardContent>
              {samples.length < 2 ? (
                <p className="text-sm text-muted-foreground">Not enough samples yet: the first appear 5 minutes after the server starts.</p>
              ) : table ? (
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead><tr className="text-left text-muted-foreground"><th className="py-1">Time</th>{series.map((s) => <th key={s.key} className="py-1 text-right">{s.name}</th>)}<th className="py-1 text-right">Worker (min)</th></tr></thead>
                    <tbody>
                      {[...samples].reverse().map((s) => (
                        <tr key={s.t} className="border-t"><td className="py-1">{dayTime(s.t)}</td>{series.map((x) => <td key={x.key} className="py-1 text-right">{s[x.key] ?? "—"}</td>)}<td className="py-1 text-right">{s.workerMin ?? "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={samples} margin={{ top: 8, right: 84, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke={c.grid} vertical={false} />
                      {xAxis}
                      <YAxis {...axisProps} width={44} />
                      <Tooltip content={<ChartTooltip unit=" ms" c={c} />} cursor={{ stroke: c.axis }} />
                      <Legend wrapperStyle={{ fontSize: 12, color: c.ink2 }} />
                      {series.map((s) => (
                        <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: c.surface, strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} label={endLabel(s.name, s.color, samples.length)} />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* the worker (minutes since the last job finished; 5 = late, 15 = down) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Background worker: minutes since a job last finished</CardTitle>
              <CardDescription>A job runs every minute, so this stays near 0–1. Above 5 is late; above 15 the worker is down.</CardDescription>
            </CardHeader>
            <CardContent>
              {samples.length < 2 ? <p className="text-sm text-muted-foreground">Not enough samples yet.</p> : (
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={samples} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke={c.grid} vertical={false} />
                      {xAxis}
                      <YAxis {...axisProps} width={44} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip unit=" min" c={c} />} cursor={{ stroke: c.axis }} />
                      <ReferenceLine y={5} stroke={c.axis} strokeDasharray="4 4" label={{ value: "late", position: "insideTopRight", fill: c.ink2, fontSize: 11 }} />
                      <ReferenceLine y={15} stroke={c.axis} strokeDasharray="4 4" label={{ value: "down", position: "insideTopRight", fill: c.ink2, fontSize: 11 }} />
                      <Line type="stepAfter" dataKey="workerMin" name="Minutes since last job" stroke={c.s1} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: c.surface, strokeWidth: 2 }} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* when each part was degraded or down */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Status over time</CardTitle>
              <CardDescription className="flex flex-wrap gap-3">
                {Object.entries(STATUS).map(([k, s]) => <span key={k} className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: s.color }} />{s.label}</span>)}
                <span>· hover a block for its time</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {samples.length === 0 ? <p className="text-sm text-muted-foreground">No samples yet.</p> : data.components.map((p) => (
                <div key={p.key} className="flex items-center gap-3">
                  <p className="w-56 shrink-0 truncate text-xs">{p.label}</p>
                  <div className="flex h-4 flex-1 gap-px overflow-hidden rounded-sm" role="img" aria-label={`${p.label}: ${samples.filter((s) => LONG[s.s?.[p.key]] !== "green").length} of ${samples.length} samples not OK`}>
                    {samples.map((s) => {
                      const st = LONG[s.s?.[p.key]] || "green";
                      return <span key={s.t} title={`${dayTime(s.t)}: ${STATUS[st].label}`} className="h-full flex-1" style={{ background: STATUS[st].color, minWidth: 1 }} />;
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
