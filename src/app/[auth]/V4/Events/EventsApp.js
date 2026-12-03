"use client";

// Events: the list (with tickets issued / checked in), an event (?event=<id>) and, for managers,
// the public events page settings.
//   GET /api/events   { events, canManage }      GET /api/events/settings

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ExternalLink, Loader2, MapPin, Plus } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EventEditor from "./EventEditor";
import EventDetail from "./EventDetail";
import EventsSettings from "./EventsSettings";
import { EVENT_STATUS, lagosWhen } from "./shared";

export default function EventsApp() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const eventId = search.get("event");
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState("upcoming");

  const load = useCallback(async () => {
    const [e, s] = await Promise.all([api.get("/api/events"), api.get("/api/events/settings")]);
    if (!e.ok) return setError(e.data?.error || e.error || "Couldn't load the events");
    setError("");
    setData(e.data);
    if (s.ok) setSettings(s.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (id) => router.push(`${pathname}?event=${id}`, { scroll: false });
  const back = () => { router.push(pathname, { scroll: false }); load(); };

  if (error) return <div className="p-6 text-sm text-destructive">{error}</div>;
  if (!data) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;
  if (eventId) return <div className="p-4 md:p-6"><EventDetail eventId={eventId} canManage={data.canManage} onBack={back} pageUrl={settings?.enabled ? settings.url : ""} user={{ isAdmin: data.isAdmin }} /></div>;

  const now = Date.now();
  const events = data.events.filter((e) => {
    if (filter === "upcoming") return new Date(e.endAt).getTime() >= now && e.status !== "cancelled";
    if (filter === "past") return new Date(e.endAt).getTime() < now || e.status === "cancelled";
    return true;
  }).sort((a, b) => (filter === "upcoming" ? new Date(a.startAt) - new Date(b.startAt) : new Date(b.startAt) - new Date(a.startAt)));
  const pageOn = settings && settings.enabled && settings.url;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
          <p className="text-sm text-muted-foreground">Create events, take registrations on your events page, send QR tickets and check people in at the door.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pageOn && <Button variant="outline" asChild><a href={settings.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Events page</a></Button>}
          {data.canManage && <Button onClick={() => setEditing(true)}><Plus className="h-4 w-4" />New event</Button>}
        </div>
      </div>

      {data.canManage && settings && !pageOn && (
        <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-950/20">
          <CardContent className="p-4 text-sm">Your events page is off: people can&apos;t register online until you switch it on under <b>Events page</b> below.</CardContent>
        </Card>
      )}

      <Tabs defaultValue="events">
        <TabsList>
          <TabsTrigger value="events">Events</TabsTrigger>
          {data.canManage && <TabsTrigger value="settings">Events page</TabsTrigger>}
        </TabsList>

        <TabsContent value="events" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[["upcoming", "Upcoming"], ["past", "Past & cancelled"], ["all", "All"]].map(([k, l]) => (
              <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} onClick={() => setFilter(k)}>{l}</Button>
            ))}
          </div>
          {events.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                <CalendarDays className="h-10 w-10 text-muted-foreground" />
                <p className="text-muted-foreground">{filter === "upcoming" ? "No upcoming events." : "Nothing here."}</p>
                {data.canManage && <Button onClick={() => setEditing(true)}><Plus className="h-4 w-4" />Create your first event</Button>}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {events.map((e) => {
                const st = EVENT_STATUS[e.status] || EVENT_STATUS.draft;
                return (
                  <button key={e._id} type="button" onClick={() => open(e._id)} className="text-left">
                    <Card className="h-full transition hover:border-primary/60 hover:shadow-sm">
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold leading-snug">{e.title}</p>
                          <Badge variant={st.variant} className="shrink-0">{st.label}</Badge>
                        </div>
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4" />{lagosWhen(e.startAt)}</p>
                        {(e.venue || e.onlineUrl) && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{e.venue || "Online"}</p>}
                        <div className="flex gap-4 border-t pt-3 text-sm">
                          <span><b>{e.issued}</b>{e.capacity ? ` / ${e.capacity}` : ""} tickets</span>
                          <span><b>{e.checkedIn}</b> checked in</span>
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                );
              })}
            </div>
          )}
        </TabsContent>

        {data.canManage && (
          <TabsContent value="settings">
            <EventsSettings settings={settings} onSaved={(s) => setSettings((p) => ({ ...p, ...s }))} />
          </TabsContent>
        )}
      </Tabs>

      {editing && <EventEditor onClose={(saved) => { setEditing(false); if (saved?.event) open(saved.event._id); else load(); }} />}
    </div>
  );
}
