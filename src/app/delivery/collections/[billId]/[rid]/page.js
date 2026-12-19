"use client";

// Collecting returned items from a customer (backend lib/store/returnCollections.js):
//   GET  /api/portal/delivery/collections/:billId/:rid
//   POST …/start                                   "On my way"
//   POST …/collected { photo?, note?, location? }  the items are with the driver
//   POST …/fail { reason }                         couldn't collect; the office gives it out again
// The office checks the items afterwards and refunds the customer. No code or signature here.

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Camera, CheckCircle2, MapPin, Navigation, Package, Phone, XCircle } from "lucide-react";
import api from "@/portals/delivery/lib/api";
import { RequireLogin } from "@/portals/delivery/lib/session";
import { useLive, useReconnect } from "@/portals/delivery/lib/live";
import AppHeader from "@/portals/delivery/components/AppHeader";
import { compressPhoto, currentLocation, mapsLink } from "@/portals/delivery/lib/capture";
import { Alert, Button, Card, Field, Input, StatusBadge, when } from "@/portals/delivery/components/ui";

const waLink = (phone, text) => {
  const digits = String(phone || "").replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
};

function Collection() {
  const { billId, rid } = useParams();
  const router = useRouter();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState(null); // null | "collected" | "fail"
  const [photo, setPhoto] = useState("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const path = `/collections/${billId}/${rid}`;
  const load = useCallback(async () => {
    const r = await api.get(path);
    if (r.ok) {
      setC(r.data.collection);
      setError("");
    } else setError(r.error);
  }, [path]);

  useEffect(() => {
    load();
  }, [load]);
  // given to someone else meanwhile, or changed in the office
  useLive("job:changed", (e) => {
    if (e.id !== String(billId)) return;
    if (e.reason === "unassigned") {
      router.replace("/delivery");
      return;
    }
    load();
  });
  useReconnect(load);

  const post = async (action, body) => {
    setBusy(true);
    setError("");
    const r = await api.post(`${path}/${action}`, body || {});
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setC(r.data.collection);
    setMode(null);
  };

  const pickPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhoto(await compressPhoto(file));
    } catch {
      setError("That photo couldn't be read. Try again.");
    }
  };

  const submitCollected = async () => {
    const location = await currentLocation().catch(() => null);
    await post("collected", { photo: photo || undefined, note: note.trim(), location: location || undefined });
  };

  if (!c) {
    return (
      <>
        <AppHeader back="/delivery" />
        <main className="mx-auto max-w-xl px-4 pt-6">{error ? <Alert>{error}</Alert> : <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}</main>
      </>
    );
  }

  const open = c.status === "assigned" || c.status === "out";
  const map = mapsLink({ address: c.address });
  return (
    <>
      <AppHeader back="/delivery" />
      <main className="mx-auto max-w-xl space-y-4 px-4 pb-28 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight">{c.customerName}</h1>
          <StatusBadge status={c.status} kind="collection" />
        </div>
        <p className="text-sm text-p-muted">Return R{c.returnNo} on {c.ref} · given to you {when(c.assignedAt)}</p>

        {error && <Alert>{error}</Alert>}
        {c.status === "collected" && <Alert kind="ok">Collected {when(c.collectedAt)}. Take the items to the office: they'll check them.</Alert>}
        {c.status === "failed" && <Alert kind="warn">Not collected: {c.failReason}. The office will decide what's next.</Alert>}

        <Card className="divide-y divide-p-line">
          <div className="flex items-start gap-3 p-4">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-p-muted" />
            <p className="flex-1 text-[15px]">{c.address || "No address on file. Call the customer."}</p>
          </div>
          <div className={`grid gap-2 p-3 ${c.phone ? "grid-cols-3" : "grid-cols-2"}`}>
            {c.phone ? (
              <>
                <a href={`tel:${c.phone}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg">
                  <Phone className="h-4 w-4" /> Call
                </a>
                <a href={waLink(c.phone, `Hello ${c.customerName || ""}, I'm coming to collect the items you're returning (${c.ref}).`)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg">
                  WhatsApp
                </a>
              </>
            ) : (
              <span className="inline-flex h-11 items-center justify-center rounded-xl border border-p-line text-sm text-p-muted">No phone</span>
            )}
            {map ? (
              <a href={map} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg">
                <Navigation className="h-4 w-4" /> Directions
              </a>
            ) : (
              <span className="inline-flex h-11 items-center justify-center rounded-xl border border-p-line text-sm text-p-muted">No map</span>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Package className="h-4 w-4" />To collect</p>
          <ul className="space-y-1 text-[15px]">
            {(c.items || []).map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.name}</span><span className="text-p-muted">{i.quantity}</span></li>)}
          </ul>
          <p className="mt-3 text-sm text-p-muted">Reason: {c.reason}</p>
          {c.customerNote && <p className="mt-1 break-words text-sm text-p-muted">Customer&apos;s note: {c.customerNote}</p>}
        </Card>

        {open && mode === "collected" && (
          <Card className="space-y-3 p-4">
            <p className="text-[15px]">A photo of the items helps the office (optional).</p>
            {photo ? <img src={photo} alt="The collected items" className="max-h-72 w-full rounded-xl object-cover" /> : null}
            <label className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-p-line bg-p-surface text-[15px] font-semibold hover:bg-p-bg">
              <Camera className="h-5 w-5" /> {photo ? "Retake photo" : "Take photo"}
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
            </label>
            <Field label="Note (optional)">
              <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Box sealed, all items there" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setMode(null)} disabled={busy}>Back</Button>
              <Button variant="success" onClick={submitCollected} disabled={busy}>{busy ? "Saving…" : "Confirm collected"}</Button>
            </div>
          </Card>
        )}

        {open && mode === "fail" && (
          <Card className="space-y-3 p-4">
            <Field label="Why couldn't you collect them?">
              <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer not at home" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setMode(null)} disabled={busy}>Back</Button>
              <Button variant="danger" onClick={() => (reason.trim().length < 3 ? setError("Say why the items couldn't be collected.") : post("fail", { reason: reason.trim() }))} disabled={busy}>
                {busy ? "Saving…" : "Report"}
              </Button>
            </div>
          </Card>
        )}

        {open && !mode && (
          <div className="fixed inset-x-0 bottom-0 border-t border-p-line bg-p-surface/95 px-4 py-3 backdrop-blur">
            <div className="mx-auto grid max-w-xl grid-cols-2 gap-2">
              {c.status === "assigned" ? (
                <Button onClick={() => post("start")} disabled={busy} className="col-span-2">On my way</Button>
              ) : null}
              <Button variant="outline" onClick={() => setMode("fail")} disabled={busy} className="gap-2">
                <XCircle className="h-4 w-4" /> Couldn&apos;t collect
              </Button>
              <Button variant="success" onClick={() => setMode("collected")} disabled={busy} className="gap-2">
                <CheckCircle2 className="h-4 w-4" /> Collected
              </Button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export default function CollectionPage() {
  return (
    <RequireLogin>
      <Collection />
    </RequireLogin>
  );
}
