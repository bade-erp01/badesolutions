"use client";

// The work on one reconciliation: what is left at the bank (match it or record it), what is matched,
// what BADE has and the bank doesn't yet, how the two balances agree, and the sign-off.

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Download, Link2, Loader2, MoreHorizontal, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { day, downloadPdf, naira, send } from "./shared";
import { Labelled, Note } from "./Upload";

const KIND = { "bank-charges": "Bank charges", interest: "Interest received", customer: "Customer payment", suspense: "Unexplained" };
const selectClass = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const tone = (n) => (n < 0 ? "text-red-600" : "text-green-700");
const total = (list) => Math.round(list.reduce((s, x) => s + x.net, 0) * 100) / 100;
const PAGE = 100;

export default function Work({ id, onBack }) {
  const [rec, setRec] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState([]); // the bank's lines chosen
  const [dialog, setDialog] = useState(null); // { kind, ... }
  const url = `/api/bank-reconciliations/${id}`;

  const load = useCallback(async () => {
    const r = await api.get(url);
    if (r.ok) setRec(r.data);
    setError(r.ok ? "" : r.error);
  }, [url]);
  useEffect(() => { load(); }, [load]);

  const act = async (action, body, said) => {
    setBusy(true);
    const out = await send(`${url}/${action}`, body);
    await load();
    setBusy(false);
    if (!out) return null;
    setPicked([]);
    setDialog(null);
    if (out.failed?.length) ErrorMessage(`${out.failed.length} not recorded: ${out.failed[0].error}`);
    else if (said) SuccessToast(typeof said === "function" ? said(out) : said);
    if (out.journalsWaiting) ErrorMessage("The bank account was updated, but the entry in the books is waiting. The CFO can post it under Journal Entries.");
    return out;
  };

  if (error && !rec) return <div className="p-4 text-sm"><p className="text-red-600">{error}</p><Button variant="outline" size="sm" className="mt-3" onClick={onBack}>Back</Button></div>;
  if (!rec) return <Loader2 className="m-10 h-5 w-5 animate-spin" />;

  const signed = rec.status === "signed";
  const left = rec.lines.filter((l) => !l.match);
  const chosen = left.filter((l) => picked.includes(l.n));
  const guessed = left.filter((l) => l.kind && !l.busy && !l.suggestions.length);
  const s = rec.summary;
  const gapOnly = !signed && !left.length && Math.abs(s.difference) >= 0.01;

  return (
    <div className="space-y-5 p-1 pb-24">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> All reconciliations
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">{rec.account.NAME}</h1>
          <p className="text-sm text-muted-foreground">{day(rec.from)} to {day(rec.to)}{rec.fileName ? ` · ${rec.fileName}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!signed && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => act("rematch", {}, (o) => (o.matched ? `${o.matched} more matched` : "Nothing new to match"))}>
              <RefreshCw className="mr-1 h-4 w-4" /> Match again
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => downloadPdf(id, `Reconciliation ${rec.account.NAME} ${rec.to}`)}>
            <Download className="mr-1 h-4 w-4" /> PDF
          </Button>
          {!signed && rec.canSign && (
            <Button size="sm" disabled={busy || rec.problems.length > 0} onClick={() => setDialog({ kind: "sign" })}>Sign off</Button>
          )}
          {(!signed || (rec.latest && rec.canSign)) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="sm" variant="ghost" aria-label="More"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {signed
                  ? <DropdownMenuItem onSelect={() => setDialog({ kind: "reopen" })}>Reopen</DropdownMenuItem>
                  : <DropdownMenuItem className="text-red-600" onSelect={() => setDialog({ kind: "remove" })}>Remove this statement</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {signed && (
        <p className="flex gap-2 rounded-md bg-green-50 p-3 text-sm text-green-900 dark:bg-green-950 dark:text-green-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Signed off by {rec.signedBy.name} on {day(rec.signedAt)}. It is locked.</span>
        </p>
      )}
      {rec.changedSince !== 0 && <Note>Something dated in this period changed on BADE after it was signed off: the two sides now differ by {naira(rec.changedSince)}.</Note>}

      <Agreement rec={rec} />
      {!signed && rec.problems.length === 0 && (
        <p className="text-sm font-medium text-green-700">Both sides agree. {rec.canSign ? "You can sign it off." : "The CFO or an administrator can sign it off."}</p>
      )}
      {gapOnly && (
        <Note>
          Every line is dealt with, and {naira(s.difference)} remains.{" "}
          {rec.first ? "On a first reconciliation this is usually a difference from before the statement began." : "Look for something removed or entered twice on BADE since the last reconciliation."}{" "}
          {rec.canSign ? <button type="button" className="font-medium underline" onClick={() => setDialog({ kind: "gap" })}>Settle the difference</button> : "The CFO can settle it."}
        </Note>
      )}

      <Tabs defaultValue={left.length ? "left" : "matched"}>
        <TabsList className="grid w-full grid-cols-1 group-data-[orientation=horizontal]/tabs:h-auto sm:inline-flex sm:w-fit">
          <TabsTrigger value="left">Left to do ({left.length})</TabsTrigger>
          <TabsTrigger value="matched">Matched ({rec.lines.length - left.length})</TabsTrigger>
          <TabsTrigger value="outstanding">Not yet at the bank ({rec.outstanding.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="left" className="space-y-3">
          {guessed.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-blue-50 p-3 text-sm dark:bg-blue-950">
              <span>{guessed.length} line{guessed.length === 1 ? " looks" : "s look"} like bank charges or interest: {naira(total(guessed))}.</span>
              <Button size="sm" onClick={() => setDialog({ kind: "record", items: guessed.map((l) => ({ line: l, kind: l.kind })) })}>Check and record</Button>
            </div>
          )}
          {left.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Every line of the statement is dealt with.</p>}
          <Paged items={left} render={(l) => (
            <div key={l.n} className="space-y-2 p-3">
              <div className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4" aria-label={`Choose ${l.text}`} checked={picked.includes(l.n)} disabled={l.busy}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, l.n] : p.filter((n) => n !== l.n)))} />
                <Row date={l.date} text={l.text || l.ref || "No description"} net={l.net} tag={l.busy ? "Being recorded" : KIND[l.kind]} />
              </div>
              {l.suggestions.map((g) => (
                <div key={g.ids.join()} className="ml-7 flex flex-wrap items-center justify-between gap-2 rounded bg-muted/50 px-2 py-1.5 text-xs">
                  <span className="min-w-0">
                    <b>{g.why}:</b> {g.entries.map((e) => `${e.ref || "No reference"} ${e.who || e.remarks} (${day(e.date)}${g.entries.length > 1 ? `, ${naira(e.net)}` : ""})`).join(" + ")}
                  </span>
                  <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => act("match", { lines: [l.n], entries: g.ids }, "Matched")}>Match</Button>
                </div>
              ))}
            </div>
          )} />
        </TabsContent>

        <TabsContent value="matched">
          <Paged items={rec.matches} render={(m) => {
            const lines = m.lines.map((n) => rec.lines[n]);
            return (
              <div key={m.id} className="grid gap-2 p-3 text-sm sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <div className="space-y-1">{lines.slice(0, 6).map((l) => <Row key={l.n} date={l.date} text={l.text} net={l.net} />)}{lines.length > 6 && <p className="text-xs text-muted-foreground">and {lines.length - 6} more</p>}</div>
                <div className="border-l-2 pl-3 text-xs">
                  {m.how === "recorded" ? <p><b>{KIND[m.kind]}</b>, recorded by {m.by.name}</p>
                    : m.entries.map((e) => <p key={e.id}>{e.missing ? "This entry is no longer on BADE" : `${e.ref} ${e.who || e.remarks} · ${day(e.date)}`}</p>)}
                  {m.how === "manual" && <p className="text-muted-foreground">Matched by {m.by.name}</p>}
                </div>
                {!signed && (m.how === "recorded"
                  ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => setDialog({ kind: "undo", match: m, lines })}>Undo</Button>
                  : <Button size="sm" variant="ghost" disabled={busy} onClick={() => act("unmatch", { matchId: m.id }, "Taken apart")}>Unmatch</Button>)}
              </div>
            );
          }} empty="Nothing matched yet." />
        </TabsContent>

        <TabsContent value="outstanding">
          <p className="mb-2 text-xs text-muted-foreground">These are on BADE, but not on the bank&apos;s statement up to {day(rec.to)}. Some will arrive later, such as a cheque. One that never arrives was entered wrongly, or twice.</p>
          <Paged items={rec.outstanding} empty="Nothing: the bank has everything BADE has."
            render={(e) => <div key={e.id} className="p-3 text-sm"><Row date={e.date} text={[e.ref, e.who || e.remarks].filter(Boolean).join(" · ")} net={e.net} /></div>} />
        </TabsContent>
      </Tabs>

      {!signed && chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-3 border-t bg-background p-3 text-sm shadow-lg max-md:bottom-16">
          <span><b>{chosen.length}</b> chosen, {naira(total(chosen))}</span>
          <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "match", lines: chosen })}><Link2 className="mr-1 h-4 w-4" /> Find on BADE</Button>
          <Button size="sm" onClick={() => setDialog({ kind: "record", items: chosen.map((l) => ({ line: l, kind: l.kind || "" })) })}>Record</Button>
          <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear</Button>
        </div>
      )}

      {dialog?.kind === "match" && <MatchDialog lines={dialog.lines} free={rec.free} busy={busy} onClose={() => setDialog(null)} onMatch={(entries) => act("match", { lines: dialog.lines.map((l) => l.n), entries }, "Matched")} />}
      {dialog?.kind === "record" && <RecordDialog start={dialog.items} busy={busy} onClose={() => setDialog(null)} onRecord={(items) => act("record", { items }, "Recorded")} />}
      {dialog?.kind === "undo" && (
        <Ask title="Undo this entry?" action="Undo" busy={busy} onClose={() => setDialog(null)} onYes={() => act("undo", { matchId: dialog.match.id }, "Undone")}>
          {KIND[dialog.match.kind]} of {naira(total(dialog.lines))} is reversed on the bank account and in the books{dialog.match.kind === "customer" ? ", and the customer owes it again" : ""}.
        </Ask>
      )}
      {dialog?.kind === "sign" && (
        <Ask title="Sign off this reconciliation?" action="Sign off" busy={busy} onClose={() => setDialog(null)} onYes={() => act("sign", {}, "Signed off")}>
          You confirm that {rec.account.NAME} agrees with the bank at {naira(rec.closing)} on {day(rec.to)}. {rec.outstanding.length > 0 && `${rec.outstanding.length} ${rec.outstanding.length === 1 ? "entry on BADE is" : "entries on BADE are"} not at the bank yet (${naira(s.outstanding)}): check before you sign.`} It is locked afterwards.
        </Ask>
      )}
      {dialog?.kind === "reopen" && (
        <Ask title="Reopen this reconciliation?" action="Reopen" busy={busy} reason="Why is it being reopened?" onClose={() => setDialog(null)} onYes={(reason) => act("reopen", { reason }, "Reopened")}>The reason is kept with it.</Ask>
      )}
      {dialog?.kind === "remove" && (
        <Ask title="Remove this statement?" action="Remove" busy={busy} onClose={() => setDialog(null)}
          onYes={async () => { setBusy(true); const out = await send(url, undefined, "delete"); setBusy(false); if (out) onBack(); }}>
          The uploaded lines and the matching are removed. Nothing on the bank account changes.
        </Ask>
      )}
      {dialog?.kind === "gap" && <GapDialog amount={s.difference} from={rec.from} busy={busy} onClose={() => setDialog(null)} onYes={(b) => act("gap", b, "Settled")} />}
    </div>
  );
}

function Agreement({ rec }) {
  const s = rec.summary;
  const rows = [
    [`BADE's balance on ${day(rec.to)}`, s.badeAt],
    s.late && ["Entries and reversals BADE dates later", s.late],
    [`Leaving out what is not yet at the bank (${s.outstandingCount})`, -s.outstanding],
    [`Including what is not yet on BADE (${s.bankOnlyCount})`, s.bankOnly],
    ["The bank should show", s.expected, true],
    ["The bank shows", s.closing, true],
  ].filter(Boolean);
  const ok = Math.abs(s.difference) < 0.01;
  return (
    <div className="rounded-lg border p-4 text-sm">
      {rows.map(([label, n, bold], i) => (
        <div key={label} className={`flex justify-between gap-3 py-1 ${bold ? "border-t font-medium" : ""}`}><span>{label}</span><span className="tabular-nums">{!bold && i > 0 && n > 0 ? "+" : ""}{naira(n || 0)}</span></div>
      ))}
      <div className={`mt-1 flex justify-between gap-3 rounded px-2 py-2 font-semibold ${ok ? "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-100" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-100"}`}>
        <span>Difference</span><span className="tabular-nums">{naira(s.difference)}</span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{s.matchedCount} of the bank&apos;s {s.lineCount} lines dealt with.</p>
    </div>
  );
}

function Row({ date, text, net, tag }) {
  return (
    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
      <span className="min-w-0 break-words"><span className="text-xs text-muted-foreground">{day(date)}</span> {tag && <Badge variant="outline" className="text-[10px]">{tag}</Badge>}<br />{text}</span>
      <span className={`shrink-0 tabular-nums ${tone(net)}`}>{naira(net)}</span>
    </div>
  );
}

function Paged({ items, render, empty }) {
  const [n, setN] = useState(PAGE);
  if (!items.length) return empty ? <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p> : null;
  return (
    <>
      <div className="divide-y rounded-lg border">{items.slice(0, n).map(render)}</div>
      {items.length > n && <Button variant="outline" size="sm" className="mt-3" onClick={() => setN(n + PAGE)}>Show more ({items.length - n})</Button>}
    </>
  );
}

function Shell({ title, onClose, children, footer }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto text-sm">{children}</div>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Ask({ title, action, children, reason, busy, onClose, onYes }) {
  const [text, setText] = useState("");
  return (
    <Shell title={title} onClose={onClose} footer={<>
      <Button variant="outline" onClick={onClose}>Cancel</Button>
      <Button disabled={busy || (Boolean(reason) && text.trim().length < 5)} onClick={() => onYes(text.trim())}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{action}</Button>
    </>}>
      <p>{children}</p>
      {reason && <Labelled label={reason}><Input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></Labelled>}
    </Shell>
  );
}

function MatchDialog({ lines, free, busy, onClose, onMatch }) {
  const [q, setQ] = useState("");
  const [ids, setIds] = useState([]);
  const want = total(lines);
  const got = total(free.filter((e) => ids.includes(e.id)));
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase().replace(/,/g, "");
    return free
      .filter((e) => !w || `${e.ref} ${e.who} ${e.remarks} ${Math.abs(e.net)} ${day(e.date)}`.toLowerCase().includes(w))
      .sort((a, b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id)) || Number(Math.sign(b.net) === Math.sign(want)) - Number(Math.sign(a.net) === Math.sign(want)) || Math.abs(Math.abs(a.net) - Math.abs(want)) - Math.abs(Math.abs(b.net) - Math.abs(want)))
      .slice(0, 80);
  }, [q, free, ids, want]);
  const same = ids.length > 0 && Math.abs(want - got) < 0.01;
  return (
    <Shell title="Find these on BADE" onClose={onClose} footer={<>
      <span className={`mr-auto text-sm ${same ? "text-green-700" : ""}`}>Bank {naira(want)} · chosen {naira(got)}</span>
      <Button variant="outline" onClick={onClose}>Cancel</Button>
      <Button disabled={!same || busy} onClick={() => onMatch(ids)}>Match</Button>
    </>}>
      <div className="rounded bg-muted/50 p-2">{lines.slice(0, 5).map((l) => <Row key={l.n} date={l.date} text={l.text} net={l.net} />)}{lines.length > 5 && `and ${lines.length - 5} more`}</div>
      <Input placeholder="Search a name, reference or amount" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="divide-y rounded border">
        {shown.map((e) => (
          <label key={e.id} className="flex cursor-pointer items-start gap-3 p-2">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={ids.includes(e.id)} onChange={(x) => setIds((p) => (x.target.checked ? [...p, e.id] : p.filter((i) => i !== e.id)))} />
            <Row date={e.date} text={[e.ref, e.who || e.remarks].filter(Boolean).join(" · ")} net={e.net} />
          </label>
        ))}
        {!shown.length && <p className="p-4 text-center text-muted-foreground">Nothing found. If it isn&apos;t on BADE, record it instead.</p>}
      </div>
    </Shell>
  );
}

