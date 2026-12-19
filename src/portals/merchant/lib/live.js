"use client";

// Live updates from the BADE backend (Socket.IO, backend lib/portals/live.js).
// One connection per tab, opened by the first page that listens. It logs in with this
// portal's session cookie (auth.portal tells the server which one) and only receives this
// account's own events. Events carry ids; pages reload what changed.
//
//   useLive("purchase-request:changed", (e) => …)   // { id, ref, state, status, reason }
//   useLive("invoice:delivery", (e) => …)           // { id, status }      (merchant)
//   useLive("job:changed", (e) => …)                // { id, reason }      (delivery)

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { API_URL, PORTAL } from "@/portals/merchant/lib/api";

let socket = null;

function connection() {
  if (socket || typeof window === "undefined") return socket;
  socket = io(API_URL || undefined, {
    withCredentials: true, // the session cookie
    // polling first, then upgrade: also works through proxies that don't pass websockets
    transports: ["polling", "websocket"],
    auth: { portal: PORTAL },
    reconnectionDelay: 2000,
    reconnectionDelayMax: 30000,
  });
  // the server refused the login (session ended, account suspended…): Socket.IO doesn't
  // retry that by itself, so try again a little later; the page's own requests send the
  // user to /login if the session is really gone
  socket.on("connect_error", () => {
    setTimeout(() => socket && !socket.connected && socket.connect(), 30000);
  });
  return socket;
}

/** Calls `handler` for each `event` while the component is mounted. */
export function useLive(event, handler) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const s = connection();
    if (!s) return undefined;
    const fn = (data) => latest.current(data || {});
    s.on(event, fn);
    return () => s.off(event, fn);
  }, [event]);
}

/** Calls `handler` each time the connection comes back after a drop (to catch up). */
export function useReconnect(handler) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const s = connection();
    if (!s) return undefined;
    let dropped = false;
    const down = () => (dropped = true);
    const up = () => {
      if (dropped) latest.current();
      dropped = false;
    };
    s.on("disconnect", down);
    s.on("connect", up);
    return () => {
      s.off("disconnect", down);
      s.off("connect", up);
    };
  }, []);
}
