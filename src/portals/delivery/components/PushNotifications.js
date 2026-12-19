"use client";

// Push notifications for delivery people (OneSignal), so a new delivery reaches the phone
// even when the app is closed. The backend sends them when a delivery is assigned
// (lib/portals/delivery.js → services/oneSignal.js sendDeliveryAppPush).
//
// The portal is part of the ERP's site (/delivery, since 2026-12-15) and OneSignal ties one web app
// to one site, so it uses the ERP's OneSignal app and worker (components/OneSignalProvider.js:
// NEXT_PUBLIC_ONESIGNAL_APP_ID / _HOSTS, /push/onesignal/). The driver is logged in to OneSignal as
// "delivery:<their id>" (the backend pushes to that, services/oneSignal.js); signing out logs them out.

import { useEffect } from "react";
import { useSession } from "@/portals/delivery/lib/session";

const APP_ID = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID || "7a980c29-14af-4971-beef-de19e16e8d90";
const HOSTS = (process.env.NEXT_PUBLIC_ONESIGNAL_HOSTS || "badesolutions.com.ng,www.badesolutions.com.ng")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);
const SDK = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";

let ready = null; // one init per page load
function oneSignal() {
  if (typeof window === "undefined" || !APP_ID || !HOSTS.includes(window.location.hostname.toLowerCase())) return Promise.resolve(null);
  if (!ready) {
    ready = new Promise((resolve) => {
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async (OneSignal) => {
        try {
          await OneSignal.init({
            appId: APP_ID,
            serviceWorkerPath: "push/onesignal/OneSignalSDKWorker.js",
            serviceWorkerParam: { scope: "/push/onesignal/" },
            persistNotification: true,
            notifyButton: { enable: true },
          });
          resolve(OneSignal);
        } catch (err) {
          console.error("[push] OneSignal init failed:", err);
          ready = null;
          resolve(null);
        }
      });
      if (!document.querySelector(`script[src="${SDK}"]`)) {
        const s = document.createElement("script");
        s.src = SDK;
        s.defer = true;
        document.head.appendChild(s);
      }
    });
  }
  return ready;
}

export default function PushNotifications() {
  const { me, loading } = useSession();
  const userId = me?.user?.id || "";

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    oneSignal().then(async (OneSignal) => {
      if (!OneSignal || cancelled) return;
      try {
        if (userId) {
          await OneSignal.login(`delivery:${userId}`);
          // ask once, after login (the bell button stays for later)
          if (OneSignal.Notifications.permission !== true) await OneSignal.Slidedown.promptPush().catch(() => {});
        } else {
          await OneSignal.logout();
        }
      } catch (err) {
        console.error("[push] OneSignal user sync failed:", err);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId, loading]);

  return null;
}
