"use client";

// The writing box: text, @ names in a group, photos and PDFs, a bill, customer or product.

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { FileText, Paperclip, Plus, Receipt, SendHorizontal, Package, User, X } from "lucide-react";
import { toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { LIST, MAX_TEXT, get, sizeOf } from "./chatApi";
import { Bar, Find, Nothing, Problem, prepare, useOutside, useSettled, Wait } from "./pieces";

const TYPES = "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,application/pdf";
const RECORDS = { bill: { label: "Bill", icon: Receipt, find: "Bill number or customer" }, customer: { label: "Customer", icon: User, find: "Customer's name or code" }, product: { label: "Product", icon: Package, find: "Product's name" } };
export const CardIcon = ({ kind, ...p }) => { const I = RECORDS[kind]?.icon || FileText; return <I {...p} />; };

function RecordPicker({ kind, onPick, onClose }) {
  const [q, setQ] = useState(""), text = useSettled(q.trim());
  const { data, error, mutate, isLoading } = useSWR(text.length > 1 ? `${LIST}/records?kind=${kind}&q=${encodeURIComponent(text)}` : null, get, { revalidateOnFocus: false });
  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-background">
      <Bar onBack={onClose}><p className="font-semibold">Share a {RECORDS[kind].label.toLowerCase()}</p></Bar>
      <div className="p-3"><Find value={q} onChange={setQ} label={RECORDS[kind].find} autoFocus /></div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? <Problem error={error} retry={() => mutate()} /> : isLoading ? <Wait rows={3} /> : !data ? <Nothing>Type at least two letters.</Nothing> : !data.records.length ? <Nothing>Nothing found.</Nothing> : (
          <ul>{data.records.map((r) => (
            <li key={r.id}><button type="button" onClick={() => onPick({ kind, ...r })} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted"><CardIcon kind={kind} className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 truncate">{r.title}</span></button></li>
          ))}</ul>
        )}
      </div>
      <p className="border-t px-4 py-3 text-xs text-muted-foreground">It opens only for people allowed to see it.</p>
    </div>
  );
}

