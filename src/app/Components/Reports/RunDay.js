"use client";

// One setting for both statements (backend lib/accounting/accountingMonth.js), shown on the Income
// Statement and the Balance Sheet pages.

import { useEffect, useState } from "react";
import moment from "moment";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorMessage, SuccessToast } from "../../../../Functions/Mics";

/** The day of the month the income statement and balance sheet run (admins and CFOs). */
export default function RunDay() {
  const [info, setInfo] = useState(null);
  const [day, setDay] = useState("");
  const [busy, setBusy] = useState(false);

  const show = (data) => {
    setInfo(data);
    setDay(String(data.day));
  };
  useEffect(() => {
    api.get("/api/accounting/run-day").then((r) => {
      if (r.ok) show(r.data);
    });
  }, []);

  const save = async () => {
    try {
      setBusy(true);
      const r = await api.put("/api/accounting/run-day", { day: Number(day) });
      if (!r.ok) throw new Error(r.error || "Could not save the day");
      show(r.data);
      SuccessToast("Saved");
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!info?.canChange) return null;
  return (
    <div className="mb-3 flex flex-wrap items-end gap-3 rounded-md border p-3">
      <div className="space-y-1">
        <Label htmlFor="run-day">Run income statement and balance sheet on day</Label>
        <div className="flex items-center gap-2">
          <Input id="run-day" type="number" min={1} max={info.maxDay} value={day} onChange={(e) => setDay(e.target.value)} className="w-24" />
          <span className="text-sm text-muted-foreground">of every month</span>
        </div>
      </div>
      <Button size="sm" onClick={save} disabled={busy || day === "" || Number(day) === info.day}>
        {busy && <Loader2 className="animate-spin" />}Save
      </Button>
      <p className="text-xs text-muted-foreground">
        Next run: {moment(info.nextRun).format("D MMMM YYYY")}, for {info.forMonth}.
      </p>
    </div>
  );
}
