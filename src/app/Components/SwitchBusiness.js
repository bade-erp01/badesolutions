"use client";

// Switch business: the businesses this person belongs to with their one login (backend
// lib/memberships.js). GET /api/memberships lists them; POST /api/memberships/:id/switch opens a
// new session for that business (the old one ends), then the app reloads on its address.

import { useEffect, useState } from "react";
import { ArrowLeftRight, Building2, Check, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { erpVersion } from "@/lib/erpPath";
import { ErrorMessage } from "../../../Functions/Mics";

// the same slug as the login page (src/app/Login/page.js)
const slugOf = (name) => String(name || "").toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

export default function SwitchBusiness() {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let cancelled = false;
    api.get("/api/memberships").then((r) => { if (!cancelled && r.ok) setList(r.data?.memberships || []); });
    return () => { cancelled = true; };
  }, []);
  if (!list || list.length < 2) return null; // only one business: nothing to switch to

  const go = async (m) => {
    if (m.current || busy) return;
    setBusy(m.id);
    const r = await api.post(`/api/memberships/${m.id}/switch`, {});
    if (!r.ok) {
      setBusy("");
      return ErrorMessage(r.error || r.data?.error || "Couldn't switch business");
    }
    window.location.assign(`/${slugOf(r.data?.Tenant || m.business)}/${erpVersion(window.location.pathname)}`);
  };

  return (
    <>
      <DropdownMenuLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><ArrowLeftRight className="h-3.5 w-3.5" /> Switch business</DropdownMenuLabel>
      {list.map((m) => (
        <DropdownMenuItem key={m.id} onSelect={(e) => { e.preventDefault(); go(m); }} disabled={Boolean(busy)} className="gap-2">
          {busy === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : m.logo ? <img src={m.logo} alt="" className="h-4 w-4 rounded object-cover" /> : <Building2 className="h-4 w-4" />}
          <span className="min-w-0 flex-1 truncate">{m.business}<span className="block text-[11px] text-muted-foreground">{m.role}</span></span>
          {m.current && <Check className="h-4 w-4 text-emerald-600" />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
    </>
  );
}
