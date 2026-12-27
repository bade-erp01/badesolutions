"use client";

// One open chat: its messages, and the writing box below.

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, Check, CheckCheck, Clock, Info, Lock, MoreVertical, Users } from "lucide-react";
import { confirm, toastError, toastInfo } from "@/lib/feedback";
import { CommentText } from "@/app/Components/useBillComments";
import { Button } from "@/components/ui/button";
import { LIST, clock, dayName, get, useChatPlace } from "./chatApi";
import { Bar, Face, FileBox, Problem, Wait, useOutside } from "./pieces";
import Composer, { CardIcon } from "./Composer";
import Details from "./Details";
import { useRoom } from "./useRoom";

const EDIT_MS = 15 * 60_000;

function Card({ message, mine }) {
  const router = useRouter(), { portal, root } = useChatPlace(), { card } = message;
  const open = async () => {
    try { const r = await get(`${LIST}/messages/${message.id}/card`); router.push(`${root}/${portal ? r.portal : r.erp}`); } catch (e) { toastError(e); }
  };
  return (
    <button type="button" onClick={open} disabled={!card.open || !message.id} className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${mine ? "border-primary-foreground/30" : "border-foreground/15"}`}>
      <CardIcon kind={card.kind} className="h-4 w-4 shrink-0" />
      <span className="min-w-0"><span className="block truncate font-medium">{card.title}</span>{card.open && <span className="block text-xs opacity-75">Open</span>}</span>
    </button>
  );
}

function Actions({ message, mine, onReply, onEdit, onRemove }) {
  const [open, setOpen] = useState(false), ref = useOutside(open, () => setOpen(false)), [up, setUp] = useState(false);
  const act = (fn) => () => { setOpen(false); fn(); };
  const own = mine && message.own !== false; // BADE staff answer as one, but change only their own words
  const items = [["Reply", () => onReply(message)]];
  if (message.text) items.push(["Copy", () => navigator.clipboard?.writeText(message.text).then(() => toastInfo("Copied."), () => {})]);
  if (own && Date.now() - new Date(message.at).getTime() < EDIT_MS) items.push(["Edit", () => onEdit(message)]);
  if (own) items.push(["Delete", () => onRemove(message)]);
  return (
    <div className="relative self-center" ref={ref}>
      <button type="button" aria-label="Message options" aria-expanded={open} onClick={(e) => { setUp(e.clientY > window.innerHeight / 2); setOpen((v) => !v); }} className={`rounded-full p-1.5 text-muted-foreground hover:bg-muted focus-visible:opacity-100 pointer-fine:group-hover:opacity-100 ${open ? "" : "pointer-fine:opacity-0"}`}><MoreVertical className="h-4 w-4" /></button>
      {open && (
        <ul className={`absolute z-10 w-32 overflow-hidden rounded-lg border bg-popover py-1 text-sm text-popover-foreground shadow-md ${up ? "bottom-full" : "top-full"} ${mine ? "right-0" : "left-0"}`}>
          {items.map(([label, fn]) => <li key={label}><button type="button" onClick={act(fn)} className="block w-full px-3 py-2 text-left hover:bg-muted">{label}</button></li>)}
        </ul>
      )}
    </div>
  );
}

/** Sent, or seen: by the other person, or by everybody in a group. */
function Ticks({ message, chat, meId }) {
  const others = chat.members.filter((m) => m.id !== meId && (m.active || chat.type !== "group")), seen = others.filter((m) => m.readSeq >= message.seq).length;
  const all = others.length > 0 && seen === others.length, text = all ? "Seen" : seen ? `Seen by ${seen}` : "Sent";
  return <span className="inline-flex items-center" title={text}>{all ? <CheckCheck className="h-3.5 w-3.5 text-sky-300 dark:text-sky-600" /> : <Check className="h-3.5 w-3.5" />}<span className="sr-only">{text}</span></span>;
}

function Message({ message: m, chat, meId, first, found, onJump, ...actions }) {
  const mine = m.byId === meId;
  if (m.sys) return <li id={`m${m.seq}`} className="py-1 text-center text-xs text-muted-foreground">{m.text}</li>;
  return (
    <li id={`m${m.seq}`} className={`group flex gap-1 ${mine ? "justify-end" : ""} ${first ? "mt-3" : "mt-0.5"} ${found ? "rounded-lg bg-amber-200/40 dark:bg-amber-500/20" : ""}`}>
      {mine && !m.deleted && <Actions message={m} mine {...actions} />}
      <div className={`min-w-0 max-w-[80%] space-y-1.5 rounded-2xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
        {first && (mine ? chat.support : chat.type !== "direct" && !chat.support) && <p className="text-xs font-semibold">{m.by}</p>}
        {m.reply && (
          <button type="button" onClick={() => !m.reply.gone && onJump(m.reply.seq)} className="block w-full rounded-md border-l-2 border-current/50 bg-current/10 px-2 py-1 text-left text-xs">
            <span className="block font-semibold">{m.reply.by}</span><span className="line-clamp-2 opacity-80">{m.reply.gone ? "Message not available" : m.reply.text}</span>
          </button>
        )}
        {m.deleted ? <p className="italic opacity-70">Message deleted</p> : (
          <>
            {m.files?.map((f, i) => <FileBox key={i} messageId={m.id} n={i} file={f} />)}
            {m.card && <Card message={m} mine={mine} />}
            {m.text && <p className="whitespace-pre-line wrap-anywhere"><Linked message={m} /></p>}
          </>
        )}
        <p className="flex items-center justify-end gap-1 text-[11px] leading-none opacity-70">{m.edited && "Edited · "}{clock(m.at)}{mine && !m.deleted && <Ticks message={m} chat={chat} meId={meId} />}</p>
      </div>
      {!mine && !m.deleted && <Actions message={m} mine={false} {...actions} />}
    </li>
  );
}

