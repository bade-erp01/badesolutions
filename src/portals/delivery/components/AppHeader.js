"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import { InstallButton } from "@/portals/delivery/components/Pwa";
import { useSession } from "@/portals/delivery/lib/session";
import { useLive } from "@/portals/delivery/lib/live";
import { playNewDeliveryChime, setSoundOn, soundOn, unlockAudio } from "@/portals/delivery/lib/chime";

export default function AppHeader({ back }) {
  const { me, logout } = useSession();
  const [sound, setSound] = useState(true);

  useEffect(() => {
    setSound(soundOn());
    // phones only allow sound after a touch: the first tap anywhere unlocks it
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // a new delivery for this agent, on any page of the app
  useLive("job:changed", (e) => {
    if (e.reason === "assigned") playNewDeliveryChime();
  });

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundOn(next);
    if (next) {
      unlockAudio();
      playNewDeliveryChime(); // let them hear what it sounds like
    }
  };

  return (
    <header
      className="sticky top-0 z-10 border-b border-p-line bg-p-surface/95 backdrop-blur"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-4">
        {back ? (
          <Link href={back} className="-ml-2 rounded-lg px-2 py-1 text-sm font-medium text-p-ink hover:bg-p-bg">
            ← Back
          </Link>
        ) : (
          <Image src="/icons/icon-192.png" priority alt="BADE" width={32} height={32} className="h-8 w-8 rounded-lg" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{me?.user?.name}</p>
          <p className="truncate text-xs text-p-muted">{me?.business?.name}</p>
        </div>
        <InstallButton compact />
        <button
          onClick={toggleSound}
          className="rounded-lg p-2 text-p-muted hover:bg-p-bg hover:text-p-ink"
          aria-label={sound ? "Turn off the new-delivery sound" : "Turn on the new-delivery sound"}
          aria-pressed={sound}
          title={sound ? "Sound on for new deliveries" : "Sound off"}
        >
          {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button onClick={logout} className="rounded-lg p-2 text-p-muted hover:bg-p-bg hover:text-p-ink" aria-label="Sign out">
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
