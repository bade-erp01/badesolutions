"use client";

// About a chat: mute, and for a group its people, name, and who runs it.

import { useState } from "react";
import { BellOff, LogOut, MoreVertical, Pencil, UserPlus } from "lucide-react";
import { confirm, toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { LIST, call } from "./chatApi";
import { Bar, Face, People, useOutside } from "./pieces";

function PersonMenu({ person, onOwner, onRemove }) {
  const [open, setOpen] = useState(false), ref = useOutside(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => setOpen((v) => !v)} aria-label={`Options for ${person.name}`} aria-expanded={open}><MoreVertical className="h-4 w-4" /></Button>
      {open && (
        <ul className="absolute right-0 top-full z-10 w-52 overflow-hidden rounded-lg border bg-popover py-1 text-sm shadow-md">
          {person.active && <li><button type="button" className="block w-full px-3 py-2 text-left hover:bg-muted" onClick={() => { setOpen(false); onOwner(person); }}>Let them run the group</button></li>}
          <li><button type="button" className="block w-full px-3 py-2 text-left text-destructive hover:bg-muted" onClick={() => { setOpen(false); onRemove(person); }}>Remove from the group</button></li>
        </ul>
      )}
    </div>
  );
}

export default function Details({ chat, meId, onBack, onChanged, onGone }) {
  const [busy, setBusy] = useState(false), [name, setName] = useState(null), [adding, setAdding] = useState(null), [muted, setMuted] = useState(chat.muted);
  const at = `${LIST}/rooms/${chat.id}`, group = chat.type === "group";
  const act = async (fn, after = onChanged) => {
    if (busy) return false;
    setBusy(true);
    try { await fn(); await after(); return true; } catch (e) { toastError(e); return false; } finally { setBusy(false); }
  };
  const mute = async (v) => { setMuted(v); if (!(await act(() => call("patch", `${at}/mute`, { muted: v })))) setMuted(!v); };
  const remove = async (p) => { if (await confirm({ title: `Remove ${p.name}?`, text: "They won't be able to read this group any more. Their messages stay.", icon: "warning", danger: true, confirmText: "Remove" })) act(() => call("del", `${at}/members/${p.id}`)); };
  const owner = async (p) => { if (await confirm({ title: `Let ${p.name} run the group?`, text: "You stay in it, but only they can add or remove people and rename it.", confirmText: "Yes, hand it over" })) act(() => call("patch", `${at}/owner`, { userId: p.id })); };
  const leave = async () => { if (await confirm({ title: `Leave ${chat.name}?`, text: chat.isOwner ? "Somebody else in the group will run it. You won't be able to read it any more." : "You won't be able to read it any more.", icon: "warning", danger: true, confirmText: "Leave" })) act(() => call("del", `${at}/members/${meId}`), onGone); };

  if (adding) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <Bar onBack={() => setAdding(null)} end={<Button type="button" size="sm" disabled={!adding.length || busy} onClick={async () => { if (await act(() => call("post", `${at}/members`, { members: adding }))) setAdding(null); }}>Add{adding.length ? ` ${adding.length}` : ""}</Button>}><p className="font-semibold">Add people</p></Bar>
        <p className="px-3 pt-3 text-xs text-muted-foreground">They see messages from now on, not the earlier ones.</p>
        <People hide={[meId, ...chat.members.map((m) => m.id)]} picked={adding} onToggle={(id) => setAdding((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))} />
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Bar onBack={onBack}><p className="font-semibold">{group ? "Group" : "Chat"}</p></Bar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-center gap-3 p-4">
          <Face id={chat.otherId || chat.id} name={chat.name} group={group} support={chat.type === "support"} online={chat.online} />
          {name === null ? (
            <><p className="min-w-0 flex-1 truncate font-semibold">{chat.name}</p>{chat.isOwner && <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => setName(chat.name)} aria-label="Rename the group"><Pencil className="h-4 w-4" /></Button>}</>
          ) : (
            <form className="flex min-w-0 flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act(() => call("patch", `${at}/name`, { name }))) setName(null); }}>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Group name" autoFocus className="text-base md:text-sm" /><Button type="submit" size="sm" className="h-9" disabled={busy || !name.trim()}>Save</Button>
            </form>
          )}
        </div>
        <label className="flex items-center gap-3 border-y px-4 py-3 text-sm"><BellOff className="h-4 w-4 text-muted-foreground" /><span className="flex-1">Mute<span className="block text-xs text-muted-foreground">{group ? "No pop-ups or phone notifications, except when you're named with @" : "No pop-ups or phone notifications"}</span></span><Switch checked={muted} onCheckedChange={mute} disabled={busy} aria-label="Mute" /></label>
        {group && (
          <>
            <div className="flex items-center justify-between px-4 pb-1 pt-4"><p className="text-sm font-semibold">{chat.members.length} people</p>{chat.isOwner && <Button type="button" size="sm" variant="outline" onClick={() => setAdding([])}><UserPlus className="mr-1 h-4 w-4" /> Add</Button>}</div>
            <ul className="pb-2">
              {chat.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-2">
                  <Face id={m.id} name={m.name} online={m.online} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{m.id === meId ? "You" : m.name}</span><span className="block text-xs text-muted-foreground">{[m.id === chat.ownerId && "Runs the group", m.rep && "Sales rep", !m.active && "No longer an active user"].filter(Boolean).join(" · ")}</span></span>
                  {chat.isOwner && m.id !== meId && <PersonMenu person={m} onOwner={owner} onRemove={remove} />}
                </li>
              ))}
            </ul>
            <div className="border-t p-4"><Button type="button" variant="outline" className="w-full text-destructive" onClick={leave} disabled={busy}><LogOut className="mr-2 h-4 w-4" /> Leave the group</Button></div>
          </>
        )}
      </div>
    </div>
  );
}
