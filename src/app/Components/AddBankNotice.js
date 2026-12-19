"use client";

// Home page, administrators only: the business has no way to take online payments yet, so it is
// asked to add its bank account (Settings → Online payments, backend lib/payments/badeCollect.js).
// "Later" hides it for 7 days on this device.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Landmark } from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { Button } from "@/components/ui/button";

const LATER_MS = 7 * 24 * 60 * 60 * 1000;

export default function AddBankNotice({ user, business }) {
  const base = useErpBase();
  const [show, setShow] = useState(false);
  const key = `bade.addBank.later.${business?._id || ""}`;
  // a business that only uses the HR app takes no payments
  const niches = business?.niches || [];
  const hrOnly = niches.length === 1 && niches[0] === "hr";
  const ask = user?.isAdmin === true && !hrOnly;

  useEffect(() => {
    if (!ask) return undefined;
    try {
      if (Date.now() - Number(window.localStorage.getItem(key) || 0) < LATER_MS) return undefined;
    } catch {
      /* private mode: ask */
    }
    let gone = false;
    api.get("/api/online-payments/settings").then((r) => {
      if (gone || !r.ok) return;
      const c = r.data?.badeCollect;
      setShow(!r.data?.connected && !c?.bade && !c?.settingUp);
    });
    return () => {
      gone = true;
    };
  }, [ask, key]);

  if (!ask || !show) return null;
  const later = () => {
    setShow(false);
    try {
      window.localStorage.setItem(key, String(Date.now()));
    } catch {
      /* private mode: hidden until the page reloads */
    }
  };
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center">
      <Landmark className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="flex-1 text-sm">
        <p className="font-medium">Add your bank account to take online payments</p>
        <p className="text-muted-foreground">Customers pay by card or transfer, and the money goes to your bank, usually the next working day.</p>
      </div>
      <div className="flex gap-2">
        <Button asChild size="sm"><Link href={`${base}/Settings?tab=payments`}>Add bank account</Link></Button>
        <Button type="button" size="sm" variant="ghost" onClick={later}>Later</Button>
      </div>
    </div>
  );
}
