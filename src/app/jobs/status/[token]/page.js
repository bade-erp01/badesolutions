"use client";

// A candidate's application status, from the link in their confirmation email (backend:
// controllers/recruitment.js publicStatus / publicWithdraw). They can withdraw while it's open.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Shell from "../../Shell";
import { fmtDate } from "../../shared";

export default function ApplicationStatusPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(() => {
    api.get(`/api/careers/status/${encodeURIComponent(token)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This link couldn't be opened.");
    });
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const withdraw = async () => {
    setBusy(true);
    const r = await api.post(`/api/careers/status/${encodeURIComponent(token)}/withdraw`, {});
    setBusy(false);
    setConfirming(false);
    if (!r.ok) return setError(r.data?.error || r.error || "Your application couldn't be withdrawn.");
    load();
  };

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  const { business, application: a } = data;

  return (
    <Shell>
      <Card className="mt-10">
        <CardContent className="space-y-6 py-8">
          <div className="flex items-center gap-3">
            {business.logo && (
              <img src={business.logo} alt="" className="h-10 w-10 rounded object-contain" />
            )}
            <div>
              <p className="text-sm text-muted-foreground">{business.name}</p>
              <h1 className="text-xl font-semibold">{a.job}</h1>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Hello {a.name}, your application is:</p>
            <Badge className="text-base" variant={a.status === "Not progressing" || a.status === "Withdrawn" ? "secondary" : "default"}>{a.status}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">Applied {fmtDate(a.appliedAt)} · last update {fmtDate(a.updatedAt)}</p>
          {a.status === "Not progressing" && <p className="text-sm">Thank you for applying. We won&apos;t be taking this application further, and we wish you every success.</p>}
          {a.canWithdraw && (
            confirming ? (
              <div className="space-y-3 rounded-md border p-4">
                <p className="text-sm">Withdraw your application for {a.job}? This can&apos;t be undone.</p>
                <div className="flex gap-2">
                  <Button variant="destructive" onClick={withdraw} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Yes, withdraw</Button>
                  <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>Keep it</Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setConfirming(true)}>Withdraw my application</Button>
            )
          )}
        </CardContent>
      </Card>
    </Shell>
  );
}