export default function Composer({ chat, meId, reply, editing, onDone, onSend, onEdit, onTyped }) {
  const box = useRef(null), chooser = useRef(null);
  const [text, setText] = useState(""), [names, setNames] = useState([]), [files, setFiles] = useState([]), [card, setCard] = useState(null);
  const [menu, setMenu] = useState(false), [pick, setPick] = useState(null), [busy, setBusy] = useState(false);
  const [at, setAt] = useState(null), [active, setActive] = useState(0);
  const menuRef = useOutside(menu, () => setMenu(false));

  useEffect(() => { if (editing) setText(editing.text); }, [editing]);
  useEffect(() => { if (reply || editing) box.current?.focus(); }, [reply, editing]);
  // grows with the text, up to about six lines
  useEffect(() => { const el = box.current; if (!el) return; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 144)}px`; }, [text]);

  const people = chat.type === "group" ? chat.members.filter((m) => m.active && m.id !== meId) : [];
  const found = at === null ? [] : people.filter((p) => p.name.toLowerCase().includes(at.toLowerCase())).slice(0, 6), current = Math.min(active, Math.max(0, found.length - 1));
  const look = (el) => { const m = people.length ? /(?:^|\s)@([^\s@]*(?: [^\s@]*)?)$/.exec(el.value.slice(0, el.selectionStart)) : null; setAt(m ? m[1] : null); setActive(0); };
  const name = (p) => {
    const el = box.current, end = el.selectionStart, start = text.slice(0, end).lastIndexOf("@"), pos = start + p.name.length + 2;
    setText(`${text.slice(0, start)}@${p.name} ${text.slice(end)}`.slice(0, MAX_TEXT));
    setNames((l) => [...l.filter((x) => x.id !== p.id), p]); setAt(null);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(pos, pos); });
  };

  const addFiles = async (list) => {
    const chosen = [...list].slice(0, 5 - files.length);
    if (!chosen.length) return;
    if (chosen.some((f) => !TYPES.includes(f.type) || !f.type)) return toastError("Only photos and PDFs can be sent.");
    if (chosen.some((f) => f.type === "application/pdf" && f.size > 10485760)) return toastError("Each file must be under 10 MB.");
    setBusy(true);
    try { const ready = await Promise.all(chosen.map(prepare)); setFiles((l) => [...l, ...ready].slice(0, 5)); } catch { toastError("That file couldn't be read."); } finally { setBusy(false); }
    return undefined;
  };

  const go = async () => {
    const t = text.trim(), mentions = names.filter((p) => t.includes(`@${p.name}`)).map((p) => p.id);
    if (editing) {
      if (!t && !editing.files?.length && !editing.card) return;
      setBusy(true); const ok = t === editing.text || (await onEdit(editing, t, mentions)); setBusy(false);
      if (!ok) return;
    } else {
      if (!t && !files.length && !card) return;
      onSend({ text: t, mentions, files, card, reply });
      setFiles([]); setCard(null);
    }
    setText(""); setNames([]); setAt(null); onDone();
    box.current?.focus();
  };
  const cancel = () => { if (editing) setText(""); onDone(); };
  const keys = (e) => {
    if (found.length) {
      if (e.key === "ArrowDown") setActive((current + 1) % found.length);
      else if (e.key === "ArrowUp") setActive((current + found.length - 1) % found.length);
      else if (e.key === "Enter" || e.key === "Tab") name(found[current]);
      else if (e.key === "Escape") setAt(null);
      else return;
      e.preventDefault(); return;
    }
    if (e.key === "Escape" && (reply || editing)) { e.stopPropagation(); cancel(); return; }
    // on a phone Enter is a new line; the button sends
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !window.matchMedia("(pointer: coarse)").matches) { e.preventDefault(); if (!busy) go(); }
  };

  return (
    <>
      <div className="relative shrink-0 border-t bg-background p-2">
        {found.length > 0 && (
          <ul role="listbox" aria-label="People you can mention" className="absolute inset-x-2 bottom-full mb-1 overflow-hidden rounded-lg border bg-popover text-sm shadow-md">
            {found.map((p, i) => <li key={p.id} role="option" aria-selected={i === current}><button type="button" tabIndex={-1} onMouseDown={(e) => { e.preventDefault(); name(p); }} className={`block w-full truncate px-3 py-2 text-left ${i === current ? "bg-muted" : ""}`}>{p.name}</button></li>)}
          </ul>
        )}
        {(reply || editing) && (
          <div className="mb-2 flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-xs">
            <p className="min-w-0 flex-1"><span className="block font-semibold">{editing ? "Editing your message" : `Answering ${reply.byId === meId ? "yourself" : reply.by}`}</span>{!editing && <span className="block truncate text-muted-foreground">{reply.text || (reply.card ? reply.card.title : "A file")}</span>}</p>
            <button type="button" onClick={cancel} aria-label="Cancel" className="-m-1 rounded p-1 hover:bg-background"><X className="h-4 w-4" /></button>
          </div>
        )}
        {(files.length > 0 || card) && !editing && (
          <ul className="mb-2 flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li key={i} className="flex max-w-full items-center gap-2 rounded-lg border py-1 pl-2 pr-1 text-xs">
                { }
                {f.type.startsWith("image/") && !/hei[cf]/.test(f.type) ? <img src={f.data} alt="" className="h-9 w-9 rounded object-cover" /> : <FileText className="h-4 w-4" />}
                <span className="min-w-0 max-w-36 truncate">{f.name}</span><span className="text-muted-foreground">{sizeOf(f.size)}</span>
                <button type="button" onClick={() => setFiles((l) => l.filter((_, x) => x !== i))} aria-label={`Leave out ${f.name}`} className="rounded p-1 hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
            {card && <li className="flex max-w-full items-center gap-2 rounded-lg border py-1 pl-2 pr-1 text-xs"><CardIcon kind={card.kind} className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">{card.title}</span><button type="button" onClick={() => setCard(null)} aria-label="Leave out the record" className="rounded p-1 hover:bg-muted"><X className="h-3.5 w-3.5" /></button></li>}
          </ul>
        )}
        <div className="flex items-end gap-1">
          {!editing && (
            <div className="relative" ref={menuRef}>
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10" onClick={() => setMenu((v) => !v)} aria-label="Add a file or a record" aria-expanded={menu}><Plus className="h-5 w-5" /></Button>
              {menu && (
                <ul className="absolute bottom-full left-0 z-10 mb-1 w-48 overflow-hidden rounded-lg border bg-popover py-1 text-sm shadow-md">
                  <li><button type="button" onClick={() => { setMenu(false); chooser.current.click(); }} className="flex w-full items-center gap-3 px-3 py-2.5 hover:bg-muted"><Paperclip className="h-4 w-4" /> Photo or PDF</button></li>
                  {!chat.support && Object.entries(RECORDS).map(([k, r]) => <li key={k}><button type="button" onClick={() => { setMenu(false); setPick(k); }} className="flex w-full items-center gap-3 px-3 py-2.5 hover:bg-muted"><r.icon className="h-4 w-4" /> {r.label}</button></li>)}
                </ul>
              )}
              <input ref={chooser} type="file" accept={TYPES} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>
          )}
          <textarea
            ref={box} rows={1} value={text} maxLength={MAX_TEXT} aria-label="Write a message" placeholder={"Write a message"}
            onChange={(e) => { setText(e.target.value); look(e.target); onTyped(); }} onKeyDown={keys} onBlur={() => setAt(null)}
            onPaste={(e) => { if (!editing && e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
            className="max-h-36 min-h-10 flex-1 resize-none rounded-2xl border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
          />
          <Button type="button" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={busy || (!text.trim() && !files.length && !card && !editing)} onMouseDown={(e) => e.preventDefault()} onClick={go} aria-label={editing ? "Save" : "Send"}><SendHorizontal className="h-4 w-4" /></Button>
        </div>
      </div>
      {pick && <RecordPicker kind={pick} onClose={() => setPick(null)} onPick={(r) => { setCard(r); setPick(null); box.current?.focus(); }} />}
    </>
  );
}
