"use client";

// The staff chat: the list of chats beside the open one on a wide page, one at a time in the ERP's side
// panel and on phones. The same in the ERP and the Sales Portal.

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { BellOff, MessageCircle, SquarePen, Users } from "lucide-react";
import { toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIST, call, get, isOnScreen, listTime, useLive } from "./chatApi";
import { Bar, Face, Find, Nothing, People, Problem, Wait, useOutside, useSettled } from "./pieces";
import Room from "./Room";

/** The list, kept up to date live. */
function useChats() {
  const { subscribe } = useLive(), timer = useRef(null);
  const swr = useSWR(LIST, get, { refreshInterval: 60_000, shouldRetryOnError: false }), { mutate } = swr;
  useEffect(() => {
    const soon = () => { clearTimeout(timer.current); timer.current = setTimeout(() => mutate(), 400); };
    const off = [
      subscribe("chat:message", (d) => {
        // worked out here, without asking the server (a chat not in the list yet is fetched)
        let known = false;
        mutate((l) => l && { ...l, chats: l.chats.map((c) => (c.id === d.roomId ? (known = true) && { ...c, unread: d.mine || isOnScreen(c.id) ? 0 : c.unread + 1, seq: d.message.seq, last: { byId: d.message.byId, by: d.message.by, at: d.message.at, text: d.message.text || (d.message.card ? `Shared a ${d.message.card.kind}` : "File") }, updatedAt: d.message.at } : c)).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)) }, { revalidate: false });
        if (!known) soon();
      }),
      subscribe("chat:read", (d) => { if (d.mine && !isOnScreen(d.roomId)) soon(); }), // read on another device
      ...["chat:edit", "chat:room", "chat:removed", "authenticated"].map((e) => subscribe(e, soon)),
    ];
    return () => { off.forEach((f) => f?.()); clearTimeout(timer.current); };
  }, [subscribe, mutate]);
  return swr;
}

function NewGroup({ meId, onBack, onMade }) {
  const [name, setName] = useState(""), [picked, setPicked] = useState([]), [busy, setBusy] = useState(false);
  const make = async (e) => {
    e.preventDefault(); setBusy(true);
    try { onMade((await call("post", `${LIST}/groups`, { name, members: picked })).id); } catch (err) { toastError(err); setBusy(false); }
  };
  return (
    <form onSubmit={make} className="flex h-full min-h-0 flex-col">
      <Bar onBack={onBack} end={<Button type="submit" size="sm" disabled={busy || !name.trim() || !picked.length}>{busy ? "Creating…" : `Create${picked.length ? ` (${picked.length})` : ""}`}</Button>}><p className="font-semibold">New group</p></Bar>
      <div className="px-3 pt-3"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Group name" aria-label="Group name" autoFocus className="h-10 text-base md:text-sm" /></div>
      <People hide={[meId]} picked={picked} onToggle={(id) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))} />
    </form>
  );
}

function NewChat({ meId, onBack, onMade }) {
  const [busy, setBusy] = useState(false);
  const start = async (p) => { setBusy(true); try { onMade((await call("post", `${LIST}/direct`, { userId: p.id })).id); } catch (e) { toastError(e); setBusy(false); } };
  return <div className="flex h-full min-h-0 flex-col"><Bar onBack={onBack}><p className="font-semibold">New chat</p></Bar><People hide={[meId]} onPick={start} busy={busy} /></div>;
}

