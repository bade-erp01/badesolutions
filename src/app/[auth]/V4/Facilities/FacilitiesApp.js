"use client";

// Facilities: my requests and what I hold; for storekeepers what waits and what is out; items, kits
// and the report.   GET /api/facilities  { me, warehouses, mine, holding, waiting, out }

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, BookOpen, ChevronRight, Loader2, PackageOpen, Plus } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import NewRequest from "./NewRequest";
import RequestSheet from "./RequestSheet";
import ItemsAndKits from "./ItemsAndKits";
import Report from "./Report";
import { STATUS, fmtDay, fmtWhen, pcs, statusLabel } from "./shared";

function RequestList({ rows, onOpen, empty, who = false }) {
  if (!rows.length) return <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {rows.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => onOpen(r.id)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-muted/50 sm:px-4">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{who ? r.requester.name : r.purpose}</span>
                <Badge variant={STATUS[r.status]?.variant || "outline"}>{statusLabel(r)}</Badge>
                {r.late && <Badge variant="destructive">Late</Badge>}
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                {who && `${r.purpose} · `}{r.lines.map((l) => `${l.name} × ${l.asked.toLocaleString("en-NG")}`).join(", ")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {r.ref} · {r.warehouse.name} · {r.neededOn ? `needed ${fmtDay(r.neededOn)}` : fmtWhen(r.createdAt)}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Holding({ rows, onOpen }) {
  if (!rows.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Items you are holding</h2>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((h, i) => (
          <li key={`${h.requestId}-${i}`}>
            <button type="button" onClick={() => onOpen(h.requestId)} className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-3 py-3 text-left hover:bg-muted/50 ${h.late ? "border-destructive/60" : ""}`}>
              <span className="min-w-0">
                <span className="block truncate font-medium">{h.name}</span>
                <span className={`block text-xs ${h.late ? "font-medium text-destructive" : "text-muted-foreground"}`}>
                  {h.dueOn ? (h.late ? `Was due back ${fmtDay(h.dueOn)}` : `Bring back by ${fmtDay(h.dueOn)}`) : "To bring back"}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{pcs(h.pieces)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function FacilitiesApp() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const openId = search.get("request");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [tab, setTab] = useState(search.get("tab") || "");

  const load = useCallback(async () => {
    const r = await api.get("/api/facilities");
    if (!r.ok) return setError(r.error || "Couldn't load Facilities");
    setError("");
    setData(r.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (id) => router.push(`${pathname}?request=${id}`, { scroll: false });
  const close = () => { router.push(pathname, { scroll: false }); load(); };

  if (error && !data) {
    return (
      <div className="space-y-3 p-6 text-sm">
        <p className="flex items-center gap-2 text-destructive"><AlertTriangle className="h-4 w-4" />{error}</p>
        <Button variant="outline" onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;

  const { me } = data;
  const seesReport = me.keeper || me.money;
  const many = me.keeper || me.manage || me.money;
  const current = tab || (me.keeper && data.waiting.length ? "desk" : "mine");
  const mine = (
    <div className="space-y-4">
      <Holding rows={data.holding} onOpen={open} />
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">My requests</h2>
        <RequestList rows={data.mine} onOpen={open} empty="You haven't asked for anything yet." />
      </section>
    </div>
  );

  return (
    <div className="space-y-4 p-1 pb-24 md:pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold"><PackageOpen className="h-5 w-5" />Facilities</h1>
          <p className="text-sm text-muted-foreground">
            {me.keeper && data.waiting.length
              ? `${data.waiting.length} request${data.waiting.length === 1 ? "" : "s"} waiting for you to hand over.`
              : "Ask a store for the items you need, and see what you have to bring back."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          {/* written in docs/guides/facilities/facilities.md, built by scripts/build-accounting-guides.mjs */}
          <Button asChild variant="outline" className="max-sm:order-2 max-sm:h-11 max-sm:w-full"><a href="/guides/facilities/facilities-instructions.pdf" target="_blank" rel="noopener"><BookOpen className="h-4 w-4" />How to use this page (PDF)</a></Button>
          <Button onClick={() => setAsking(true)} className="max-sm:h-11 max-sm:w-full"><Plus className="h-4 w-4" />Request items</Button>
        </div>
      </div>

      {many ? (
        <Tabs value={current} onValueChange={setTab}>
          <TabsList className="max-w-full justify-start overflow-x-auto">
            <TabsTrigger value="mine">Mine</TabsTrigger>
            {me.keeper && <TabsTrigger value="desk">To hand over ({data.waiting.length})</TabsTrigger>}
            {me.keeper && <TabsTrigger value="out">Out ({data.out.length})</TabsTrigger>}
            {me.manage && <TabsTrigger value="items">Items</TabsTrigger>}
            {seesReport && <TabsTrigger value="report">Report</TabsTrigger>}
          </TabsList>
          <TabsContent value="mine">{mine}</TabsContent>
          {me.keeper && <TabsContent value="desk"><RequestList rows={data.waiting} onOpen={open} who empty="Nothing waiting. New requests show here." /></TabsContent>}
          {me.keeper && <TabsContent value="out"><RequestList rows={data.out} onOpen={open} who empty="Nothing is out with staff." /></TabsContent>}
          {me.manage && <TabsContent value="items"><ItemsAndKits warehouses={data.warehouses} /></TabsContent>}
          {seesReport && <TabsContent value="report"><Report onOpen={open} /></TabsContent>}
        </Tabs>
      ) : mine}

      {asking && <NewRequest warehouses={data.warehouses} onClose={() => setAsking(false)} onDone={(id) => { setAsking(false); setTab("mine"); load(); if (id) open(id); }} />}
      {openId && <RequestSheet key={openId} id={openId} onClose={close} />}
    </div>
  );
}
