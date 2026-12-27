"use client";

// Small pieces of the staff chat, used by its list, its messages and its settings.

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { ArrowLeft, Check, FileText, LifeBuoy, Search, Users } from "lucide-react";
import { toastError } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIST, get, sizeOf } from "./chatApi";

const TINTS = ["bg-sky-100 text-sky-900", "bg-emerald-100 text-emerald-900", "bg-amber-100 text-amber-900", "bg-rose-100 text-rose-900", "bg-violet-100 text-violet-900", "bg-teal-100 text-teal-900"];
const letters = (s) => String(s || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export function Face({ id = "", name, group = false, support = false, online = false, small = false }) {
  const tint = TINTS[[...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <span className={`relative flex shrink-0 items-center justify-center rounded-full font-semibold ${small ? "h-7 w-7 text-[10px]" : "h-10 w-10 text-sm"} ${support ? "bg-primary text-primary-foreground" : tint}`} aria-hidden="true">
      {support ? <LifeBuoy className={small ? "h-3.5 w-3.5" : "h-5 w-5"} /> : group ? <Users className={small ? "h-3.5 w-3.5" : "h-5 w-5"} /> : letters(name)}
      {online && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-emerald-500" />}
    </span>
  );
}

/** The bar at the top of each screen of the chat. */
export function Bar({ onBack, backOnPhone = false, children, end }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
      {onBack && <Button type="button" variant="ghost" size="icon" className={`-ml-1 h-9 w-9 shrink-0 ${backOnPhone ? "md:hidden" : ""}`} onClick={onBack} aria-label="Back"><ArrowLeft className="h-5 w-5" /></Button>}
      <div className="min-w-0 flex-1">{children}</div>
      {end}
    </div>
  );
}

export const Wait = ({ rows = 5 }) => (
  <div className="space-y-3 p-3" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />)}</div>
);
export const Nothing = ({ children }) => <p className="px-6 py-10 text-center text-sm text-muted-foreground">{children}</p>;
export const Problem = ({ error, retry }) => (
  <div className="px-6 py-10 text-center text-sm text-muted-foreground">
    <p>{error.message}</p>
    {error.status !== 403 && retry && <button type="button" className="mt-2 font-medium text-foreground underline" onClick={retry}>Try again</button>}
  </div>
);

export function Find({ value, onChange, label, autoFocus = false }) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} autoFocus={autoFocus} className="h-10 pl-9 text-base md:text-sm" />
    </div>
  );
}

/** What was typed, a moment after typing stops. */
export function useSettled(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** The colleagues, to pick one (onPick) or several (picked + onToggle). `hide`: ids left out. */
export function People({ hide = [], picked, onToggle, onPick, busy }) {
  const { data, error, mutate } = useSWR(`${LIST}/people`, get, { revalidateOnFocus: false });
  const [q, setQ] = useState("");
  if (error && !data) return <Problem error={error} retry={() => mutate()} />;
  if (!data) return <Wait />;
  const list = data.people.filter((p) => !hide.includes(p.id) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="p-3"><Find value={q} onChange={setQ} label="Find a colleague" /></div>
      <ul className="min-h-0 flex-1 overflow-y-auto pb-3">
        {list.map((p) => {
          const on = picked?.includes(p.id);
          return (
            <li key={p.id}>
              <button type="button" disabled={busy} role={picked ? "checkbox" : undefined} aria-checked={picked ? on : undefined} onClick={() => (picked ? onToggle(p.id) : onPick(p))} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted disabled:opacity-60">
                <Face id={p.id} name={p.name} online={p.online} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span>{(p.rep || p.online) && <span className="block text-xs text-muted-foreground">{[p.rep && "Sales rep", p.online && "Online"].filter(Boolean).join(" · ")}</span>}</span>
                {picked && <span className={`flex h-5 w-5 items-center justify-center rounded border ${on ? "border-primary bg-primary text-primary-foreground" : ""}`}>{on && <Check className="h-3.5 w-3.5" />}</span>}
              </button>
            </li>
          );
        })}
        {!list.length && <Nothing>{data.people.length > hide.length ? "Nobody by that name." : "There are no other active users in this business yet."}</Nothing>}
      </ul>
    </div>
  );
}

/** A photo or a PDF in a message. The link is asked for when it's shown, and ends after 10 minutes. */
export function FileBox({ messageId, n, file }) {
  const photo = file.type.startsWith("image/") && !/hei[cf]/.test(file.type), at = `${LIST}/messages/${messageId}/files/${n}`;
  const { data, error } = useSWR(photo ? at : null, get, { revalidateOnFocus: false, revalidateIfStale: false, dedupingInterval: 8 * 60_000 });
  const [broken, setBroken] = useState(false);
  const open = async () => {
    const tab = window.open("", "_blank"); // opened with the click, so it isn't blocked
    try {
      const { url } = await get(at);
      if (tab) { tab.opener = null; tab.location.href = url; } else window.location.href = url;
    } catch (e) { tab?.close(); toastError(e); }
  };
  if (photo && !error && !broken) {
    return (
      <button type="button" onClick={open} className="block overflow-hidden rounded-lg" aria-label={`Open ${file.name}`}>
        {data ? (
           
          <img src={data.url} alt={file.name} onError={() => setBroken(true)} className="max-h-60 min-h-16 w-auto max-w-full bg-muted object-cover" />
        ) : <span className="block h-40 w-52 max-w-full animate-pulse bg-muted" />}
      </button>
    );
  }
  return (
    <button type="button" onClick={open} className="flex w-full min-w-0 items-center gap-2 rounded-lg border border-current/20 px-3 py-2 text-left text-sm">
      <FileText className="h-5 w-5 shrink-0" /><span className="min-w-0"><span className="block truncate font-medium">{file.name}</span><span className="block text-xs opacity-75">{sizeOf(file.size)}</span></span>
    </button>
  );
}

const read = (blob) => new Promise((done, bad) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = bad; r.readAsDataURL(blob); });
/** A chosen file ready to send: big photos are made smaller first, to save data. */
export async function prepare(file) {
  if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size > 500_000) {
    try {
      const pic = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(pic.width, pic.height)), c = document.createElement("canvas");
      c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height);
      const small = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
      if (small && small.size < file.size) return { name: file.name.replace(/\.\w+$/, "") + ".jpg", type: "image/jpeg", size: small.size, data: await read(small) };
    } catch { /* sent as it is */ }
  }
  return { name: file.name, type: file.type, size: file.size, data: await read(file) };
}

/** Closes a small menu when the click is outside it, or on Escape. */
export function useOutside(open, close) {
  const ref = useRef(null), fn = useRef(close);
  useEffect(() => { fn.current = close; });
  useEffect(() => {
    if (!open) return undefined;
    const click = (e) => { if (!ref.current?.contains(e.target)) fn.current(); }, key = (e) => { if (e.key === "Escape") { e.stopPropagation(); fn.current(); } };
    document.addEventListener("pointerdown", click); document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", click); document.removeEventListener("keydown", key, true); };
  }, [open]);
  return ref;
}
