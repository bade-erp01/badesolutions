"use client";

// One return request (backend controllers/storeReturns.js; docs/store-returns.md):
//   GET  /api/store-returns/:billId/:rid
//   POST …/approve { note } · …/decline { note }                        new requests
//   POST …/received { accepted: [{ lineId, qty, pcs }], note }          once the items are back
//        (stock back in, the customer credited, the refund sent the way they paid)
//   POST …/refund                                                       send / finish the refund again
//   POST …/refunded-by-hand { bankAccountId, method, reference }        accountants, the CFO, admins
//   POST …/assign { agentId } · GET /api/store-returns-agents            we collect it: a delivery person (Delivery app)
// Admins and staff who can return invoices answer requests. Shopper text is shown as text.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, XCircle, PackageCheck, RefreshCw, Banknote, Truck } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { useErpBase } from "@/lib/useErpBase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { naira, day, STATUS, REFUND } from "../../returnsShared";

const qtyText = (l) => [l.qty ? `${l.qty} carton${l.qty === 1 ? "" : "s"}` : "", l.pcs ? `${l.pcs} piece${l.pcs === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ") || "nothing";
const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }) : "");
const RECEIVABLE = ["approved", "collecting", "collected"];
const card = "rounded-xl border bg-card p-4 sm:p-5";

export default function StoreReturnPage() {
  const { billId, rid } = useParams();
  const base = useErpBase();
  const { user: session } = useUser();
  const me = session?.user || {};
  const canAnswer = me.isAdmin === true || me.cancelInvoice === true;
  const canByHand = me.isAdmin === true || me.isAccountant === true || me.isCFO === true;

  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [accepted, setAccepted] = useState({});
  const [banks, setBanks] = useState(null);
  const [hand, setHand] = useState({ bankAccountId: "", method: "transfer", reference: "" });
  const [agents, setAgents] = useState(null); // delivery people, or { error }
  const [agentId, setAgentId] = useState("");

  const load = useCallback(async () => {
    const r = await api.get(`/api/store-returns/${billId}/${rid}?t=${Date.now()}`);
    if (!r.ok) {
      setData({ error: r.data?.error || r.error || "Couldn't load this return request" });
      return;
    }
    setData(r.data);
    const asked = {};
    for (const l of r.data.request.lines || []) asked[l.lineId] = { qty: Number(l.qty) || 0, pcs: Number(l.pcs) || 0 };
    setAccepted(asked);
  }, [billId, rid]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (key, path, body, done) => {
    setBusy(key);
    const r = await api.post(`/api/store-returns/${billId}/${rid}/${path}`, body || {});
    setBusy("");
    if (!r.ok) return toast.error(r.data?.error || r.error || "That didn't work");
    toast.success(r.data?.message || "Done");
    setNote("");
    if (done) done();
    load();
  };

  const loadAgents = async () => {
    if (agents) return;
    const r = await api.get("/api/store-returns-agents");
    setAgents(r.ok ? r.data.items || [] : { error: r.data?.error || r.error || "Couldn't load your delivery people" });
  };

  const loadBanks = async () => {
    if (banks) return;
    const r = await api.get("/api/Bank/Accounts");
    if (r.ok && Array.isArray(r.data)) setBanks(r.data.filter((b) => !b.inactive));
    else toast.error(r.data?.error || r.error || "Couldn't load your bank accounts");
  };

  if (!data) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (data.error) return <p className="p-6 text-sm text-destructive">{data.error}</p>;
  const { bill, request: q, lines } = data;
  const s = STATUS[q.status] || { label: q.status, variant: "outline" };
  const refund = q.refund || {};
  const lineOf = (id) => lines.find((l) => l.lineId === String(id)) || {};
  const setAcc = (lineId, field, v, max) => setAccepted((a) => ({ ...a, [lineId]: { ...a[lineId], [field]: Math.max(0, Math.min(max, Math.floor(Number(v) || 0))) } }));
  const parts = refund.parts || [];
  const paystackStarted = parts.some((p) => ["requesting", "sent", "unknown", "refunded"].includes(p.status));
  const showByHand = q.status === "received" && canByHand && refund.status !== "refunded" && Number(refund.amount) > 0 && (refund.status === "due-by-hand" || !paystackStarted);
  const showAgain = q.status === "received" && ["due", "failed", "unknown", "sent", "requesting"].includes(refund.status);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <Link href={`${base}/Store-Returns`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Return requests
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Return R{q.no} · {bill.customerName || "A customer"}</h1>
          <p className="text-sm text-muted-foreground">
            Order <Link href={`${base}/Sales/Sales/${bill.id}`} className="font-medium text-primary hover:underline">{bill.billReferenceNo || bill.id}</Link>
            {" "}· total now {naira(bill.grandTotal)} · paid {naira(bill.paid)}
          </p>
        </div>
        <Badge variant={s.variant} className="text-sm">{s.label}</Badge>
      </div>

      {/* what the shopper asked */}
      <section className={card} aria-labelledby="asked">
        <h2 id="asked" className="mb-3 font-semibold">What the customer asked</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Asked on</dt><dd>{when(q.requestedAt)}</dd></div>
          <div><dt className="text-muted-foreground">Reason</dt><dd>{q.reason} <span className="text-xs text-muted-foreground">({q.reasonKind === "fault" ? "our fault" : "changed mind"})</span></dd></div>
          <div><dt className="text-muted-foreground">Getting it back</dt><dd>{q.method === "collect" ? "We collect it" : "The customer brings it back"}</dd></div>
          {q.amounts && (
            <div>
              <dt className="text-muted-foreground">Expected refund</dt>
              <dd>
                {naira(q.amounts.refund)}
                {q.amounts.deliveryRefund > 0 ? ` (includes delivery ${naira(q.amounts.deliveryRefund)})` : ""}
                {q.amounts.collectionFee > 0 ? ` (less collection ${naira(q.amounts.collectionFee)})` : ""}
              </dd>
            </div>
          )}
        </dl>
        {q.note && <p className="mt-3 whitespace-pre-line break-words rounded-md bg-muted/60 p-3 text-sm">“{q.note}”</p>}
        <ul className="mt-3 divide-y rounded-md border text-sm">
          {(q.lines || []).map((l) => (
            <li key={l.lineId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="font-medium">{l.name}</span>
              <span>{qtyText(l)} <span className="text-xs text-muted-foreground">(on the invoice now: {qtyText({ qty: lineOf(l.lineId).qtyOnInvoice, pcs: lineOf(l.lineId).pcsOnInvoice })})</span></span>
            </li>
          ))}
        </ul>
        {(q.photos || []).length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {q.photos.map((src, i) => (
              <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="block h-24 w-24 overflow-hidden rounded-md border" title={`Photo ${i + 1}`}>
                <img src={src} alt={`Customer's photo ${i + 1}`} className="h-full w-full object-cover" />
              </a>
            ))}
          </div>
        )}
        {q.staffNote && <p className="mt-3 text-sm"><span className="text-muted-foreground">Our note to the customer:</span> {q.staffNote}</p>}
      </section>

      {/* new: approve or decline */}
      {q.status === "requested" && canAnswer && (
        <section className={card} aria-labelledby="answer">
          <h2 id="answer" className="mb-2 font-semibold">Your answer</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            The customer is emailed either way. Approving tells them {q.method === "collect" ? "you'll arrange collection" : "to bring the items back"}; nothing moves in stock or the books until you mark the items received.
          </p>
          <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A note for the customer (needed to decline)" aria-label="Note for the customer" className="mb-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => act("approve", "approve", { note })} disabled={!!busy} className="gap-2">
              {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Approve
            </Button>
            <Button variant="outline" onClick={() => (note.trim().length < 3 ? toast.error("Write a short reason for the customer first") : act("decline", "decline", { note }))} disabled={!!busy} className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10">
              {busy === "decline" ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Decline
            </Button>
          </div>
        </section>
      )}

      {/* we collect it: give it to a delivery person (Delivery app), follow it */}
      {q.method === "collect" && ["approved", "collecting", "collected"].includes(q.status) && (
        <section className={card} aria-labelledby="collect">
          <h2 id="collect" className="mb-2 flex items-center gap-2 font-semibold"><Truck className="h-4 w-4" />Collection</h2>
          {(() => {
            const c = q.collection || {};
            const label = { waiting: "Not given to anyone yet", assigned: `Given to ${c.agentName}`, out: `${c.agentName} is on the way`, collected: `Collected by ${c.agentName}`, failed: `${c.agentName || "The driver"} couldn't collect it` }[c.status] || "Not given to anyone yet";
            return (
              <div className="space-y-1 text-sm">
                <p className="font-medium">{label}{c.assignedAt && c.status !== "waiting" ? ` · ${when(c.status === "collected" ? c.collectedAt : c.status === "failed" ? c.failedAt : c.assignedAt)}` : ""}</p>
                {c.status === "failed" && c.failReason && <p className="text-destructive">Reason: {c.failReason}</p>}
                {c.lastFailReason && c.status !== "failed" && <p className="text-muted-foreground">Last attempt failed: {c.lastFailReason}</p>}
                {c.proof?.note && <p className="text-muted-foreground">Driver&apos;s note: {c.proof.note}</p>}
                {c.proof?.photoUrl && (
                  <a href={c.proof.photoUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block h-24 w-24 overflow-hidden rounded-md border" title="The driver's photo">
                    <img src={c.proof.photoUrl} alt="The collected items" className="h-full w-full object-cover" />
                  </a>
                )}
              </div>
            );
          })()}
          {canAnswer && ["approved", "collecting"].includes(q.status) && q.collection?.status !== "out" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {agents?.error ? (
                <p className="text-sm text-muted-foreground">{agents.error}</p>
              ) : (
                <>
                  <select aria-label="Delivery person" value={agentId} onFocus={loadAgents} onClick={loadAgents} onChange={(e) => setAgentId(e.target.value)} className="h-9 min-w-48 rounded-md border border-input bg-background px-2 text-sm">
                    <option value="">{agents && !agents.length ? "No delivery people yet" : "Choose a delivery person"}</option>
                    {(Array.isArray(agents) ? agents : []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <Button size="sm" onClick={() => (!agentId ? toast.error("Choose a delivery person") : act("assign", "assign", { agentId }, () => setAgentId("")))} disabled={!!busy} className="gap-2">
                    {busy === "assign" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                    {q.collection?.agentId ? "Give to someone else" : "Assign"}
                  </Button>
                </>
              )}
            </div>
          )}
          {q.status !== "collected" && <p className="mt-2 text-xs text-muted-foreground">They see it in the Delivery app with the customer&apos;s address and phone. You can still mark the items received if the customer brings them in.</p>}
        </section>
      )}

      {/* approved: the items are back */}
      {RECEIVABLE.includes(q.status) && canAnswer && (
        <section className={card} aria-labelledby="receive">
          <h2 id="receive" className="mb-2 font-semibold">Items received and checked</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Enter what you accept (fewer than asked is fine). The stock goes back in, the invoice is reduced, the customer is credited, and the refund goes back the way they paid.
            Accept nothing to turn it down, with a note.
          </p>
          <ul className="mb-3 space-y-2">
            {(q.lines || []).map((l) => (
              <li key={l.lineId} className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-sm">
                <span className="min-w-40 flex-1 font-medium">{l.name}</span>
                {Number(l.qty) > 0 && (
                  <label className="flex items-center gap-2 text-xs">Cartons
                    <Input type="number" min={0} max={l.qty} value={accepted[l.lineId]?.qty ?? 0} onChange={(e) => setAcc(l.lineId, "qty", e.target.value, Number(l.qty))} className="h-8 w-20" />
                    <span className="text-muted-foreground">of {l.qty}</span>
                  </label>
                )}
                {Number(l.pcs) > 0 && (
                  <label className="flex items-center gap-2 text-xs">Pieces
                    <Input type="number" min={0} max={l.pcs} value={accepted[l.lineId]?.pcs ?? 0} onChange={(e) => setAcc(l.lineId, "pcs", e.target.value, Number(l.pcs))} className="h-8 w-20" />
                    <span className="text-muted-foreground">of {l.pcs}</span>
                  </label>
                )}
              </li>
            ))}
          </ul>
          <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="A note for the customer (needed if you accept nothing)" aria-label="Note for the customer" className="mb-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          <Button
            onClick={() => act("received", "received", { accepted: Object.entries(accepted).map(([lineId, v]) => ({ lineId, qty: v.qty || 0, pcs: v.pcs || 0 })), note })}
            disabled={!!busy}
            className="gap-2"
          >
            {busy === "received" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />} Mark received
          </Button>
        </section>
      )}

      {/* received: what was accepted, and the refund */}
      {q.status === "received" && (
        <section className={card} aria-labelledby="refund">
          <h2 id="refund" className="mb-2 font-semibold">Accepted and refund</h2>
          <p className="text-sm">
            Accepted: {(q.accepted || []).map((l) => `${l.name}: ${qtyText(l)}`).join("; ") || "—"}
            {q.amounts?.credited != null ? ` · credited ${naira(q.amounts.credited)}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={refund.status === "refunded" ? "secondary" : ["failed", "unknown"].includes(refund.status) ? "destructive" : "default"}>{REFUND[refund.status] || refund.status || "—"}</Badge>
            {Number(refund.amount) > 0 && <span className="font-medium">{naira(refund.amount)}</span>}
            {refund.via && <span className="text-muted-foreground">via {refund.via === "manual" ? "transfer/cash" : refund.via === "paystack" ? "Paystack" : "Paystack and by hand"}</span>}
            {refund.status === "due-by-hand" && Number(refund.manualDue) > 0 && <span className="text-muted-foreground">· {naira(refund.manualDue)} left to pay by hand</span>}
          </div>
          {refund.error && <p className="mt-2 text-sm text-destructive">{refund.error}</p>}
          {parts.length > 0 && (
            <ul className="mt-3 divide-y rounded-md border text-xs">
              {parts.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                  <span className="font-mono">{p.reference}</span>
                  <span>{naira(p.amount)} · {p.status}{p.error ? ` · ${p.error}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
          {refund.byHand?.status === "posted" && (
            <p className="mt-2 text-sm text-muted-foreground">Paid by {refund.byHand.method}{refund.byHand.reference ? ` (${refund.byHand.reference})` : ""} · {naira(refund.byHand.amount)} · {refund.byHand.by} · {day(refund.byHand.at)}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {showAgain && (canAnswer || canByHand) && (
              <Button variant="outline" onClick={() => act("refund", "refund")} disabled={!!busy} className="gap-2">
                {busy === "refund" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refund again
              </Button>
            )}
          </div>
          {showByHand && (
            <div className="mt-4 space-y-3 rounded-md border p-3">
              <p className="flex items-center gap-2 text-sm font-medium"><Banknote className="h-4 w-4" />Refunded by hand</p>
              <p className="text-xs text-muted-foreground">Pay the customer {naira(refund.status === "due-by-hand" ? refund.manualDue : refund.amount)} yourself, then record it here: it is posted from the account you choose.</p>
              <div className="flex flex-wrap gap-2">
                <select aria-label="Bank account" value={hand.bankAccountId} onFocus={loadBanks} onClick={loadBanks} onChange={(e) => setHand((h) => ({ ...h, bankAccountId: e.target.value }))} className="h-9 min-w-48 rounded-md border border-input bg-background px-2 text-sm">
                  <option value="">{banks ? "Choose the bank account" : "Choose the bank account…"}</option>
                  {(banks || []).map((b) => <option key={b._id} value={b._id}>{b.NAME}</option>)}
                </select>
                <select aria-label="Paid by" value={hand.method} onChange={(e) => setHand((h) => ({ ...h, method: e.target.value }))} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                  <option value="transfer">Transfer</option>
                  <option value="cash">Cash</option>
                </select>
                <Input aria-label="Reference" placeholder={hand.method === "transfer" ? "Transfer reference" : "Note (optional)"} value={hand.reference} maxLength={80} onChange={(e) => setHand((h) => ({ ...h, reference: e.target.value }))} className="h-9 w-48" />
                <Button onClick={() => (!hand.bankAccountId ? toast.error("Choose the bank account the money left from") : act("hand", "refunded-by-hand", hand, () => setHand({ bankAccountId: "", method: "transfer", reference: "" })))} disabled={!!busy} className="gap-2">
                  {busy === "hand" && <Loader2 className="h-4 w-4 animate-spin" />} Record refund
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {(q.history || []).length > 0 && (
        <section className={card} aria-labelledby="history">
          <h2 id="history" className="mb-2 font-semibold">History</h2>
          <ol className="space-y-1 text-sm">
            {q.history.map((h, i) => (
              <li key={i} className="text-muted-foreground">
                <span className="text-foreground">{(STATUS[h.status] || { label: h.status }).label}</span> · {when(h.at)}{h.by ? ` · ${h.by === "customer" ? "the customer" : h.by}` : ""}{h.note ? ` · ${h.note}` : ""}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
