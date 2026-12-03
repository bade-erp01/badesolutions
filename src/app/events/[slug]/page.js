"use client";

// A business's events page (backend: controllers/events.js publicPage, GET /api/events/b/:slug).
// Its upcoming published events; each opens /events/<slug>/<eventId> to register.

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Loader2, MapPin } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import Shell, { lagosWhen } from "../Shell";

export default function EventsPublicPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/api/events/b/${encodeURIComponent(slug)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This events page couldn't be loaded.");
    });
  }, [slug]);

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;

  const { business, events } = data;
  return (
    <Shell>
      <header className="flex flex-col items-center gap-3 py-6 text-center sm:py-10">
        {business.logo && <img src={business.logo} alt="" className="h-16 w-16 rounded-lg object-contain" />}
        <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">Events by {business.name}</h1>
      </header>
      {events.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">No upcoming events right now. Please check back later.</CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <Link key={e._id} href={`/events/${slug}/${e._id}`} className="block h-full">
              <Card className="h-full overflow-hidden transition hover:border-primary/60 hover:shadow-sm">
                {e.image && <img src={e.image} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />}
                <CardContent className="space-y-2 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words text-lg font-semibold">{e.title}</h2>
                    {e.soldOut ? <Badge variant="secondary">Full</Badge> : !e.salesOpen ? <Badge variant="outline">Registration closed</Badge> : null}
                  </div>
                  <p className="flex items-start gap-1.5 text-sm text-muted-foreground"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />{lagosWhen(e.startAt)}</p>
                  {(e.venue || e.online) && <p className="flex items-start gap-1.5 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{e.venue || "Online"}</span></p>}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Shell>
  );
}