function RecordDialog({ start, busy, onClose, onRecord }) {
  const [items, setItems] = useState(start.map((x) => ({ ...x, on: true, customer: null, note: "" })));
  const set = (i, part) => setItems((p) => p.map((x, k) => (k === i ? { ...x, ...part } : x)));
  const on = items.filter((x) => x.on);
  const ready = on.length > 0 && on.every((x) => x.kind && (x.kind !== "customer" || x.customer));
  return (
    <Shell title="Record on BADE" onClose={onClose} footer={<>
      <span className="mr-auto text-sm">{on.length} line{on.length === 1 ? "" : "s"}, {naira(total(on.map((x) => x.line)))}</span>
      <Button variant="outline" onClick={onClose}>Cancel</Button>
      <Button disabled={!ready || busy} onClick={() => onRecord(on.map((x) => ({ n: x.line.n, kind: x.kind, ...(x.customer ? { customerId: x.customer.id } : {}), note: x.note })))}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Record</Button>
    </>}>
      <p className="text-xs text-muted-foreground">This changes the bank account&apos;s balance on BADE and the books. Charges and interest are added up into one entry a month. Before recording, make sure a line isn&apos;t already on BADE under another date or amount.</p>
      <div className="divide-y rounded border">
        {items.map((x, i) => (
          <div key={x.line.n} className={`space-y-2 p-2 ${x.on ? "" : "opacity-50"}`}>
            <div className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={x.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label={`Record ${x.line.text}`} />
              <Row date={x.line.date} text={x.line.text} net={x.line.net} />
            </div>
            {x.on && (
              <div className="ml-7 grid gap-2 sm:grid-cols-2">
                <select className={selectClass} value={x.kind} aria-label="What is it?" onChange={(e) => set(i, { kind: e.target.value, customer: null })}>
                  <option value="">What is it?</option>
                  <option value="bank-charges">{x.line.net > 0 ? "Bank charges returned" : "Bank charges"}</option>
                  {x.line.net > 0 && <option value="interest">Interest received</option>}
                  {x.line.net > 0 && <option value="customer">A customer&apos;s payment</option>}
                  <option value="suspense">Unexplained, to be investigated</option>
                </select>
                {x.kind === "customer" && <CustomerPicker value={x.customer} onChange={(customer) => set(i, { customer })} />}
                {x.kind === "suspense" && <Input placeholder="Note (optional)" maxLength={200} value={x.note} onChange={(e) => set(i, { note: e.target.value })} />}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">An expense, a vendor payment, a salary or a transfer: enter it on its own page first, then click <b>Match again</b>.</p>
    </Shell>
  );
}

function CustomerPicker({ value, onChange }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return undefined; }
    const t = setTimeout(async () => { const r = await api.get(`/api/bank-reconciliations/customers?q=${encodeURIComponent(q.trim())}`); if (r.ok) setFound(r.data); }, 300);
    return () => clearTimeout(t);
  }, [q]);
  if (value) return <button type="button" className="h-9 truncate rounded-md border px-2 text-left" onClick={() => onChange(null)}>{value.name} <span className="text-xs text-blue-600">change</span></button>;
  return (
    <div>
      <Input placeholder="Customer's name" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length > 0 && (
        <div className="mt-1 max-h-40 overflow-y-auto rounded border">
          {found.map((c) => <button key={c.id} type="button" className="block w-full px-2 py-1.5 text-left text-xs hover:bg-muted" onClick={() => onChange(c)}>{c.name} · {c.debt >= 0 ? `owes ${naira(c.debt)}` : `has ${naira(-c.debt)} credit`}</button>)}
        </div>
      )}
    </div>
  );
}

function GapDialog({ amount, from, busy, onClose, onYes }) {
  const [f, setF] = useState({ reason: "", note: "" });
  return (
    <Shell title="Settle the difference" onClose={onClose} footer={<>
      <Button variant="outline" onClick={onClose}>Cancel</Button>
      <Button disabled={busy || !f.reason || f.note.trim().length < 5} onClick={() => onYes(f)}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Post {naira(amount)}</Button>
    </>}>
      <p>BADE&apos;s balance changes by {naira(amount)}, dated the day before {day(from)}, so it agrees with the bank from there on.</p>
      <Labelled label="Where does it go?">
        <select className={selectClass} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
          <option value="">Choose</option>
          <option value="suspense">Suspense: not explained yet, to be investigated</option>
          <option value="opening">Opening Balance Equity: from before the business used BADE</option>
        </select>
      </Labelled>
      <Labelled label="Explain it (kept for the auditor)"><Input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Labelled>
      <p className="text-xs text-muted-foreground">It is never posted as bank charges: a large cost that didn&apos;t happen would make the profit wrong.</p>
    </Shell>
  );
}
