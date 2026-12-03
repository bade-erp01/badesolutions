"use client";

// The buyer's order, back from Paystack (backend lib/events/sales.js orderStatus,
// GET /api/events/order/:token, signed link). Waits for the payment to be confirmed (checking every
// few seconds for up to 2 minutes), then shows the tickets. Also explains an expired hold or a
// payment that has to be refunded.

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Shell, { naira } from "../../Shell";

const POLL_MS = 4000;
const POLL_FOR_MS = 2 * 60 * 1000;

export default function OrderPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [gaveUp, setGaveUp] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    let timer;
    let stop = false;
    const load = async () => {
      const r = await api.get(`/api/events/order/${encodeURIComponent(token)}`);
      if (stop) return;
      if (!r.ok) { setError(r.data?.error || r.error || "This order couldn't be loaded."); return; }
      setData(r.data);
      if (r.data.status === "open") {
        if (Date.now() - started.current < POLL_FOR_MS) timer = setTimeout(load, POLL_MS);
        else setGaveUp(true);
      }
    };
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, [token]);

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;

  return (
    <Shell>
      <div className="py-6 sm:py-10">
        <Card className="mx-auto w-full max-w-md">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div>
              <p className="text-sm text-muted-foreground">{data.business.name}</p>
              <p className="break-words text-lg font-semibold">{data.event}</p>
              <p className="text-sm text-muted-foreground">{data.qty} × {data.tierName} · {naira(data.total)}</p>
            </div>

            {data.status === "paid" && (
              <>
                <p className="flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" />Payment received</p>
                <p className="text-sm text-muted-foreground">Your ticket{data.tickets.length === 1 ? " is" : "s are"} on the way to {data.email}. Open {data.tickets.length === 1 ? "it" : "them"} now:</p>
                <ul className="space-y-2">
                  {data.tickets.map((t) => (
                    <li key={t.code}><a href={t.url} className="block rounded-md border px-3 py-2.5 text-primary underline-offset-2 hover:underline">{t.name} · <span className="font-mono">{t.code}</span></a></li>
                  ))}
                </ul>
              </>
            )}

            {data.status === "open" && !gaveUp && (
              <p className="flex items-center gap-2 text-sm"><Loader2 className="h-5 w-5 shrink-0 animate-spin" />Confirming your payment with Paystack…</p>
            )}
            {data.status === "open" && gaveUp && (
              <div className="space-y-3 text-sm">
                <p className="flex items-start gap-2"><Clock className="mt-0.5 h-5 w-5 shrink-0" />We haven&apos;t received the payment yet. If you paid, your tickets will be emailed to {data.email} as soon as Paystack confirms it — you don&apos;t need to pay again.</p>
                {data.payUrl && <Button asChild variant="outline" className="h-11 w-full"><a href={data.payUrl}>I haven&apos;t paid yet — go to payment</a></Button>}
              </div>
            )}
            {(data.status === "expired" || data.status === "failed") && (
              <p className="flex items-start gap-2 text-sm"><Clock className="mt-0.5 h-5 w-5 shrink-0" />This order wasn&apos;t paid in time, so the places were released. If you paid, don&apos;t worry: you&apos;ll get your tickets, or the organiser will refund you.</p>
            )}
            {data.status === "refund-due" && (
              <p className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />Your payment arrived, but we couldn&apos;t issue the tickets (for example, the last places went to someone else). The organiser has been told and will refund you.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
