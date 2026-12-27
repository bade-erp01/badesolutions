"use client";

// Settings → B2B access, BADE staff only (backend controllers/b2bConnection.js): every business on BADE,
// and whether it may use B2Bseller. Off until switched on here; off again disconnects it.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

export default function B2BAccess() {
  const [data, setData] = useState(null);
  const [problem, setProblem] = useState("");
  const [q, setQ] = useState("");
  const [onlyOn, setOnlyOn] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setProblem("");
    const r = await api.get("/api/b2b-access");
    if (!r.ok) return setProblem(r.error || "Could not load the businesses");
    setData(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.businesses || []).filter((b) => (!onlyOn || b.on) && b.companyName.toLowerCase().includes(t));
  }, [data, q, onlyOn]);

  const change = async (b, on) => {
    if (!on && !(await confirm({ title: `Switch B2B off for ${b.companyName}?`, text: b.connected ? "Its B2B shop is disconnected at once and closes. To use it again, switch it on and connect with a new code." : "It can no longer connect a B2B shop.", confirmText: "Switch off", danger: true }))) return;
    setBusy(b.id);
    const r = await api.put(`/api/b2b-access/${b.id}`, { on });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Could not change it");
    setData((d) => ({ ...d, businesses: d.businesses.map((x) => (x.id === b.id ? { ...x, on, ...(on ? {} : { connected: false, seller: "" }) } : x)) }));
    SuccessToast(`B2B is ${on ? "on" : "off"} for ${b.companyName}`);
  };

  if (!data) {
    return problem ? (
      <p className="text-sm text-red-600">
        {problem}{" "}
        <button type="button" className="underline" onClick={load}>
          Try again
        </button>
      </p>
    ) : (
      <div className="flex justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  const count = data.businesses.filter((b) => b.on).length;
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-lg font-semibold">B2B access</h2>
        <p className="text-sm text-muted-foreground">
          Only the businesses you switch on here can use B2Bseller. Their admins then see B2B shop in Settings. {count} of {data.businesses.length} are on.
        </p>
      </div>
      {!data.live && <p className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">B2B isn&apos;t open yet on this server. Your choices are kept and start to work when it opens.</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Input aria-label="Search businesses" placeholder="Search businesses" className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex items-center gap-2">
          <Switch id="b2b-only-on" checked={onlyOn} onCheckedChange={setOnlyOn} />
          <Label htmlFor="b2b-only-on">Only those that are on</Label>
        </div>
      </div>
      {rows.length ? (
        <ul className="divide-y rounded-lg border">
          {rows.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0 text-sm">
                <p className="break-words font-medium">{b.companyName}</p>
                <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  {b.on ? "B2B is on" : "B2B is off"}
                  {b.connected && <Badge variant="secondary">Shop connected</Badge>}
                  {!b.active && <Badge variant="outline">Business not active</Badge>}
                </p>
              </div>
              <Switch aria-label={`B2B for ${b.companyName}`} checked={b.on} disabled={busy === b.id} onCheckedChange={(on) => change(b, on)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No business matches.</p>
      )}
    </div>
  );
}
