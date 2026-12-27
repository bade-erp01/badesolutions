"use client";

// One open chat: its messages (a page at a time), what arrives live, sending, reading.

import { useCallback, useEffect, useRef, useState } from "react";
import { mutate as mutateKey } from "swr";
import { toastError } from "@/lib/feedback";
import { LIST, call, get, refreshUnread, setOnScreen, useLive } from "./chatApi";

const merge = (list, more) => {
  const by = new Map(list.map((m) => [m.id, m]));
  for (const m of more) by.set(m.id, m);
  return [...by.values()].sort((a, b) => a.seq - b.seq);
};
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function useRoom(roomId, startAt, onGone) {
  const { subscribe, send: emit, connected } = useLive();
  const [chat, setChat] = useState(null), [messages, setMessages] = useState([]), [sending, setSending] = useState([]);
  const [edges, setEdges] = useState({ older: false, newer: false }), [error, setError] = useState(null), [typing, setTyping] = useState({});
  const at = `${LIST}/rooms/${roomId}`;
  const live = useRef({}); // the latest values, for listeners
  live.current = { messages, edges, onGone, chat };
  const reads = useRef(0), busyPage = useRef(false);

  const load = useCallback(async (around) => {
    try {
      const d = await get(`${at}${around ? `?around=${around}` : ""}`);
      setChat(d.chat);
      setMessages(d.messages);
      setEdges({ older: d.hasOlder, newer: d.hasNewer });
      setError(null);
    } catch (e) {
      if (e.status === 404 && live.current.chat) live.current.onGone?.();
      else setError(e);
    }
  }, [at]);
  useEffect(() => { load(startAt); }, [load, startAt]);

  // after the line comes back: what was missed (the newest page again if the chat was read far back)
  const catchUp = useCallback(async () => {
    const { messages: have, edges: e } = live.current;
    if (!have.length || e.newer) return load();
    try {
      const d = await get(`${at}?after=${have[have.length - 1].seq}`);
      setChat(d.chat);
      setMessages((l) => merge(l, d.messages));
      setEdges((x) => ({ ...x, newer: d.hasNewer }));
    } catch { /* the next event or reload brings them */ }
    return undefined;
  }, [at, load]);

  // no live line: look for new messages now and then
  useEffect(() => {
    if (connected) return undefined;
    const t = setInterval(() => document.visibilityState === "visible" && catchUp(), 20_000);
    return () => clearInterval(t);
  }, [connected, catchUp]);

  const page = useCallback(async (dir) => {
    const { messages: have } = live.current;
    if (busyPage.current || !have.length) return;
    busyPage.current = true;
    try {
      const d = await get(`${at}/messages?${dir === "older" ? `before=${have[0].seq}` : `after=${have[have.length - 1].seq}`}`);
      setMessages((l) => merge(l, d.messages));
      setEdges((e) => (dir === "older" ? { ...e, older: d.hasOlder } : { ...e, newer: d.hasNewer }));
    } catch (e) { toastError(e); } finally { busyPage.current = false; }
  }, [at]);

  useEffect(() => {
    const here = (fn) => (d) => { if (d?.roomId === roomId) fn(d); };
    const off = [
      subscribe("chat:message", here((d) => {
        setTyping((t) => { const { [d.message.byId]: _, ...rest } = t; return rest; });
        if (live.current.chat?.support) catchUp(); // the support desk: who has it now, and whether it is open
        if (live.current.edges.newer) return; // reading far back: it comes with "newest"
        setMessages((l) => merge(l, [d.message]));
        if (!d.mine) return;
        setSending((l) => l.filter((x) => x.clientId !== d.clientId));
      })),
      subscribe("chat:edit", here((d) => setMessages((l) => l.map((m) => {
        if (m.id === d.message.id) return d.message;
        // quotes of it follow
        return m.reply?.id === d.message.id ? { ...m, reply: { ...m.reply, gone: Boolean(d.message.deleted), text: d.message.deleted ? "" : d.message.text || m.reply.text } } : m;
      })))),
      subscribe("chat:read", here((d) => setChat((c) => c && { ...c, members: c.members.map((m) => (m.id === d.userId ? { ...m, readSeq: Math.max(m.readSeq, d.seq) } : m)) }))),
      subscribe("chat:room", here(() => catchUp())),
      subscribe("chat:removed", here(() => live.current.onGone?.())),
      subscribe("chat:typing", here((d) => setTyping((t) => ({ ...t, [d.userId]: { name: d.name, at: Date.now() } })))),
      subscribe("authenticated", () => catchUp()),
    ];
    const tidy = setInterval(() => setTyping((t) => (Object.keys(t).length ? Object.fromEntries(Object.entries(t).filter(([, v]) => Date.now() - v.at < 4000)) : t)), 1500);
    return () => { off.forEach((f) => f?.()); clearInterval(tidy); };
  }, [subscribe, roomId, catchUp]);

  // tell the server which chat is on screen (no phone push for it)
  useEffect(() => {
    const say = () => { const seen = document.visibilityState === "visible"; setOnScreen(roomId); emit({ type: "chat:viewing", roomId: seen ? roomId : null }); };
    say();
    const off = subscribe("authenticated", say);
    document.addEventListener("visibilitychange", say);
    return () => { off?.(); document.removeEventListener("visibilitychange", say); setOnScreen(null); emit({ type: "chat:viewing", roomId: null }); };
  }, [roomId, emit, subscribe]);

  /** Everything up to the last message on screen is read. */
  const later = useRef(null);
  useEffect(() => () => clearTimeout(later.current), []);
  const sayRead = useCallback(async () => {
    const { messages: have, edges: e } = live.current, last = have[have.length - 1]?.seq || 0;
    if (!last || e.newer || last <= reads.current || document.visibilityState !== "visible") return;
    const opening = reads.current === 0;
    reads.current = last;
    try {
      await call("post", `${at}/read`, { seq: last });
      if (opening) { refreshUnread(); mutateKey(LIST); }
    } catch { reads.current = 0; }
  }, [at]);
  // at once when the chat opens; then together for messages that come one after the other
  const markRead = useCallback(() => { clearTimeout(later.current); if (reads.current) later.current = setTimeout(sayRead, 700); else sayRead(); }, [sayRead]);

  const post = async (item) => {
    setSending((l) => l.map((x) => (x.clientId === item.clientId ? { ...x, failed: null } : x)));
    try {
      const m = await call("post", `${at}/messages`, { clientId: item.clientId, text: item.text, mentions: item.mentions, files: item.files, card: item.card && { kind: item.card.kind, id: item.card.id }, replyTo: item.reply?.id });
      setSending((l) => l.filter((x) => x.clientId !== item.clientId));
      if (live.current.edges.newer) await load(); else setMessages((l) => merge(l, [m]));
      reads.current = Math.max(reads.current, m.seq);
    } catch (e) {
      setSending((l) => l.map((x) => (x.clientId === item.clientId ? { ...x, failed: e.message, final: e.status === 400 || e.status === 404 || e.status === 409 } : x)));
    }
  };
  const send = (draft) => { const item = { ...draft, clientId: newId(), at: new Date().toISOString() }; setSending((l) => [...l, item]); post(item); };
  const retry = (item) => post(item);
  const discard = (item) => setSending((l) => l.filter((x) => x.clientId !== item.clientId));

  const change = async (method, m, body) => {
    try {
      const next = await call(method, `${LIST}/messages/${m.id}`, body);
      setMessages((l) => l.map((x) => (x.id === m.id ? next : x)));
      return true;
    } catch (e) { toastError(e); return false; }
  };
  const lastTyped = useRef(0);
  const typed = () => { const now = Date.now(); if (now - lastTyped.current > 2000) { lastTyped.current = now; emit({ type: "chat:typing", roomId }); } };

  /** BADE staff: take, release, solve, reopen. */
  const handle = async (action) => { try { await call("patch", `${at}/support`, { action }); await catchUp(); mutateKey((k) => typeof k === "string" && k.startsWith(LIST) && !k.includes("/rooms/") && !k.includes("/messages/")); return true; } catch (e) { toastError(e); return false; } };

  return {
    handle, chat, messages, sending, edges, error, typing: Object.values(typing).map((t) => t.name), reload: load, newest: () => load(), older: () => page("older"), newer: () => page("newer"), markRead, send, retry, discard, typed,
    edit: (m, text, mentions) => change("patch", m, { text, mentions }), remove: (m) => change("del", m),
  };
}
