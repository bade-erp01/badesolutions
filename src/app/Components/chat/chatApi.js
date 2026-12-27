"use client";

// Staff chat: the calls, and what the pieces share (backend: controllers/chat.js, docs/staff-chat.md
// in the backend). The same screens serve the ERP and the Sales Portal.

import { useCallback, useEffect, useRef } from "react";
import useSWR, { mutate as mutateKey } from "swr";
import { usePathname } from "next/navigation";
import api from "@/lib/api";
import { useOptionalWebSocket } from "@/app/Components/WebSocketProvider";
import { useErpBase } from "@/lib/useErpBase";

export const LIST = "/api/chat";
export const UNREAD = "/api/chat/unread";
export const MAX_TEXT = 4000;
const OPEN = "bade:chat-open";

/** The answer, or an error with the backend's words. */
export async function call(method, path, body) {
  const r = await api[method](path, body);
  if (r.ok) return r.data;
  const e = new Error(r.data?.error || r.error || "That didn't work. Please try again.");
  e.status = r.status;
  throw e;
}
export const get = (path) => call("get", path);

/** The chat on screen, so a message in it makes no pop-up. */
let onScreen = null;
export const setOnScreen = (id) => { onScreen = id; };
export const isOnScreen = (id) => onScreen === id && document.visibilityState === "visible";

export const refreshUnread = () => mutateKey(UNREAD);

const none = () => () => {}, unsent = () => false;
export function useLive() {
  const ws = useOptionalWebSocket();
  return { subscribe: ws?.subscribe ?? none, send: ws?.sendMessage ?? unsent, connected: ws?.status === "connected" };
}

/** Where the chat lives here: its page, and the start of a shared record's address. */
export function useChatPlace() {
  const portal = (usePathname() || "").startsWith("/SalesPortal"), base = useErpBase();
  return { portal, root: portal ? "/SalesPortal" : base, page: `${portal ? "/SalesPortal" : base}/Chat` };
}

/** Opens a chat: in the side panel where there is one, else on its page. */
export function openChat(roomId, router, page) {
  const e = new CustomEvent(OPEN, { detail: roomId, cancelable: true });
  if (window.dispatchEvent(e)) router.push(roomId ? `${page}?chat=${roomId}` : page);
}
/** Opens this person's chat with BADE Support (made the first time). */
export async function openSupport(router, page) {
  openChat((await call("post", `${LIST}/support`, {})).id, router, page);
}
export function useOpenRequests(handler) {
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    const on = (e) => { if (ref.current(e.detail)) e.preventDefault(); };
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);
}

/**
 * One more unread, counted here and not asked for: in a busy group every message would make every screen
 * call the server. Called once per message (ChatAlerts), as a page can hold two chat icons.
 */
export const countUnread = (d) => { if (!d.mine && !d.chat?.muted && !isOnScreen(d.roomId)) mutateKey(UNREAD, (u) => u && { ...u, unread: u.unread + 1 }, { revalidate: false }); };

/** The unread number, kept up to date live. */
export function useUnread() {
  const { subscribe } = useLive();
  const { data } = useSWR(UNREAD, get, { refreshInterval: 120_000, shouldRetryOnError: false });
  const timer = useRef(null);
  const soon = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(refreshUnread, 500); }, []);
  useEffect(() => {
    const off = [
      subscribe("chat:read", (d) => { if (d.mine && !isOnScreen(d.roomId)) soon(); }), // read on another device
      ...["chat:room", "chat:removed", "authenticated"].map((e) => subscribe(e, soon)),
    ];
    return () => { off.forEach((f) => f?.()); clearTimeout(timer.current); };
  }, [subscribe, soon]);
  return data?.unread || 0;
}

const DAY = 86400000;
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const clock = (at) => new Date(at).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
export function dayName(at) {
  const d = new Date(at), ago = Math.round((dayStart(new Date()) - dayStart(d)) / DAY);
  if (ago <= 0) return "Today";
  if (ago === 1) return "Yesterday";
  if (ago < 7) return d.toLocaleDateString("en-NG", { weekday: "long" });
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
}
export const listTime = (at) => (dayName(at) === "Today" ? clock(at) : dayName(at));
export const sizeOf = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
