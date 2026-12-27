"use client";

// The comments of one sales bill, or one vendor bill with `vendor` (backend: controllers/billComments.js,
// /api/Bill/:id/comments, /api/PurchaseOrder/:id/comments), and the @ list used while writing one.
// Drawn by BillComments.js (ERP) and SalesPortal/_ui/BillComments.js.

import { Fragment, useRef, useState } from "react";
import useSWR from "swr";
import api from "@/lib/api";
import { confirm, toastError } from "@/lib/feedback";

export const MAX = 1000;
const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || r.error || "Could not load the comments");
  return r.data;
};
export const when = (at) => {
  const d = new Date(at || "");
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};

export function useBillComments(billId, vendor = false) {
  const at = billId ? `/api/${vendor ? "PurchaseOrder" : "Bill"}/${billId}/comments` : null;
  const { data, error, mutate } = useSWR(at, fetcher, { revalidateOnFocus: true, refreshInterval: 60_000 });
  const [text, setText] = useState(""), [busy, setBusy] = useState(""), [picked, setPicked] = useState([]);

  const save = async (what, send) => {
    if (busy) return false;
    setBusy(what);
    try {
      const r = await send();
      if (!r.ok) throw new Error(r.data?.error || r.error || "That didn't work. Please try again.");
      mutate(r.data, { revalidate: false });
      return true;
    } catch (err) {
      toastError(err);
      return false;
    } finally {
      setBusy("");
    }
  };
  const add = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    const mentions = picked.filter((p) => text.includes(`@${p.name}`)).map((p) => p.id);
    if (await save("add", () => api.post(at, { text, mentions }))) {
      setText("");
      setPicked([]);
    }
  };
  const remove = async (c) => {
    if (await confirm({ title: "Remove this comment?", text: c.text.slice(0, 120), icon: "warning" })) await save(c.id, () => api.del(`${at}/${c.id}`));
  };
  return { at, data, error, retry: () => mutate(), list: data?.comments || [], text, setText, pick: (p) => setPicked((l) => [...l.filter((x) => x.id !== p.id), p]), busy, add, remove };
}

/** The comment's text, with the people named in it in bold. */
export function CommentText({ comment, className = "font-semibold" }) {
  const names = [...(comment.mentions || [])].sort((a, b) => b.length - a.length).map((n) => `@${n}`);
  if (!names.length) return comment.text;
  const parts = comment.text.split(new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`));
  return parts.map((t, i) => (names.includes(t) ? <span key={i} className={className}>{t}</span> : <Fragment key={i}>{t}</Fragment>));
}

/** The writing box: typing @ lists the colleagues who can be named. `as` is the textarea to draw. */
export function MentionBox({ as: Box, at, value, onChange, onPick, listClass, activeClass, mutedClass, ...props }) {
  const ref = useRef(null);
  const [query, setQuery] = useState(null), [active, setActive] = useState(0);
  // the people are fetched at the first @, not with every bill
  const { data, error } = useSWR(query !== null ? `${at}/people` : null, fetcher, { revalidateOnFocus: false });
  const q = (query || "").toLowerCase();
  const found = query === null ? [] : (data?.people || []).filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
  const current = Math.min(active, Math.max(0, found.length - 1));

  // what follows the last @ before the cursor: a first name, or a first and a last name
  const look = (el) => {
    const m = /(?:^|\s)@([^\s@]*(?: [^\s@]*)?)$/.exec(el.value.slice(0, el.selectionStart));
    setQuery(m ? m[1] : null);
    setActive(0);
  };
  const choose = (p) => {
    const el = ref.current, end = el.selectionStart, start = value.slice(0, end).lastIndexOf("@");
    const next = `${value.slice(0, start)}@${p.name} ${value.slice(end)}`.slice(0, MAX);
    onChange(next);
    onPick(p);
    setQuery(null);
    const pos = start + p.name.length + 2;
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(pos, pos); });
  };
  const keys = (e) => {
    if (!found.length) return;
    if (e.key === "ArrowDown") setActive((current + 1) % found.length);
    else if (e.key === "ArrowUp") setActive((current + found.length - 1) % found.length);
    else if (e.key === "Enter" || e.key === "Tab") choose(found[current]);
    else if (e.key === "Escape") setQuery(null);
    else return;
    e.preventDefault();
  };

  return (
    <div>
      <Box
        ref={ref} aria-label="Write a comment" placeholder="Write a comment. Type @ to mention someone" rows={2} maxLength={MAX} value={value}
        onChange={(e) => { onChange(e.target.value); look(e.target); }} onKeyDown={keys} onBlur={() => setQuery(null)} {...props}
      />
      {query !== null && (found.length > 0 || (!data && !error)) && (
        <ul role="listbox" aria-label="People you can mention" className={`mt-1 ${listClass}`}>
          {!data && <li className={`px-3 py-2 ${mutedClass}`}>Loading…</li>}
          {found.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === current}>
              {/* mouse down, not click: the box must not lose the cursor first */}
              <button type="button" tabIndex={-1} onMouseDown={(e) => { e.preventDefault(); choose(p); }} className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left ${i === current ? activeClass : ""}`}>
                <span className="truncate">{p.name}</span>
                {p.rep && <span className={`shrink-0 text-xs ${mutedClass}`}>Sales rep</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
