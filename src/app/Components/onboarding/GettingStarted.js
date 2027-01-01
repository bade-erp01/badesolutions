"use client";

// "Getting started": the person's checklist of first jobs (backend GET /api/onboarding, lib/onboarding.js:
// by role and apps, ticked from real activity, progress on the account) and the task tours (./tours.js).
// - The header button shows "Getting started 3/8" and opens the list; "Show me" goes to the job's page
//   with ?tour=<id>, where the tour starts by itself.
// - The first time someone opens BADE (on any device), the short screen tour runs once.
// - Admins can see who in the team has finished.

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Circle, Compass, Loader2, PlayCircle, Users } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import InstallRow from "@/app/Components/pwa/InstallRow";
import { runTour } from "./runTour";
import { reloadOnboarding, useOnboarding } from "./useOnboarding";

// `buttonOnly`: a second copy (the phone header) that only opens the list; the tours are started by the
// one copy in the desktop header, which stays mounted on phones too
export default function GettingStarted({ base, isAdmin = false, isHome = false, buttonOnly = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data } = useOnboarding(); // { items, done, total, dismissed, shellSeen, starter }
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState(null);
  const running = useRef(false);
  const shellStarted = useRef(false); // the screen tour starts by itself at most once per visit

  const load = reloadOnboarding;

  useEffect(() => { if (!buttonOnly) reloadOnboarding(); }, [pathname, buttonOnly]);

  const start = useCallback(async (id) => {
    if (running.current) return;
    running.current = true;
    try {
      await runTour(id, { onSeen: () => load() });
    } finally {
      running.current = false;
    }
  }, []);

  // a "Show me" link: ?tour=<id> on the job's page
  const tourParam = params?.get("tour");
  useEffect(() => {
    if (!tourParam || buttonOnly) return;
    const id = tourParam;
    const url = new URL(window.location.href);
    url.searchParams.delete("tour");
    window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
    start(id);
  }, [tourParam, start, buttonOnly]);

  // the first time on BADE (any device): the screen tour, once (after the short starter view, when
  // the whole screen is there to show)
  useEffect(() => {
    if (buttonOnly || !isHome || !data || data.starter?.active || data.shellSeen || tourParam || shellStarted.current) return undefined;
    const timer = setInterval(() => {
      if (document.querySelector(".driver-popover")) return; // one pop-up at a time (the chat announcement)
      clearInterval(timer);
      shellStarted.current = true;
      start("shell");
    }, 1500);
    return () => clearInterval(timer);
  }, [isHome, data, tourParam, start, buttonOnly]);

  const showMe = (item) => {
    setOpen(false);
    const sep = item.href.includes("?") ? "&" : "?";
    router.push(`${base}${item.href}${sep}tour=${encodeURIComponent(item.id)}`);
  };

  const setDismissed = async (dismissed) => {
    await api.post("/api/onboarding/dismiss", { dismissed });
    load();
  };

  const openTeam = async () => {
    setTeam({ loading: true });
    const r = await api.get("/api/onboarding/team");
    setTeam(r.ok ? { people: r.data.people || [] } : { error: r.data?.error || "Couldn't load the team." });
  };

  if (!data || data.starter?.active) return null; // the starter home page has the list itself
  const allDone = data.total > 0 && data.done === data.total;
  const pct = data.total ? Math.round((data.done / data.total) * 100) : 0;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="h-8 gap-1.5 text-xs" data-tour="getting-started" aria-label="Getting started: your first jobs and guided tours">
        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{allDone || data.dismissed ? "Take a tour" : `Getting started ${data.done}/${data.total}`}</span>
        <span className="sm:hidden" aria-hidden="true">{allDone || data.dismissed ? "" : `${data.done}/${data.total}`}</span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Getting started</SheetTitle>
            <SheetDescription>
              {data.total ? `${data.done} of ${data.total} done. Each job ticks itself off when you do it for real.` : "Nothing to set up for your role."}
            </SheetDescription>
          </SheetHeader>

          {data.total > 0 && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}

          <ul className="mt-4 space-y-2">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-start gap-3 rounded-lg border p-3">
                {item.done
                  ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-label="Done" />
                  : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-label="Not done yet" />}
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${item.done ? "text-muted-foreground line-through" : ""}`}>{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.why}</p>
                </div>
                <Button size="sm" variant={item.done ? "ghost" : "secondary"} className="h-7 shrink-0 gap-1 text-xs" onClick={() => showMe(item)}>
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" /> Show me
                </Button>
              </li>
            ))}
          </ul>
          <InstallRow className="mt-2" />

          <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
            <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => { setOpen(false); start("shell"); }}>
              <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Tour of the screen
            </Button>
            {isAdmin && (
              <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={openTeam}>
                <Users className="h-3.5 w-3.5" aria-hidden="true" /> Team progress
              </Button>
            )}
            {!allDone && (
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setDismissed(!data.dismissed)}>
                {data.dismissed ? "Show my progress on the button" : "Hide my progress"}
              </Button>
            )}
          </div>

          {team && (
            <div className="mt-4 rounded-lg border p-3">
              <p className="mb-2 text-sm font-medium">Team progress</p>
              {team.loading ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…</p>
              ) : team.error ? (
                <p className="text-xs text-destructive">{team.error}</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {team.people.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span className="truncate">{p.name || "—"}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {p.finishedAt ? `Finished ${new Date(p.finishedAt).toLocaleDateString("en-NG")}` : p.toursSeen ? `${p.toursSeen} tour${p.toursSeen === 1 ? "" : "s"} watched` : "Not started"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
