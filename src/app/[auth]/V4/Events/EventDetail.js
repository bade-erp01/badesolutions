"use client";

// One event: details and counts, publish / close / cancel, the attendee list (search, cancel,
// resend, undo a check-in, CSV), complimentary tickets and the door check-in (tab=checkin).
//   GET /api/events/:id      GET /api/events/:id/attendees?q=&status=      POST /api/events/:id/status

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Download, ExternalLink, Gift, Loader2, MapPin, Pencil, RotateCcw, ScanLine, Send, XCircle } from "lucide-react";
import api from "@/lib/api";
import { askFor } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import EventEditor from "./EventEditor";
import IssueDialog from "./IssueDialog";
import CheckIn from "./CheckIn";
import OrdersPanel from "./OrdersPanel";
import { EVENT_STATUS, downloadFromApi, lagosWhen, naira } from "./shared";

const FILTERS = [["", "All"], ["out", "Not in yet"], ["in", "Checked in"], ["cancelled", "Cancelled"]];
const HOW = { registration: "Registered", complimentary: "Complimentary", sale: "Bought" };

export default function EventDetail({ eventId, canManage, onBack, pageUrl, user }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const tab = ["checkin", "orders"].includes(search.get("tab")) ? search.get("tab") : "attendees";
  const [ev, setEv] = useState(null);
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/api/events/${eventId}`);
    if (!r.ok) return setError(r.data?.error || r.error || "Couldn't load the event");
    setEv(r.data.event);
  }, [eventId]);
  const loadTickets = useCallback(async () => {
    const r = await api.get(`/api/events/${eventId}/attendees?q=${encodeURIComponent(q)}&status=${status}`);
    if (r.ok) setTickets(r.data.tickets);
  }, [eventId, q, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setTimeout(loadTickets, 250); return () => clearTimeout(t); }, [loadTickets]);
  const refresh = () => { load(); loadTickets(); };

  const setTab = (t) => router.replace(`${pathname}?event=${eventId}${t !== "attendees" ? `&tab=${t}` : ""}`, { scroll: false });

  const changeStatus = async (next) => {
    let reason;
    if (next === "cancelled") {
      const res = await askFor({ icon: "warning", title: "Cancel this event?", text: "Every ticket is cancelled and the people with an email address are told. This can't be undone.", fields: [{ name: "reason", type: "text", placeholder: "Reason (shown in the email)" }], confirmText: "Cancel the event", danger: true });
      if (!res) return;
      reason = res.reason;
    }
    setBusy(next);
    const r = await api.post(`/api/events/${eventId}/status`, { status: next, reason });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    SuccessToast(next === "published" ? "Published" : next === "closed" ? "Registration closed" : next === "cancelled" ? `Event cancelled${r.data.notified ? `: ${r.data.notified} told by email` : ""}` : "Back to draft");
    refresh();
  };

  const ticketAction = async (t, action) => {
    if (action === "cancel") {
      const res = await askFor({ icon: "warning", title: "Cancel this ticket?", text: `${t.holder.name}'s ticket is cancelled and the place goes back on sale.`, fields: [{ name: "reason", type: "text", placeholder: "Reason (optional)" }], confirmText: "Cancel ticket" });
      if (!res) return;
      const r = await api.post(`/api/events/tickets/${t._id}/cancel`, { reason: res.reason });
      if (!r.ok) return ErrorMessage(r.data?.error || r.error);
      SuccessToast("Ticket cancelled");
    } else if (action === "resend") {
      // as SweetAlert's email box did: nothing is sent without a well-formed address
      const res = await askFor({ title: "Email the ticket", fields: [{ name: "email", type: "email", value: t.holder.email || "", placeholder: "Email address" }], validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) ? undefined : "Invalid email address"), confirmText: "Send" });
      if (!res) return;
      const r = await api.post(`/api/events/tickets/${t._id}/resend`, { email: res.email });
      if (!r.ok) return ErrorMessage(r.data?.error || r.error);
      SuccessToast("Ticket sent");
    } else if (action === "undo") {
      const r = await api.post(`/api/events/tickets/${t._id}/undo-check-in`);
      if (!r.ok) return ErrorMessage(r.data?.error || r.error);
      SuccessToast("Check-in undone");
    }
    refresh();
  };

  const csv = async () => {
    try { await downloadFromApi(`/api/events/${eventId}/attendees.csv?status=${status}`, "attendees.csv"); } catch (e) { ErrorMessage(e.message); }
  };

  if (error) return <div className="space-y-3"><Button variant="ghost" onClick={onBack}><ArrowLeft className="h-4 w-4" />Events</Button><p className="text-sm text-destructive">{error}</p></div>;
  if (!ev) return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;
  const st = EVENT_STATUS[ev.status] || EVENT_STATUS.draft;
  const live = ["draft", "published", "closed"].includes(ev.status);

  return (
    <div className="w-full space-y-5">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4" />Events</Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight">{ev.title}</h1><Badge variant={st.variant}>{st.label}</Badge></div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4" />{lagosWhen(ev.startAt)} – {lagosWhen(ev.endAt)}</p>
          {(ev.venue || ev.address || ev.onlineUrl) && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{[ev.venue, ev.address].filter(Boolean).join(", ") || ev.onlineUrl}</p>}
        </div>
        {canManage && live && (
          <div className="flex flex-wrap gap-2">
            {ev.status === "published" && pageUrl && <Button variant="outline" asChild><a href={`${pageUrl}/${ev._id}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Public page</a></Button>}
            <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</Button>
            <Button variant="outline" onClick={() => setIssuing(true)}><Gift className="h-4 w-4" />Give tickets</Button>
            {ev.status === "draft" && <Button onClick={() => changeStatus("published")} disabled={!!busy}>{busy === "published" && <Loader2 className="h-4 w-4 animate-spin" />}Publish</Button>}
            {ev.status === "published" && <Button variant="outline" onClick={() => changeStatus("closed")} disabled={!!busy}>Close registration</Button>}
            {ev.status === "closed" && <Button variant="outline" onClick={() => changeStatus("published")} disabled={!!busy}>Reopen registration</Button>}
            <Button variant="destructive" onClick={() => changeStatus("cancelled")} disabled={!!busy}><XCircle className="h-4 w-4" />Cancel event</Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Tickets issued" value={`${ev.issued}${ev.capacity ? ` / ${ev.capacity}` : ""}`} />
        <Stat label="Checked in" value={ev.checkedIn} note={ev.issued ? `${Math.round((ev.checkedIn / ev.issued) * 100)}%` : ""} />
        <Stat label="Places left" value={ev.left === null ? "No limit" : ev.left} />
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Ticket types</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {ev.tiers.map((t) => (
            <div key={t._id} className="min-w-[10rem] rounded-md border px-3 py-2 text-sm">
              <p className="font-medium">{t.name} {t.onSale === false && <span className="text-xs text-muted-foreground">(off sale)</span>}</p>
              <p className="text-muted-foreground">{naira(t.price)} · {t.issued}{t.quantity ? ` / ${t.quantity}` : ""} issued</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="attendees">Attendees</TabsTrigger>
          <TabsTrigger value="checkin"><ScanLine className="mr-1 h-4 w-4" />Check-in</TabsTrigger>
          {ev.tiers.some((t) => t.price > 0) && <TabsTrigger value="orders">Orders &amp; refunds</TabsTrigger>}
        </TabsList>

        <TabsContent value="attendees" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone or code" className="max-w-xs" />
            {/* h-9 on a phone: easier to hit with a thumb */}
            {FILTERS.map(([k, l]) => <Button key={k || "all"} size="sm" variant={status === k ? "default" : "outline"} onClick={() => setStatus(k)} className="h-9 sm:h-8">{l}</Button>)}
            <Button size="sm" variant="outline" onClick={csv} className="ml-auto h-9 sm:h-8"><Download className="h-4 w-4" />CSV</Button>
          </div>
          {!tickets ? <Loader2 className="h-4 w-4 animate-spin" /> : tickets.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No tickets here yet.</CardContent></Card>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Contact</TableHead><TableHead>Ticket</TableHead><TableHead>Code</TableHead><TableHead>Status</TableHead>{canManage && <TableHead className="text-right">Actions</TableHead>}</TableRow></TableHeader>
                <TableBody>
                  {tickets.map((t) => (
                    <TableRow key={t._id}>
                      <TableCell className="font-medium">{t.holder.name}<p className="text-xs font-normal text-muted-foreground">{HOW[t.source] || t.source}</p></TableCell>
                      <TableCell className="text-sm">{t.holder.email || "—"}{t.holder.phone && <p className="text-xs text-muted-foreground">{t.holder.phone}</p>}</TableCell>
                      <TableCell className="text-sm">{t.tierName}<p className="text-xs text-muted-foreground">{naira(t.price)}</p></TableCell>
                      <TableCell className="font-mono text-xs">{t.code}</TableCell>
                      <TableCell>
                        {t.status === "cancelled" ? <Badge variant="destructive">Cancelled</Badge> : t.checkedInAt ? <Badge>In · {new Date(t.checkedInAt).toLocaleTimeString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" })}</Badge> : <Badge variant="outline">Not in</Badge>}
                      </TableCell>
                      {canManage && (
                        <TableCell className="whitespace-nowrap text-right">
                          {t.status === "valid" && <Button size="icon" variant="ghost" title="Email the ticket" onClick={() => ticketAction(t, "resend")}><Send className="h-4 w-4" /></Button>}
                          {t.status === "valid" && t.checkedInAt && <Button size="icon" variant="ghost" title="Undo check-in" onClick={() => ticketAction(t, "undo")}><RotateCcw className="h-4 w-4" /></Button>}
                          {t.status === "valid" && live && <Button size="icon" variant="ghost" title="Cancel ticket" onClick={() => ticketAction(t, "cancel")}><XCircle className="h-4 w-4 text-destructive" /></Button>}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="orders"><OrdersPanel eventId={eventId} isAdmin={Boolean(user && user.isAdmin)} onChange={refresh} /></TabsContent>

        <TabsContent value="checkin">
          {ev.status === "draft" ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Publish the event to start checking people in.</CardContent></Card>
            : ev.status === "cancelled" ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">This event is cancelled.</CardContent></Card>
            : <CheckIn eventId={eventId} issued={ev.issued} checkedIn={ev.checkedIn} onChange={load} event={ev} />}
        </TabsContent>
      </Tabs>

      {editing && <EventEditor event={ev} onClose={(saved) => { setEditing(false); if (saved) refresh(); }} />}
      {issuing && <IssueDialog event={ev} onClose={(done) => { setIssuing(false); if (done) refresh(); }} />}
    </div>
  );
}

function Stat({ label, value, note }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold">{value}{note && <span className="ml-2 text-sm font-normal text-muted-foreground">{note}</span>}</p>
      </CardContent>
    </Card>
  );
}
