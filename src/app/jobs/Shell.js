// The frame of the public careers pages.

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <main className="mx-auto max-w-3xl px-4 pb-16">{children}</main>
      <footer className="pb-8 text-center text-xs text-muted-foreground">
        Hiring with <a href="https://badesolutions.com.ng" className="font-semibold text-foreground hover:underline">BADE</a>
      </footer>
    </div>
  );
}
