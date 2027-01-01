"use client";

// "Install BADE" on the dashboard, when the browser can install it. It waits its turn: after the
// notifications question, the tours and the chat announcement, and it steps aside whenever one of them
// opens. "Not now" hides it for 3 days, then 14, then 30. Not on iPhone: there the notifications
// question already shows how to add BADE to the Home Screen (PushNotificationGate.js).

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOneSignal } from "@/app/Components/OneSignalProvider";
import { installPlace, promptInstall, useInstall } from "@/lib/pwa/install";

const KEY = "bade:erp-install-snooze"; // { until, times }
const DAYS = [3, 14, 30];
const QUIET = 8; // seconds with nothing else asking (the chat announcement waits 6, so it goes first)
const PUSH_WAIT = 30; // seconds to give the notification service before going on without it
const IN_THE_WAY = '.driver-popover, [role="dialog"][data-state="open"], [role="alertdialog"]';

const readSnooze = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};
const snooze = () => {
  const times = Number(readSnooze().times) || 0;
  const until = Date.now() + DAYS[Math.min(times, DAYS.length - 1)] * 86400000;
  try { localStorage.setItem(KEY, JSON.stringify({ until, times: times + 1 })); } catch { /* storage unavailable */ }
};

export default function InstallCard() {
  const { canInstall, installed } = useInstall();
  const { status } = useOneSignal();
  const [turn, setTurn] = useState(false); // its turn has come
  const [blocked, setBlocked] = useState(false); // something else is open now
  const [hidden, setHidden] = useState(false);
  const due = canInstall && !installed && !hidden;

  useEffect(() => {
    if (!due || installPlace() === "iphone" || Number(readSnooze().until) > Date.now()) return undefined;
    let quiet = 0, waited = 0;
    const timer = setInterval(() => {
      const open = document.visibilityState !== "visible" || Boolean(document.querySelector(IN_THE_WAY));
      setBlocked(open);
      waited += 1;
      const asking = status === "pending" && waited < PUSH_WAIT;
      // a message in the corner (the cookies one, at the first login) would sit on top of the card
      quiet = open || asking || document.querySelector("[data-sonner-toast]") ? 0 : quiet + 1;
      if (quiet >= QUIET) setTurn(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [due, status]);

  if (!due || !turn || blocked) return null;
  const notNow = () => { snooze(); setHidden(true); };
  const install = async () => {
    if (!(await promptInstall())) snooze();
    setHidden(true);
  };

  return (
    <section
      aria-labelledby="install-bade-title"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-40 rounded-2xl border bg-card p-4 text-card-foreground shadow-xl md:inset-x-auto md:bottom-24 md:right-6 md:w-96"
    >
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/maskable-512.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h2 id="install-bade-title" className="text-base font-semibold">Install BADE</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Open your dashboard in one tap, without typing the address.</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" className="min-h-11 md:min-h-9" onClick={notNow}>Not now</Button>
        <Button className="min-h-11 md:min-h-9" onClick={install}><Download className="h-4 w-4" aria-hidden="true" /> Install</Button>
      </div>
    </section>
  );
}
