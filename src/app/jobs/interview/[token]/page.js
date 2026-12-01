"use client";

// A candidate chooses their interview time from the ones offered (link in their email; backend
// lib/recruitment/interviews.js publicInterview / pickSlot). Once chosen, the calendar invite is
// emailed to them and to the panel.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import moment from "moment";
import { CalendarCheck, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Shell from "../../Shell";

const when = (d) => `${moment(d).utcOffset(60).format("dddd D MMMM YYYY, h:mm A")} (Lagos time)`;

export default function PickInterviewPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const load = useCallback(() => {
    api.get(`/api/careers/interview/${encodeURIComponent(token)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This link couldn't be opened.");
    });
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const pick = async () => {
    setBusy(true);
    const r = await api.post(`/api/careers/interview/${encodeURIComponent(token)}/pick`, { slot: choice });
    setBusy(false);
    if (!r.ok) { setError(r.data?.error || r.error || "That time couldn't be booked."); return; }
    setDone(r.data.when);
  };

  if (!data && !error) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  if (!data) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  const { business, interview: iv } = data;

  return (
    <Shell>
      <Card className="mt-10">
        <CardContent className="space-y-6 py-8">
          <div className="flex items-center gap-3">
            {business.logo && <img src={business.logo} alt="" className="h-10 w-10 rounded object-contain" />}
            <div>
              <p className="text-sm text-muted-foreground">{business.name}</p>
              <h1 className="text-xl font-semibold">{iv.round}: {iv.job}</h1>
              <p className="text-sm text-muted-foreground">{iv.mode} · about {iv.durationMin} minutes{iv.where ? ` · ${iv.where}` : ""}</p>
            </div>
          </div>

          {done || iv.status === "scheduled" ? (
            <div className="space-y-2 rounded-md bg-green-50 p-4 text-green-900">
              <p className="flex items-center gap-2 font-medium"><CalendarCheck className="h-5 w-5" />Your interview is booked</p>
              <p className="text-sm">{done || when(iv.startAt)}. We&apos;ve emailed you the details and a calendar invite.</p>
            </div>
          ) : iv.status !== "awaiting-candidate" ? (
            <p className="text-sm text-muted-foreground">This interview is no longer open. If you have questions, please reply to the email you received.</p>
          ) : iv.slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">The times offered have passed. Please reply to the email you received so we can find another time.</p>
          ) : (
            <div className="space-y-4">
              <p className="text-sm">Hello {iv.name}, please choose the time that suits you best:</p>
              <div className="space-y-2">
                {iv.slots.map((s) => (
                  <label key={s} className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${choice === s ? "border-primary bg-primary/5" : ""}`}>
                    <input type="radio" name="slot" value={s} checked={choice === s} onChange={() => setChoice(s)} />
                    {when(s)}
                  </label>
                ))}
              </div>
              {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <Button onClick={pick} disabled={!choice || busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Book this time</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </Shell>
  );
}
