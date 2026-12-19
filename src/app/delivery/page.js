"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, MapPin, Package, RefreshCw, RotateCcw } from "lucide-react";
import api from "@/portals/delivery/lib/api";
import { RequireLogin } from "@/portals/delivery/lib/session";
import { useLive, useReconnect } from "@/portals/delivery/lib/live";
import AppHeader from "@/portals/delivery/components/AppHeader";
import { Alert, Card, StatusBadge, when } from "@/portals/delivery/components/ui";

const REFRESH_MS = 60 * 1000;

function Jobs() {
  const [tab, setTab] = useState("active");
  const [items, setItems] = useState(null);
  // store returns to collect (GET /api/portal/delivery/collections), shown under the deliveries
  const [collections, setCollections] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setRefreshing(true);
    const [r, c] = await Promise.all([api.get(`/jobs?status=${tab}`), api.get(`/collections?status=${tab}`)]);
    setRefreshing(false);
    if (c.ok) setCollections(c.data?.items || []);
    if (r.ok) {
      setItems(r.data?.items || []);
      setError("");
    } else setError(r.error);
  }, [tab]);

  // live: a job given to or taken from this agent; catch up after a dropped connection
  useLive("job:changed", (e) => {
    if (e.reason === "assigned") setNotice("A new delivery was assigned to you.");
    if (e.reason === "unassigned") setNotice("A delivery was given to another agent.");
    load();
  });
  useReconnect(load);

  // first load, then every minute and whenever the app comes back to the foreground
  useEffect(() => {
    setItems(null);
    load();
    const t = setInterval(load, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-xl space-y-4 px-4 pb-10 pt-4">
        {notice && (
          <button onClick={() => setNotice("")} className="block w-full text-left" aria-label="Dismiss">
            <Alert kind="info">{notice}</Alert>
          </button>
        )}
        <div className="flex items-center gap-2">
          <div className="flex flex-1 rounded-xl bg-p-surface p-1 shadow-sm ring-1 ring-p-line" role="tablist">
            {[
              ["active", "To deliver"],
              ["done", "Done"],
            ].map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${tab === key ? "bg-p-ink text-white" : "text-p-muted"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={load} className="rounded-xl bg-p-surface p-3 text-p-muted ring-1 ring-p-line hover:text-p-ink" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>

        {error && <Alert>{error}</Alert>}

        {collections.length > 0 && (
          <section aria-labelledby="collections-title" className="space-y-3">
            <h2 id="collections-title" className="flex items-center gap-2 text-sm font-semibold text-p-muted">
              <RotateCcw className="h-4 w-4" />
              {tab === "active" ? "Returns to collect" : "Returns collected"}
            </h2>
            <ul className="space-y-3">
              {collections.map((c) => (
                <li key={`${c.billId}-${c.returnId}`}>
                  <Link href={`/delivery/collections/${c.billId}/${c.returnId}`} className="block">
                    <Card className="flex items-center gap-3 p-4 transition hover:border-p-ink/30">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{c.customerName}</span>
                          <StatusBadge status={c.status} kind="collection" />
                        </div>
                        <p className="flex items-start gap-1.5 text-sm text-p-muted">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                          <span className="line-clamp-2">{c.address || "No address on file"}</span>
                        </p>
                        <p className="text-xs text-p-muted">
                          Return R{c.returnNo} · {c.ref} · {c.items?.length || 0} item{c.items?.length === 1 ? "" : "s"} · {when(c.collectedAt || c.failedAt || c.assignedAt)}
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-p-muted" />
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {items === null ? (
          <p className="py-10 text-center text-sm text-p-muted">Loading deliveries…</p>
        ) : items.length === 0 && collections.length > 0 ? null : items.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Package className="h-8 w-8 text-p-muted" />
            <p className="font-medium">{tab === "active" ? "No deliveries assigned to you" : "Nothing delivered in the last 30 days"}</p>
            <p className="text-sm text-p-muted">{tab === "active" ? "New deliveries appear here when the invoicer assigns them." : ""}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((j) => (
              <li key={j.id}>
                <Link href={`/delivery/jobs/${j.id}`} className="block">
                  <Card className="flex items-center gap-3 p-4 transition hover:border-p-ink/30">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{j.customer?.name}</span>
                        <StatusBadge status={j.status} />
                      </div>
                      <p className="flex items-start gap-1.5 text-sm text-p-muted">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="line-clamp-2">{j.customer?.address || "No address on file"}</span>
                      </p>
                      <p className="text-xs text-p-muted">
                        {j.ref} · {j.items?.length || 0} item{j.items?.length === 1 ? "" : "s"} · {j.warehouseName} ·{" "}
                        {when(j.deliveredAt || j.failedAt || j.assignedAt)}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-p-muted" />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

export default function Home() {
  return (
    <RequireLogin>
      <Jobs />
    </RequireLogin>
  );
}
