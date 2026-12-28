"use client";

// One request. The person who asked: cancel, confirm receipt. The storekeeper: hand over, decline, take back.
//   GET /api/facilities/requests/:id · POST …/cancel | decline | confirm | hand-over | return

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { askFor, confirm, toastSuccess } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Stepper } from "./NewRequest";
import { STATUS, addDays, fmtDay, fmtWhen, pcs, selectCls, statusLabel, todayLagos, useSend } from "./shared";

const small = `${selectCls} h-9`;

function progress(l) {
  const parts = [];
  if (l.issued) parts.push(l.issued < l.asked ? `${l.issued} of ${l.asked} given` : `${pcs(l.issued)} given`);
  if (l.returned) parts.push(`${l.returned} returned`);
  if (l.damaged) parts.push(`${l.damaged} damaged`);
  if (l.lost) parts.push(`${l.lost} lost`);
  return parts.join(" · ") || `${pcs(l.asked)} asked for`;
}

function Lines({ r }) {
  return (
    <ul className="divide-y rounded-xl border">
      {r.lines.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm font-medium">{l.name}</span>
            <span className="block text-xs text-muted-foreground">{progress(l)}</span>
          </span>
          {l.out > 0 && <Badge variant={l.late ? "destructive" : "outline"} className="shrink-0">{l.out} out{l.dueOn ? ` · ${l.late ? "was due" : "due"} ${fmtDay(l.dueOn)}` : ""}</Badge>}
        </li>
      ))}
    </ul>
  );
}

