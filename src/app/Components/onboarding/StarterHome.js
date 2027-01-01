"use client";

// The home page of a new business (administrators, first 14 days): what to do next, one step at a time.
// The steps tick themselves off from real activity, and the page goes back to the dashboard when they
// are done, after 14 days, or on "Show everything". Backend: lib/onboarding/starter.js.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Circle, FileSpreadsheet, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { useErpBase } from "@/lib/useErpBase";
import { Button } from "@/components/ui/button";
import InstallRow from "@/app/Components/pwa/InstallRow";
import { ErrorMessage, SuccessToast } from "../../../../Functions/Mics";
import { reloadOnboarding, setShowEverything } from "./useOnboarding";

const day = (d) => new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });

export default function StarterHome({ starter, name, business }) {
  const router = useRouter();
  const base = useErpBase();
  const [busy, setBusy] = useState(false);
  const next = starter.items.find((i) => !i.done);
  if (!next) return null;
  const to = (i) => i.noTour ? `${base}${i.href}` : `${base}${i.href}${i.href.includes("?") ? "&" : "?"}tour=${encodeURIComponent(i.id)}`;
  const pct = Math.round((starter.done / starter.total) * 100);

  const giveAccess = async () => {
    setBusy(true);
    const r = await api.post("/api/onboarding/own-access", {});
    if (r.ok) {
      await reloadOnboarding();
      SuccessToast("Done. You can now do the work yourself.");
      router.refresh(); // the pages read what you may do from the session
    } else ErrorMessage(r.data?.error || "Couldn't change your access. Please try again.");
    setBusy(false);
  };

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6" aria-labelledby="starter-title">
      <div>
        <h1 id="starter-title" className="text-2xl font-bold tracking-tight sm:text-3xl">{name ? `Welcome, ${name}` : "Welcome"}</h1>
        <p className="mt-1 text-muted-foreground">{business ? `Let's get ${business} running, one step at a time.` : "Let's get you running, one step at a time."}</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">{starter.done} of {starter.total} done</p>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Your first steps" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border-2 border-foreground bg-card p-5 sm:p-6" data-starter-next={next.id}>
        <div>
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Do this next</p>
          <h2 className="mt-1 text-xl font-semibold">{next.title}</h2>
          <p className="mt-1 text-muted-foreground">{next.why}</p>
        </div>
        {next.action === "own-access" && starter.access?.length > 0 && (
          <p className="text-sm">You&apos;ll be able to {starter.access.slice(0, -1).join(", ")}{starter.access.length > 1 ? " and " : ""}{starter.access.at(-1)}.</p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          {next.action === "own-access" ? (
            <Button size="lg" onClick={giveAccess} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Give me this access
            </Button>
          ) : (
            <Button size="lg" asChild><Link href={to(next)}>Start <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>
          )}
          {next.alt && (
            <Button size="lg" variant="outline" asChild className="h-auto min-h-10 whitespace-normal">
              <Link href={`${base}${next.alt.href}`}><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> {next.alt.label}</Link>
            </Button>
          )}
        </div>
      </div>

      <ol className="divide-y rounded-2xl border bg-card">
        {starter.items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 px-4 py-3">
            {i.done
              ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Done" />
              : <Circle className="h-5 w-5 shrink-0 text-muted-foreground" aria-label="Not done yet" />}
            {i.done || i.id === next.id
              ? <span className={i.done ? "text-muted-foreground" : "font-medium"}>{i.title}</span>
              : <Link href={to(i)} className="text-muted-foreground hover:text-foreground hover:underline">{i.title}</Link>}
          </li>
        ))}
      </ol>

      <InstallRow className="rounded-2xl bg-card px-4" />

      <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>Your full dashboard opens when these are done, or on {day(starter.endsAt)}.</p>
        <Button variant="link" className="h-auto justify-start p-0 max-sm:min-h-11" onClick={() => setShowEverything(true)}>Show everything now</Button>
      </div>
    </section>
  );
}
