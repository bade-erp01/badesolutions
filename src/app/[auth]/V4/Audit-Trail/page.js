"use client";

// The audit trail (backend lib/auditTrail.js, audit H10): who changed the business's sensitive
// settings, users and roles, switched business, deleted or exported, and when. Only the names of
// the fields sent are kept, never their values. Administrators.
//   GET /api/audit-trail?before=<id>&action=<action>

import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

const ACTIONS = {
  "paystack.keys": "Paystack keys",
  "paystack.settings": "Online payment settings",
  "bade-collect.settings": "BADE collects settings",
  "bade-collect.review": "BADE collects review",
  "payroll.payout-settings": "Payroll payout settings",
  "business.switch": "Switched business",
  "user.create": "User created",
  "user.update": "User changed",
  "user.apps": "User's apps changed",
  "user.business-access": "User given another business",
  "store.settings": "Store settings",
  "store.domain": "Store address / domain",
  "store.developers": "Store developer settings",
  "courier.key": "Courier account key",
  "courier.settings": "Courier settings",
  "courier.book": "Courier booked",
  "courier.cancel": "Courier cancelled",
  settings: "Settings",
  export: "Export",
  delete: "Deleted",
};
const when = (d) => new Date(d).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AuditTrailPage() {
  const [action, setAction] = useState("");
  const [events, setEvents] = useState(null);
  const [next, setNext] = useState(null);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);

  const load = useCallback(async (before) => {
    const q = new URLSearchParams();
    if (before) q.set("before", before);
    if (action) q.set("action", action);
    const r = await api.get(`/api/audit-trail${q.toString() ? `?${q}` : ""}`);
    if (!r.ok) {
      const msg = r.data?.error || r.error || "Couldn't load the audit trail";
      setError(msg);
      toast.error(msg);
      return null;
    }
    setError("");
    return r.data;
  }, [action]);

  useEffect(() => {
    let gone = false;
    setEvents(null);
    load().then((d) => {
      if (gone || !d) return;
      setEvents(d.events);
      setNext(d.next);
    });
    return () => {
      gone = true;
    };
  }, [load]);

  const loadMore = async () => {
    setMore(true);
    const d = await load(next);
    setMore(false);
    if (!d) return;
    setEvents((e) => [...e, ...d.events]);
    setNext(d.next);
  };

  if (error) return <p className="p-6 text-sm text-destructive">{error}</p>;
  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold"><ShieldCheck className="h-5 w-5" /> Audit trail</h1>
          <p className="text-sm text-muted-foreground">Who changed payment keys and settings, users and their roles, store addresses, and who deleted or exported. Only the names of the fields are kept, never what was typed.</p>
        </div>
        <label className="text-sm">
          <span className="mr-2 text-muted-foreground">Show</span>
          <select className="rounded border bg-background px-2 py-1" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">Everything</option>
            {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

      {!events ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : !events.length ? (
        <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
      ) : (
        <>
        {/* phones: one card per record */}
        <ul className="space-y-2 md:hidden">
          {events.map((e) => (
            <li key={e.id} className="rounded border p-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">{ACTIONS[e.action] || e.action}</span>
                <span className="text-xs text-muted-foreground">{when(e.at)}</span>
              </div>
              <div>{e.by?.name || "—"}{e.by?.bade ? " (BADE)" : ""}</div>
              <div className="break-all font-mono text-xs text-muted-foreground">{e.method} {e.path}</div>
              {(e.fields || []).length > 0 && <div className="break-words text-xs text-muted-foreground">Fields: {e.fields.join(", ")}</div>}
              {e.ip && <div className="font-mono text-xs text-muted-foreground">IP {e.ip}</div>}
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded border md:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr><th className="p-2">When</th><th className="p-2">Who</th><th className="p-2">What</th><th className="p-2">Where</th><th className="p-2">Fields</th><th className="hidden p-2 lg:table-cell">IP</th></tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-t align-top">
                  <td className="whitespace-nowrap p-2">{when(e.at)}</td>
                  <td className="p-2">{e.by?.name || "—"}{e.by?.bade ? " (BADE)" : ""}</td>
                  <td className="p-2">{ACTIONS[e.action] || e.action}</td>
                  <td className="p-2 font-mono text-xs">{e.method} {e.path}</td>
                  <td className="p-2 text-xs">{(e.fields || []).join(", ") || "—"}</td>
                  <td className="hidden p-2 font-mono text-xs lg:table-cell">{e.ip || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      {next && (
        <button type="button" className="rounded border px-3 py-1.5 text-sm" onClick={loadMore} disabled={more}>
          {more ? "Loading…" : "Show older"}
        </button>
      )}
    </div>
  );
}