/** Storekeeper: how many of each, used up or to come back, and when. */
function HandOver({ r, busy, onSend, onDecline }) {
  const left = r.lines.filter((l) => l.asked > l.issued);
  const [rows, setRows] = useState(() => Object.fromEntries(left.map((l) => [l.id, { pieces: Math.min(l.asked - l.issued, l.available || 0), nature: l.nature, dueOn: l.dueOn && l.dueOn >= todayLagos() ? l.dueOn : addDays(l.days || 7) }])));
  const put = (id, v) => setRows((x) => ({ ...x, [id]: { ...x[id], ...v } }));
  const given = left.filter((l) => rows[l.id]?.pieces > 0);
  const short = left.some((l) => (rows[l.id]?.pieces || 0) < l.asked - l.issued);
  const go = (finish) => onSend({ finish, lines: given.map((l) => ({ id: l.id, pieces: rows[l.id].pieces, nature: rows[l.id].nature, ...(rows[l.id].nature === "returnable" ? { dueOn: rows[l.id].dueOn } : {}) })) });
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Hand over</h3>
      <ul className="divide-y rounded-xl border">
        {left.map((l) => {
          const v = rows[l.id];
          const most = Math.min(l.asked - l.issued, l.available || 0);
          return (
            <li key={l.id} className="space-y-2 px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{l.name}</span>
                  <span className={`block text-xs ${l.available < l.asked - l.issued ? "text-destructive" : "text-muted-foreground"}`}>{l.issued ? `${l.asked - l.issued} left of ${l.asked}` : `${l.asked} asked`} · {l.available.toLocaleString("en-NG")} in store</span>
                </span>
                <Stepper label={l.name} value={v.pieces} max={most} onChange={(n) => put(l.id, { pieces: n })} />
              </div>
              <div className="flex flex-wrap gap-2">
                <select aria-label={`${l.name}: used up or comes back`} className={`${small} w-auto!`} value={v.nature} disabled={l.issued > 0} onChange={(e) => put(l.id, { nature: e.target.value })}>
                  <option value="consumed">Used up</option>
                  <option value="returnable">Must come back</option>
                </select>
                {v.nature === "returnable" && <Input type="date" aria-label={`${l.name}: bring back by`} className="h-9 w-auto" min={todayLagos()} value={v.dueOn} onChange={(e) => put(l.id, { dueOn: e.target.value })} />}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button className="max-sm:h-11" disabled={Boolean(busy) || !given.length} onClick={() => go(false)}>{busy === "give" && <Loader2 className="h-4 w-4 animate-spin" />}{short && given.length ? "Hand over, rest later" : "Hand over"}</Button>
        {short && <Button className="max-sm:h-11" variant="outline" disabled={Boolean(busy) || !given.length} onClick={() => go(true)}>Hand over, no more to follow</Button>}
        {r.status === "pending" && <Button className="max-sm:h-11" variant="ghost" disabled={Boolean(busy)} onClick={onDecline}>Decline</Button>}
      </div>
    </section>
  );
}

/** Storekeeper: what came back, in what condition. */
function TakeBack({ r, busy, onSend }) {
  const open = r.lines.filter((l) => (l.nature === "returnable" ? l.out > 0 : l.issued - l.returned > 0));
  const [rows, setRows] = useState({});
  const put = (id, k, n) => setRows((x) => ({ ...x, [id]: { ...x[id], [k]: n } }));
  if (!open.length) return null;
  const lines = open.flatMap((l) => ["good", "damaged", "lost"].filter((c) => rows[l.id]?.[c] > 0).map((condition) => ({ id: l.id, pieces: rows[l.id][condition], condition })));
  const bad = lines.some((l) => l.condition !== "good");
  const send = async () => {
    if (bad && !(await confirm({ title: "Record damaged or lost items?", text: "They won't go back into stock, and their cost is recorded as a loss.", confirmText: "Record" }))) return;
    onSend({ lines });
  };
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Take back</h3>
      <ul className="divide-y rounded-xl border">
        {open.map((l) => {
          const v = rows[l.id] || {};
          const still = l.nature === "returnable" ? l.out : l.issued - l.returned;
          const free = still - (v.good || 0) - (v.damaged || 0) - (v.lost || 0);
          return (
            <li key={l.id} className="space-y-2 px-3 py-3">
              <p className="text-sm font-medium">{l.name} <span className="font-normal text-muted-foreground">{l.nature === "returnable" ? `· ${still} out` : `· ${still} given, unused ones can come back`}</span></p>
              {(l.nature === "returnable" ? [["good", "Good"], ["damaged", "Damaged"], ["lost", "Lost"]] : [["good", "Unused"]]).map(([c, label]) => (
                <div key={c} className="flex items-center justify-between gap-3 text-sm">
                  <span>{label}</span>
                  <Stepper label={`${l.name}, ${label.toLowerCase()}`} value={v[c]} max={(v[c] || 0) + free} onChange={(n) => put(l.id, c, n)} />
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <Button className="max-sm:h-11 max-sm:w-full" disabled={Boolean(busy) || !lines.length} onClick={send}>{busy === "back" && <Loader2 className="h-4 w-4 animate-spin" />}Record what came back</Button>
    </section>
  );
}

export default function RequestSheet({ id, onClose }) {
  const [r, setR] = useState(null);
  const [error, setError] = useState("");
  const { busy, send } = useSend();
  const load = useCallback(async () => {
    const res = await api.get(`/api/facilities/requests/${encodeURIComponent(id)}`);
    if (!res.ok) return setError(res.error || "Couldn't open this request");
    setError("");
    setR(res.data);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (name, path, body, ok) => {
    const done = await send(name, "POST", `/api/facilities/requests/${r.id}/${path}`, body);
    if (done) toastSuccess(ok);
    await load(); // after a refusal too: someone else may have dealt with it
  };
  const cancel = async () => (await confirm({ title: "Cancel this request?", confirmText: "Cancel request", cancelText: "Keep it", danger: true })) && act("cancel", "cancel", {}, "Request cancelled");
  const decline = async () => {
    const v = await askFor({ title: "Decline this request?", text: `${r.requester.name} will see the reason.`, confirmText: "Decline", danger: true, fields: [{ name: "reason", label: "Reason", type: "textarea", required: true, maxLength: 300 }] });
    if (v) act("decline", "decline", { reason: v.reason }, "Request declined");
  };
  const wrong = async () => {
    const v = await askFor({ title: "What is different?", text: "The storekeeper and the administrators are told.", confirmText: "Send", fields: [{ name: "note", label: "What you got", type: "textarea", required: true, maxLength: 300, placeholder: "I got 8 markers, not 10" }] });
    if (v) act("confirm", "confirm", { ok: false, note: v.note }, "Sent");
  };

  const active = r && ["pending", "partly"].includes(r.status);
  const given = r && r.lines.some((l) => l.issued > 0);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="block space-y-4 p-4 max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[90dvh] sm:max-w-xl sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="flex flex-wrap items-center gap-2">{r ? r.purpose : "Request"}{r && <Badge variant={STATUS[r.status]?.variant || "outline"}>{statusLabel(r)}</Badge>}</DialogTitle>
          <DialogDescription>{r ? `${r.ref} · ${r.mine ? "You" : r.requester.name}${r.requester.department ? ` (${r.requester.department})` : ""} · ${r.warehouse.name}` : "Loading…"}</DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!r && !error && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
        {r && (
          <>
            {(r.usedFor || r.neededOn || r.note) && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {r.usedFor && <><dt className="text-muted-foreground">Class or place</dt><dd>{r.usedFor}</dd></>}
                {r.neededOn && <><dt className="text-muted-foreground">Needed on</dt><dd>{fmtDay(r.neededOn)}</dd></>}
                {r.note && <><dt className="text-muted-foreground">Note</dt><dd className="whitespace-pre-wrap break-words">{r.note}</dd></>}
              </dl>
            )}
            {r.declineReason && <p className="rounded-lg border border-destructive/40 px-3 py-2 text-sm">Declined: {r.declineReason}</p>}
            <Lines r={r} />
            {r.mine && r.status === "pending" && <Button variant="outline" className="max-sm:h-11 max-sm:w-full" disabled={Boolean(busy)} onClick={cancel}>Cancel request</Button>}
            {r.mine && given && !r.received && (
              <div className="space-y-2 rounded-xl border p-3">
                <p className="text-sm font-medium">Did you get everything shown as given?</p>
                <div className="flex gap-2">
                  <Button className="max-sm:h-11 max-sm:flex-1" disabled={Boolean(busy)} onClick={() => act("confirm", "confirm", { ok: true }, "Thank you")}><Check className="h-4 w-4" />Yes</Button>
                  <Button className="max-sm:h-11 max-sm:flex-1" variant="outline" disabled={Boolean(busy)} onClick={wrong}>Something is wrong</Button>
                </div>
              </div>
            )}
            {r.received && <p className={`text-sm ${r.received.ok ? "text-muted-foreground" : "text-destructive"}`}>{r.received.ok ? `Receipt confirmed ${fmtWhen(r.received.at)}` : `Difference reported: ${r.received.note || ""}`}</p>}
            {r.canHandOver && active && <HandOver key={r.updatedAt} r={r} busy={busy} onDecline={decline} onSend={(b) => act("give", "hand-over", b, "Handed over")} />}
            {r.canHandOver && given && <TakeBack key={`back-${r.updatedAt}`} r={r} busy={busy} onSend={(b) => act("back", "return", b, "Recorded")} />}
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">History</summary>
              <ul className="mt-2 space-y-1.5">
                {r.history.map((h, i) => <li key={i}><span className="text-xs text-muted-foreground">{fmtWhen(h.at)} · {h.by}</span><br />{h.what}</li>)}
              </ul>
            </details>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
