"use client";

// Business administrators: is BADE working? (backend lib/health.js, GET /api/status): a plain
// status per part, uptime, and recent incidents. No internal details.

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS = {
  operational: { color: "#0aac23", label: "Operational", Icon: CheckCircle2, banner: "All BADE services are working normally." },
  degraded: { color: "#fbb315", label: "Degraded", Icon: AlertTriangle, banner: "Some BADE services are slower or partly affected. We are on it." },
  outage: { color: "#dc3c3d", label: "Outage", Icon: XCircle, banner: "Part of BADE is not working right now. We are on it." },
};
const when = (t) => new Date(t).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const pct = (v) => (v === null || v === undefined ? "—" : `${v}%`);

export default function ServiceStatusPage() {
  const { user: session } = useUser() || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await api.get("/api/status");
    if (r.ok) { setData(r.data); setError(""); } else setError(r.data?.error || r.error || "Could not load the status");
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  if (!(session?.user?.isAdmin === true || session?.user?.isDev === true)) {
    return <p className="p-6 text-sm text-muted-foreground">Only administrators can see the service status.</p>;
  }
  const overall = data ? STATUS[data.status] || STATUS.outage : null;
  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">BADE service status</h1>
          <p className="text-sm text-muted-foreground">{data ? `Checked ${when(data.checkedAt)} · refreshes every minute` : "Checking…"}</p>
        </div>
        <Button size="sm" variant="outline" onClick={load} aria-label="Check again"><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!data && !error && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking…</p>}
      {data && (
        <>
          <div className="flex items-center gap-3 rounded-lg border p-4">
            <overall.Icon className="h-7 w-7 shrink-0" style={{ color: overall.color }} aria-hidden="true" />
            <div>
              <p className="font-semibold">{overall.label}</p>
              <p className="text-sm text-muted-foreground">{overall.banner}</p>
            </div>
          </div>
          {/* wide screens: the parts on the left, uptime and incidents beside them */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Services</CardTitle>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {data.parts.map((p) => {
                const s = STATUS[p.status] || STATUS.outage;
                return (
                  <div key={p.key} className="flex items-center justify-between gap-3 px-4 py-3">
                    <p className="text-sm">{p.label}</p>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium"><s.Icon className="h-4 w-4" style={{ color: s.color }} aria-hidden="true" />{s.label}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
          <div className="space-y-6 min-w-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Uptime, last 24 hours</p><p className="text-3xl font-semibold">{pct(data.uptime?.last24h)}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Uptime, last 7 days</p><p className="text-3xl font-semibold">{pct(data.uptime?.last7d)}</p></CardContent></Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent incidents</CardTitle>
              <CardDescription>When a part of BADE was down in the last 7 days.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {data.incidents.length === 0 && <p className="py-2 text-sm text-muted-foreground">No incidents in the last 7 days.</p>}
              {data.incidents.map((i) => (
                <div key={`${i.part}-${i.from}`} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                  <span>{i.part}</span>
                  <span className="text-muted-foreground">{when(i.from)} – {i.to ? when(i.to) : "ongoing"}</span>
                </div>
              ))}
            </CardContent>
          </Card>
          </div>
          </div>
        </>
      )}
    </div>
  );
}