function ChatList({ swr, current, onOpen, onNew, onBack, end }) {
  const { data, error, mutate } = swr;
  const [q, setQ] = useState(""), [menu, setMenu] = useState(false), ref = useOutside(menu, () => setMenu(false)), text = useSettled(q.trim());
  const search = useSWR(text.length > 1 ? `${LIST}/search?q=${encodeURIComponent(text)}` : null, get, { revalidateOnFocus: false });
  const chats = (data?.chats || []).filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const nameOf = (id) => data?.chats.find((c) => c.id === id)?.name || "Chat";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Bar onBack={onBack} end={<>
        {data && (
          <div className="relative" ref={ref}>
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => (data.canCreateGroups ? setMenu((v) => !v) : onNew("chat"))} aria-label="New chat" aria-expanded={data.canCreateGroups ? menu : undefined}><SquarePen className="h-5 w-5" /></Button>
            {menu && <ul className="absolute right-0 top-full z-10 w-40 overflow-hidden rounded-lg border bg-popover py-1 text-sm shadow-md"><li><button type="button" className="flex w-full items-center gap-3 px-3 py-2.5 hover:bg-muted" onClick={() => onNew("chat")}><MessageCircle className="h-4 w-4" /> New chat</button></li><li><button type="button" className="flex w-full items-center gap-3 px-3 py-2.5 hover:bg-muted" onClick={() => onNew("group")}><Users className="h-4 w-4" /> New group</button></li></ul>}
          </div>
        )}{end}</>}><h1 className="font-semibold">Chat</h1></Bar>
      {error && !data ? <Problem error={error} retry={() => mutate()} /> : !data ? <Wait /> : (
        <>
          {data.chats.length > 0 && <div className="p-3"><Find value={q} onChange={setQ} label="Search chats and messages" /></div>}
          <div className="min-h-0 flex-1 overflow-y-auto pb-3">
            {!data.chats.length && <div className="px-6 py-12 text-center"><p className="text-sm text-muted-foreground">Write to a colleague. Only the people in a chat can read it.</p><Button type="button" className="mt-4" onClick={() => onNew("chat")}>Start a chat</Button></div>}
            <ul>
              {chats.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onOpen(c.id)} aria-current={current === c.id ? "true" : undefined} className={`flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted ${current === c.id ? "bg-muted" : ""}`}>
                    <Face id={c.otherId || c.id} name={c.name} group={c.type === "group"} online={c.online} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span><span className="shrink-0 text-xs text-muted-foreground">{listTime(c.updatedAt)}</span></span>
                      <span className="flex items-center gap-2"><span className={`min-w-0 flex-1 truncate text-xs ${c.unread ? "font-medium text-foreground" : "text-muted-foreground"}`}>{c.last ? `${c.last.sys ? "" : c.last.byId === data.me.id ? "You: " : c.type === "group" ? `${c.last.by.split(" ")[0]}: ` : ""}${c.last.text}` : "No messages yet"}</span>
                        {c.muted && <BellOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Muted" />}
                        {c.unread > 0 && <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${c.muted ? "bg-muted-foreground/30" : "bg-red-600 text-white"}`} aria-label={`${c.unread} unread`}>{c.unread > 99 ? "99+" : c.unread}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {text.length > 1 && (
              <section aria-label="Messages found">
                <h2 className="px-3 pb-1 pt-4 text-xs font-semibold text-muted-foreground">Messages</h2>
                {search.isLoading ? <Wait rows={2} /> : search.error ? <Problem error={search.error} /> : !search.data?.results.length ? <p className="px-3 text-sm text-muted-foreground">No messages with those words.</p> : (
                  <ul>{search.data.results.map((m) => <li key={m.id}><button type="button" onClick={() => onOpen(m.roomId, m.seq)} className="block w-full px-3 py-2 text-left hover:bg-muted"><span className="flex justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">{m.by === "You" ? "You" : m.by} in {nameOf(m.roomId)}</span><span className="shrink-0">{listTime(m.at)}</span></span><span className="line-clamp-2 text-sm">{m.text}</span></button></li>)}</ul>
                )}
              </section>
            )}
            {data.chats.length > 0 && !chats.length && text.length < 2 && <Nothing>No chat by that name.</Nothing>}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * open: { id, seq? } the open chat, or null; onOpen(id, seq) and onOpen(null) change it.
 * split: list and chat side by side on wide screens. onClose: back from the list. end: more buttons.
 */
export default function ChatApp({ open, onOpen, split = false, onClose, end }) {
  const swr = useChats(), meId = swr.data?.me.id, [fresh, setFresh] = useState(null);
  const go = (id, seq) => { setFresh(null); onOpen(id, seq); };
  const made = (id) => { swr.mutate(); go(id); };
  const gone = () => { swr.mutate(); go(null); };
  const showList = !open && !fresh;
  return (
    <div className="flex h-full min-h-0 bg-background text-foreground">
      <div className={split ? `h-full w-full md:w-80 md:shrink-0 md:border-r ${showList ? "" : "max-md:hidden"}` : `h-full w-full ${showList ? "" : "hidden"}`}>
        <ChatList swr={swr} current={open?.id} onOpen={go} onNew={(k) => { onOpen(null); setFresh(k); }} onBack={onClose} end={end} />
      </div>
      <div className={`h-full min-w-0 flex-1 ${showList ? (split ? "max-md:hidden" : "hidden") : ""}`}>
        {fresh && meId ? (fresh === "group" ? <NewGroup meId={meId} onBack={() => setFresh(null)} onMade={made} /> : <NewChat meId={meId} onBack={() => setFresh(null)} onMade={made} />)
          : open && meId ? <Room key={`${open.id}:${open.seq || ""}`} roomId={open.id} startAt={open.seq} meId={meId} split={split} onBack={() => go(null)} onGone={gone} />
            : open && swr.error ? <Problem error={swr.error} retry={() => swr.mutate()} /> : open ? <Wait /> : <div className="flex h-full items-center justify-center"><Nothing>Choose a chat.</Nothing></div>}
      </div>
    </div>
  );
}
