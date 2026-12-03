import { Suspense } from "react";
import EventsApp from "./EventsApp";

export const metadata = { title: "Events | B.A.D.E" };

// Events & Ticketing, an app-store app (backend lib/events, docs/events.md): events and their
// ticket types, the attendee list, complimentary tickets, the door check-in and the public events
// page settings. ?event=<id> opens an event; &tab=checkin opens its scanner.
export default function EventsPage() {
  return (
    <main className="flex-1">
      <Suspense fallback={null}>
        <EventsApp />
      </Suspense>
    </main>
  );
}
