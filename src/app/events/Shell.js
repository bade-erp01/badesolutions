// The frame of the public events pages (backend controllers/events.js).

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <main className="mx-auto w-full max-w-7xl px-3 pb-16 sm:px-6 lg:px-8">{children}</main>
      <footer className="pb-8 text-center text-xs text-muted-foreground">
        Tickets by <a href="https://badesolutions.com.ng" className="font-semibold text-foreground hover:underline">BADE</a>
      </footer>
    </div>
  );
}

export const lagosWhen = (d) =>
  d ? new Date(d).toLocaleString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
export const naira = (n) => (Number(n) > 0 ? `₦${Number(n).toLocaleString("en-NG")}` : "Free");
