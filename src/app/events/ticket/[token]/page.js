"use client";

// A ticket's own page, from the link in the ticket email (signed; backend publicTicket,
// GET /api/events/ticket/:token): the event, the holder and the QR code to show at the door.

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CalendarDays, Loader2, MapPin } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import Shell, { lagosWhen } from "../../Shell";

export default function TicketPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/api/events/ticket/${encodeURIComponent(token)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This ticket couldn't be loaded.");
    });
  }, [token]);

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  const { business, event, ticket, qr } = data;
  const cancelled = ticket.status !== "valid" || event?.status === "cancelled";

  return (
    <Shell>
      <div className="py-4 sm:py-8">
        <Card className="mx-auto w-full max-w-sm overflow-hidden">
          <div className="bg-primary px-5 py-4 text-primary-foreground">
            <p className="text-sm opacity-80">{business.name}</p>
            <p className="break-words text-lg font-semibold">{event?.title || "Event"}</p>
          </div>
          <CardContent className="space-y-4 p-4 text-center sm:p-5">
            {cancelled
              ? <div className="rounded-lg border-2 border-red-600 bg-red-50 p-6 text-red-900 dark:bg-red-950/40 dark:text-red-100"><p className="text-xl font-bold">{ticket.cancelReason === "Reservation expired" ? "Reservation expired" : "Ticket cancelled"}</p><p className="text-sm">{ticket.cancelReason === "Reservation expired" ? "It wasn't paid in time, so the place was released." : "This ticket is no longer valid."}</p></div>
              : <img src={qr} alt={`QR code for ticket ${ticket.code}`} className="mx-auto aspect-square w-full max-w-64 [image-rendering:pixelated]" />}
            <p className="font-mono text-xl tracking-widest sm:text-2xl">{ticket.code}</p>
            {!cancelled && ticket.payDue > 0 && <p className="rounded-md border border-amber-400 bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">Reserved, not paid: pay at the venue before you go in.</p>}
            <div>
              <p className="break-words text-lg font-semibold">{ticket.name}</p>
              <p className="text-sm text-muted-foreground">{ticket.tierName}</p>
              {ticket.checkedIn && !cancelled && <Badge className="mt-2">Checked in</Badge>}
            </div>
            {event && (
              <div className="space-y-1 border-t pt-4 text-left text-sm text-muted-foreground">
                <p className="flex items-start gap-2"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />{lagosWhen(event.startAt)}</p>
                {(event.venue || event.address) && <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{[event.venue, event.address].filter(Boolean).join(", ")}</span></p>}
                {/^https?:\/\//i.test(event.onlineUrl || "") && !cancelled && <p className="break-all">Online: <a className="text-primary underline" href={event.onlineUrl} target="_blank" rel="noopener noreferrer">{event.onlineUrl}</a></p>}
              </div>
            )}
            {!cancelled && (
              <>
                <a href={qr} download={`ticket-${ticket.code}.png`} className="inline-flex h-11 w-full items-center justify-center rounded-md border text-sm font-medium hover:bg-muted">Save ticket image</a>
                <p className="text-xs text-muted-foreground">Show this QR code at the entrance (turn your screen brightness up). It lets one person in, once. Saving the image means you don&apos;t need data at the door.</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
