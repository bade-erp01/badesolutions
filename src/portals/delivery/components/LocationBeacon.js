"use client";

// Sends the signed-in driver's position to the business (POST /location) right away, every
// 2 minutes, and when the app comes back to the screen, so the ERP's Delivery app can show
// where its drivers are on a live map. Silent: a failed reading is just tried again later
// (the delivery steps ask for location themselves when it matters).

import { useEffect, useRef } from "react";
import api from "@/portals/delivery/lib/api";
import { useSession } from "@/portals/delivery/lib/session";
import { currentLocation } from "@/portals/delivery/lib/capture";

const EVERY_MS = 2 * 60 * 1000;
const MIN_GAP_MS = 60 * 1000; // coming back to the app sends again, but not more than once a minute

export default function LocationBeacon() {
  const { me } = useSession() || {};
  const signedIn = Boolean(me && !me.mustChangePassword);
  const last = useRef(0);

  useEffect(() => {
    if (!signedIn || typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    let stopped = false;
    const send = async () => {
      if (stopped || Date.now() - last.current < MIN_GAP_MS) return;
      last.current = Date.now();
      try {
        const { lat, lng, accuracy } = await currentLocation({ timeout: 20000 });
        if (!stopped) await api.post("/location", { latitude: lat, longitude: lng, accuracy });
      } catch {
        last.current = 0; // no reading this time: try again on the next tick
      }
    };
    send();
    const timer = setInterval(send, EVERY_MS);
    const onVisible = () => document.visibilityState === "visible" && send();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn]);

  return null;
}