/** The words, with web addresses that open and the people named in bold. */
function Linked({ message }) {
  const mentions = (message.mentions || []).map((p) => p.name);
  return message.text.split(/(https?:\/\/[^\s<>"']+)/g).map((t, i) => (i % 2
    ? <a key={i} href={t} target="_blank" rel="noopener noreferrer nofollow" className="underline">{t}</a>
    : <Fragment key={i}><CommentText comment={{ text: t, mentions }} className="font-semibold underline decoration-dotted" /></Fragment>));
}

function Pending({ item, onRetry, onDiscard }) {
  return (
    <li className="mt-0.5 flex justify-end">
      <div className="max-w-[80%] space-y-1 rounded-2xl bg-primary/80 px-3 py-2 text-sm text-primary-foreground">
        {item.files?.length > 0 && <p className="text-xs opacity-80">{item.files.map((f) => f.name).join(", ")}</p>}
        {item.card && <p className="text-xs opacity-80">{item.card.title}</p>}
        {item.text && <p className="whitespace-pre-line wrap-anywhere">{item.text}</p>}
        {item.failed ? (
          <p role="alert" className="text-xs">Not sent. {item.failed} {!item.final && <button type="button" className="font-semibold underline" onClick={() => onRetry(item)}>Try again</button>} <button type="button" className="font-semibold underline" onClick={() => onDiscard(item)}>Remove</button></p>
        ) : <p className="flex items-center justify-end gap-1 text-[11px] opacity-70"><Clock className="h-3 w-3" /> Sending</p>}
      </div>
    </li>
  );
}

export default function Room({ roomId, startAt, meId, split, onBack, onGone }) {
  const r = useRoom(roomId, startAt, onGone), { chat, messages, sending, edges } = r;
  const [reply, setReply] = useState(null), [editing, setEditing] = useState(null), [details, setDetails] = useState(false);
  const [below, setBelow] = useState(false), [found, setFound] = useState(startAt || null);
  const view = useRef(null), stick = useRef(!startAt), held = useRef(null), placed = useRef(false), last = messages[messages.length - 1];
  // unread messages when the chat was opened: a line above the first of them
  const [line, setLine] = useState(null);
  useEffect(() => { if (chat && line === null) setLine(chat.unread ? chat.seq - chat.unread + 1 : 0); }, [chat, line]);

  // stays at the newest message, or where the reader was when older ones are added above
  useLayoutEffect(() => {
    const el = view.current;
    if (!el || !messages.length) return;
    if (held.current !== null) { el.scrollTop = el.scrollHeight - held.current; held.current = null; return; }
    if (!placed.current) { placed.current = true; if (startAt) { document.getElementById(`m${startAt}`)?.scrollIntoView({ block: "center" }); return; } }
    if (stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, sending, startAt]);
  // photos arriving late push the end down
  useEffect(() => {
    const el = view.current?.firstElementChild; if (!el) return undefined;
    const o = new ResizeObserver(() => { if (stick.current && view.current) view.current.scrollTop = view.current.scrollHeight; });
    o.observe(el);
    return () => o.disconnect();
  }, [Boolean(chat)]);  
  const { markRead } = r;
  useEffect(() => {
    if (stick.current) markRead();
    const seen = () => { if (stick.current) markRead(); };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [last?.seq, markRead]);
  useEffect(() => { if (!found) return undefined; const t = setTimeout(() => setFound(null), 3000); return () => clearTimeout(t); }, [found]);

  const scrolled = async () => {
    const el = view.current, far = el.scrollHeight - el.scrollTop - el.clientHeight;
    stick.current = far < 60 && !edges.newer;
    setBelow(far > 300 || edges.newer);
    if (stick.current) markRead();
    if (el.scrollTop < 80 && edges.older && held.current === null) { held.current = el.scrollHeight - el.scrollTop; await r.older(); setTimeout(() => { held.current = null; }, 50); }
    else if (far < 80 && edges.newer) r.newer();
  };
  const toEnd = async () => { if (edges.newer) { await r.newest(); } stick.current = true; view.current.scrollTop = view.current.scrollHeight; setBelow(false); };
  const jump = async (seq) => {
    if (!document.getElementById(`m${seq}`)) { stick.current = false; await r.reload(seq); await new Promise((d) => requestAnimationFrame(d)); }
    setFound(seq); document.getElementById(`m${seq}`)?.scrollIntoView({ block: "center" });
  };
  const send = (draft) => { stick.current = true; r.send(draft); };
  const remove = async (m) => { if (await confirm({ title: "Delete this message?", text: "Everyone in the chat will see \"Message deleted\" instead.", icon: "warning", danger: true, confirmText: "Delete" })) r.remove(m); };

  if (r.error && !chat) return <div className="flex h-full flex-col"><Bar onBack={onBack} backOnPhone={split}><p className="font-semibold">Chat</p></Bar><Problem error={r.error} retry={() => r.reload(startAt)} /></div>;
  if (!chat) return <div className="flex h-full flex-col"><Bar onBack={onBack} backOnPhone={split}><div className="h-4 w-32 animate-pulse rounded bg-muted" /></Bar><Wait /></div>;
  if (details) return <Details chat={chat} meId={meId} onBack={() => setDetails(false)} onChanged={() => r.reload()} onGone={onGone} />;

  const closed = (chat.type === "direct" || Boolean(chat.support)) && !chat.active;
  const { support } = chat, asPerson = chat.type === "support" && !support;
  const status = r.typing.length ? (chat.type === "direct" ? "Typing…" : `${r.typing.slice(0, 2).join(" and ")} typing…`) : chat.type === "group" ? `${chat.count} people` : closed ? "No longer an active user" : support ? [chat.business, chat.online && "Online"].filter(Boolean).join(" · ") : chat.online ? "Online" : asPerson ? "We'll answer here, and on your phone" : "";
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <Bar onBack={onBack} backOnPhone={split} end={!support && <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => setDetails(true)} aria-label="Chat details">{chat.type === "group" ? <Users className="h-5 w-5" /> : <Info className="h-5 w-5" />}</Button>}>
        <div className="flex items-center gap-3"><Face id={chat.otherId || chat.id} name={chat.name} group={chat.type === "group"} support={asPerson} online={chat.online} /><div className="min-w-0"><p className="truncate text-sm font-semibold">{chat.name}</p>{status && <p className="truncate text-xs text-muted-foreground" aria-live="polite">{status}</p>}</div></div>
      </Bar>
      {support && (
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1">{support.state === "solved" ? "Solved" : support.takenBy ? (support.takenBy.me ? "With you" : `With ${support.takenBy.name}`) : "Nobody has taken this yet"}</span>
          {support.state === "solved" ? <Button type="button" size="sm" variant="outline" onClick={() => r.handle("reopen")}>Open again</Button> : <>
            <Button type="button" size="sm" variant="ghost" onClick={() => r.handle(support.takenBy?.me ? "release" : "take")}>{support.takenBy?.me ? "Let it go" : support.takenBy ? "Take over" : "Take it"}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => r.handle("solve")}>Mark solved</Button></>}
        </div>
      )}
      <div ref={view} onScroll={scrolled} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        <ul aria-label="Messages">
          {!edges.older && <li className="flex items-center justify-center gap-1.5 py-4 text-xs text-muted-foreground"><Lock className="h-3 w-3" /> {chat.type === "support" ? (support ? "Only this person and BADE Support can read it" : "Only you and BADE Support can read it") : "Only people in this chat can read it"}</li>}
          {messages.map((m, i) => {
            const before = messages[i - 1], day = !before || dayName(before.at) !== dayName(m.at);
            return (
              <Fragment key={m.id}>
                {day && <li className="my-3 text-center text-xs font-medium text-muted-foreground">{dayName(m.at)}</li>}
                {line > 0 && m.seq === line && <li className="my-3 flex items-center gap-3 text-xs font-medium text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">New messages</li>}
                <Message message={m} chat={chat} meId={meId} first={day || before.sys || before.byId !== m.byId || before.by !== m.by} found={found === m.seq} onJump={jump} onReply={(x) => { setEditing(null); setReply(x); }} onEdit={(x) => { setReply(null); setEditing(x); }} onRemove={remove} />
              </Fragment>
            );
          })}
          {!edges.newer && sending.map((s) => <Pending key={s.clientId} item={s} onRetry={r.retry} onDiscard={r.discard} />)}
        </ul>
      </div>
      {below && <Button type="button" size="icon" variant="outline" className="absolute bottom-20 right-4 h-9 w-9 rounded-full shadow-md" onClick={toEnd} aria-label="Go to the newest message"><ArrowDown className="h-4 w-4" /></Button>}
      {closed ? <p className="border-t px-4 py-4 text-center text-sm text-muted-foreground">{chat.name} is no longer an active user. You can still read this chat.</p>
        : <Composer key={editing ? editing.id : "new"} chat={chat} meId={meId} reply={reply} editing={editing} onDone={() => { setReply(null); setEditing(null); }} onSend={send} onEdit={r.edit} onTyped={r.typed} />}
    </div>
  );
}
