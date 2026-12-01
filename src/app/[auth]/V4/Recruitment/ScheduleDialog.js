"use client";

// Arrange an interview for a candidate (HR or the job's hiring manager): round, how, where, how
// long, the panel, and one time or 2–5 times for the candidate to choose from.
// Times are entered in Lagos time. POST /api/recruitment/applications/:id/interviews

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { selectCls } from "./shared";

// a datetime-local value ("2026-12-09T10:00") is Lagos time (UTC+1, no daylight saving)
const lagosIso = (v) => (v ? new Date(`${v}:00+01:00`).toISOString() : "");

export default function ScheduleDialog({ applicationId, candidate, onClose }) {
  const [f, setF] = useState({ round: "First interview", mode: "in-person", where: "", durationMin: 45, smsReminder: true });
  const [how, setHow] = useState("fixed");
  const [startAt, setStartAt] = useState("");
  const [slots, setSlots] = useState(["", ""]);
  const [people, setPeople] = useState([]);
  const [panel, setPanel] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/api/recruitment/people").then((r) => r.ok && setPeople(r.data.people || []));
  }, []);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));

  const save = async () => {
    if (!panel.length) return ErrorMessage("Choose at least one interviewer");
    const body = { ...f, durationMin: Number(f.durationMin), panelIds: panel };
    if (how === "fixed") {
      if (!startAt) return ErrorMessage("Set the date and time");
      body.startAt = lagosIso(startAt);
    } else {
      const list = slots.filter(Boolean);
      if (list.length < 2) return ErrorMessage("Offer at least 2 times");
      body.slots = list.map(lagosIso);
    }
    setBusy(true);
    const r = await api.post(`/api/recruitment/applications/${applicationId}/interviews`, body);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The interview couldn't be arranged");
    SuccessToast(how === "fixed" ? "Interview set: the candidate and the panel have their invites" : "Times sent: the candidate will choose one");
    onClose(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Arrange an interview</DialogTitle>
          <DialogDescription>With {candidate}. Times are in Lagos time.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Round"><Input value={f.round} onChange={set("round")} maxLength={60} /></F>
          <F label="Length (minutes)"><Input type="number" min={10} max={480} value={f.durationMin} onChange={set("durationMin")} /></F>
          <F label="How">
            <select className={selectCls} value={f.mode} onChange={set("mode")}>
              <option value="in-person">In person</option><option value="phone">Phone call</option><option value="video">Video call</option>
            </select>
          </F>
          <F label={f.mode === "in-person" ? "Address *" : f.mode === "video" ? "Video link *" : "Phone details (optional)"}>
            <Input value={f.where} onChange={set("where")} maxLength={300} placeholder={f.mode === "video" ? "https://meet.google.com/…" : f.mode === "in-person" ? "Office address" : "We'll call you on …"} />
          </F>
        </div>

        <div className="space-y-2">
          <Label>Interviewers *</Label>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={panel.includes(p.id)} onChange={(e) => setPanel((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
                {p.name}<span className="text-xs text-muted-foreground">{p.jobTitle || p.department}</span>
              </label>
            ))}
            {!people.length && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={how === "fixed" ? "default" : "outline"} onClick={() => setHow("fixed")}>Set the time</Button>
            <Button type="button" size="sm" variant={how === "slots" ? "default" : "outline"} onClick={() => setHow("slots")}>Let the candidate choose</Button>
          </div>
          {how === "fixed" ? (
            <F label="Date and time"><Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} /></F>
          ) : (
            <div className="space-y-2">
              <Label>Times to offer (2 to 5)</Label>
              {slots.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <Input type="datetime-local" value={s} onChange={(e) => setSlots((l) => l.map((x, n) => (n === i ? e.target.value : x)))} />
                  {slots.length > 2 && <Button type="button" size="icon" variant="ghost" onClick={() => setSlots((l) => l.filter((_, n) => n !== i))} aria-label="Remove time"><Trash2 className="h-4 w-4" /></Button>}
                </div>
              ))}
              {slots.length < 5 && <Button type="button" size="sm" variant="ghost" onClick={() => setSlots((l) => [...l, ""])}><Plus className="h-4 w-4" />Another time</Button>}
              <p className="text-xs text-muted-foreground">The candidate gets an email with a link to choose one. You&apos;ll all get the invite once they do.</p>
            </div>
          )}
        </div>

        <label className="flex items-center gap-3 text-sm">
          <Switch checked={f.smsReminder} onCheckedChange={(v) => setF((p) => ({ ...p, smsReminder: v }))} />
          Text the candidate a reminder the day before and 2 hours before (uses your SMS)
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{how === "fixed" ? "Send invites" : "Send times"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, children }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
