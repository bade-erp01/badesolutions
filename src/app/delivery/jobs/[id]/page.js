"use client";

// One delivery: who, where, what — then confirm it with the customer's code, a photo,
// the customer's signature and the phone's location, or report that it couldn't be done.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Camera, CheckCircle2, LocateFixed, MapPin, Navigation, Phone, ShieldCheck, XCircle } from "lucide-react";
import api from "@/portals/delivery/lib/api";
import { RequireLogin } from "@/portals/delivery/lib/session";
import { useLive, useReconnect } from "@/portals/delivery/lib/live";
import AppHeader from "@/portals/delivery/components/AppHeader";
import SignaturePad from "@/portals/delivery/components/SignaturePad";
import { compressPhoto, currentLocation, mapsLink } from "@/portals/delivery/lib/capture";
import { Alert, Button, Card, Field, Input, StatusBadge, qtyText, when } from "@/portals/delivery/components/ui";

const STEPS = ["Code", "Photo", "Signature", "Location"];

function JobDetail() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState(null); // null | "confirm" | "fail"

  const load = useCallback(async () => {
    const r = await api.get(`/jobs/${id}`);
    if (r.ok) {
      setJob(r.data.job);
      setError("");
    } else setError(r.error);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // live: this job reassigned to someone else, or changed in the office
  useLive("job:changed", (e) => {
    if (e.id !== String(id)) return;
    if (e.reason === "unassigned") {
      setMode(null);
      setJob(null);
      setError("This delivery was given to another agent. It is no longer yours to deliver.");
    } else load();
  });
  useReconnect(load);

  const start = async () => {
    const r = await api.post(`/jobs/${id}/start`);
    if (r.ok) setJob(r.data.job);
    else setError(r.error);
  };

  if (!job) {
    return (
      <>
        <AppHeader back="/delivery" />
        <main className="mx-auto max-w-xl px-4 pt-6">{error ? <Alert>{error}</Alert> : <p className="text-center text-sm text-p-muted">Loading…</p>}</main>
      </>
    );
  }

  const open = job.status === "assigned" || job.status === "out";
  const map = mapsLink({ address: job.customer?.address, location: job.customer?.location });

  return (
    <>
      <AppHeader back="/delivery" />
      <main className="mx-auto max-w-xl space-y-4 px-4 pb-28 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight">{job.customer?.name}</h1>
          <StatusBadge status={job.status} />
        </div>
        <p className="text-sm text-p-muted">
          {job.ref} · from {job.warehouseName} · assigned {when(job.assignedAt)}
        </p>

        {error && <Alert>{error}</Alert>}

        <Card className="divide-y divide-p-line">
          <div className="flex items-start gap-3 p-4">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-p-muted" />
            <p className="flex-1 text-[15px]">{job.customer?.address || "No address on file. Call the customer."}</p>
          </div>
          <div className={`grid gap-2 p-3 ${job.customer?.phone ? "grid-cols-3" : "grid-cols-2"}`}>
            {job.customer?.phone ? (
              <>
                <a href={`tel:${job.customer.phone}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg">
                  <Phone className="h-4 w-4" /> Call
                </a>
                <a
                  href={whatsappLink(job.customer.phone, `Hello${job.customer.name ? ` ${job.customer.name}` : ""}, I'm on my way with your order ${job.ref}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg"
                  aria-label="Chat with the customer on WhatsApp"
                >
                  <WhatsAppLogo className="h-5 w-5" /> WhatsApp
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
          {job.status === "out" && <MarkLocation jobId={job.id} />}
        </Card>

        <Card>
          <p className="border-b border-p-line px-4 py-3 text-sm font-semibold">Items ({job.items?.length || 0})</p>
          <ul className="divide-y divide-p-line">
            {(job.items || []).map((it, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-[15px]">
                <span className="min-w-0 flex-1">{it.product}</span>
                <span className="shrink-0 font-semibold tabular-nums">{qtyText(it)}</span>
              </li>
            ))}
          </ul>
        </Card>

        {job.notes && <Alert kind="info">{job.notes}</Alert>}

        {job.status === "delivered" && (
          <Alert kind="ok">
            <span className="font-semibold">Delivered</span> {when(job.deliveredAt)}. Thank you!
          </Alert>
        )}
        {job.status === "failed" && (
          <Alert kind="bad">
            <span className="font-semibold">Not delivered</span> {when(job.failedAt)}: {job.failReason}
          </Alert>
        )}

        {open && mode === "confirm" && <ConfirmDelivery job={job} onDone={(j) => { setJob(j); setMode(null); }} onCancel={() => setMode(null)} onCodeReset={load} />}
        {open && mode === "fail" && <FailDelivery job={job} onDone={(j) => { setJob(j); setMode(null); }} onCancel={() => setMode(null)} />}
      </main>

      {open && !mode && (
        <div
          className="fixed inset-x-0 bottom-0 border-t border-p-line bg-p-surface/95 backdrop-blur"
          style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="mx-auto flex max-w-xl gap-2 px-4 pt-3">
            {job.status === "assigned" ? (
              <Button className="flex-1" onClick={start}>
                <Navigation className="h-4 w-4" /> Start delivery
              </Button>
            ) : (
              <Button variant="success" className="flex-1" onClick={() => setMode("confirm")}>
                <CheckCircle2 className="h-5 w-5" /> Confirm delivery
              </Button>
            )}
            <Button variant="outline" onClick={() => setMode("fail")} aria-label="Couldn't deliver">
              <XCircle className="h-5 w-5" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function ConfirmDelivery({ job, onDone, onCancel, onCodeReset }) {
  const [step, setStep] = useState(0);
  const [otp, setOtp] = useState("");
  const [photo, setPhoto] = useState(null);
  const [signature, setSignature] = useState(null);
  const [location, setLocation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const locked = job.otp?.locked;
  const sendsLeft = job.otp?.sendsLeft ?? 0;

  const resend = async () => {
    setBusy(true);
    setError("");
    const r = await api.post(`/jobs/${job.id}/otp/resend`);
    setBusy(false);
    if (r.ok) {
      setNotice(`A new code was sent to ${r.data.sentTo}. The old one no longer works.`);
      setOtp("");
      onCodeReset();
    } else setError(r.error);
  };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setPhoto(await compressPhoto(file));
    } catch (err) {
      setError(err.message);
    }
  };

  const locate = useCallback(async () => {
    setError("");
    setLocation(null);
    try {
      setLocation(await currentLocation());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (step === 3 && !location) locate();
  }, [step, location, locate]);

  const submit = async () => {
    setBusy(true);
    setError("");
    const r = await api.post(`/jobs/${job.id}/confirm`, { otp, photo, signature, location, deviceTime: new Date().toISOString() });
    setBusy(false);
    if (r.ok) return onDone(r.data.job);
    setError(r.error);
    // a wrong or expired code: back to the first step
    if (r.status === 400 && /code/i.test(r.error || "")) setStep(0);
    if (r.status === 409 || r.status === 429) onCodeReset();
  };

  const canNext = [otp.length === 6 && !locked, Boolean(photo), Boolean(signature), Boolean(location)][step];

  return (
    <Card className="space-y-4 p-4">
      <ol className="flex gap-1.5" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-p-accent" : "bg-p-line"}`} aria-current={i === step ? "step" : undefined} />
        ))}
      </ol>
      <p className="text-xs font-semibold uppercase tracking-wide text-p-muted">
        Step {step + 1} of 4 · {STEPS[step]}
      </p>

      {step === 0 && (
        <div className="space-y-3">
          <p className="text-[15px]">
            <ShieldCheck className="mr-1 inline h-5 w-5 text-p-accent" /> Ask the customer for the 6-digit code we sent to their phone.
          </p>
          {locked ? (
            <Alert>Too many wrong codes. Send the customer a new code.</Alert>
          ) : (
            <Field label="Delivery code">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                style={{ letterSpacing: "0.5em", fontSize: 22, textAlign: "center" }}
              />
            </Field>
          )}
          <button type="button" onClick={resend} disabled={busy || sendsLeft < 1} className="text-sm font-medium text-p-info disabled:text-p-muted">
            {sendsLeft < 1 ? "No more resends for now" : `Customer didn't get it? Send a new code (${sendsLeft} left)`}
          </button>
          {notice && <Alert kind="ok">{notice}</Alert>}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <p className="text-[15px]">Take a photo of the delivered goods with the customer or at their door.</p>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Delivery photo" className="max-h-72 w-full rounded-xl object-cover" />
          ) : null}
          <label className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-p-line bg-p-surface text-[15px] font-semibold hover:bg-p-bg">
            <Camera className="h-5 w-5" /> {photo ? "Retake photo" : "Take photo"}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
          </label>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-[15px]">Hand the phone to the customer to sign.</p>
          <SignaturePad onChange={setSignature} />
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-[15px]">Your location is recorded with the delivery.</p>
          {location ? (
            <Alert kind="ok">
              <LocateFixed className="mr-1 inline h-4 w-4" /> Location captured (within about {location.accuracy} m).
            </Alert>
          ) : (
            <Button variant="outline" className="w-full" onClick={locate}>
              <LocateFixed className="h-5 w-5" /> Get my location
            </Button>
          )}
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      <div className="flex gap-2 pt-1">
        <Button variant="outline" onClick={step === 0 ? onCancel : () => setStep(step - 1)} disabled={busy}>
          {step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < 3 ? (
          <Button className="flex-1" onClick={() => setStep(step + 1)} disabled={!canNext || busy}>
            Next
          </Button>
        ) : (
          <Button variant="success" className="flex-1" onClick={submit} disabled={!canNext || busy}>
            {busy ? "Confirming…" : "Confirm delivery"}
          </Button>
        )}
      </div>
    </Card>
  );
}

const REASONS = ["Customer not available", "Customer refused the goods", "Wrong or incomplete address", "Customer asked to reschedule", "Goods damaged"];

function FailDelivery({ job, onDone, onCancel }) {
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const text = reason === "Other" ? other.trim() : reason;

  const submit = async () => {
    if (!text) return;
    setBusy(true);
    setError("");
    let location;
    try {
      location = await currentLocation({ timeout: 8000 });
    } catch {
      location = undefined; // optional for a failed delivery
    }
    const r = await api.post(`/jobs/${job.id}/fail`, { reason: text.slice(0, 300), location });
    setBusy(false);
    if (r.ok) onDone(r.data.job);
    else setError(r.error);
  };

  return (
    <Card className="space-y-4 p-4">
      <p className="font-semibold">Why couldn&apos;t it be delivered?</p>
      <div className="space-y-2">
        {[...REASONS, "Other"].map((r) => (
          <label key={r} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px] ${reason === r ? "border-p-ink bg-p-bg" : "border-p-line"}`}>
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-p-ink" />
            {r}
          </label>
        ))}
      </div>
      {reason === "Other" && (
        <Field label="What happened?">
          <Input value={other} onChange={(e) => setOther(e.target.value)} maxLength={300} />
        </Field>
      )}
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" className="flex-1" onClick={submit} disabled={!text || busy}>
          {busy ? "Sending…" : "Report not delivered"}
        </Button>
      </div>
    </Card>
  );
}

export default function JobPage() {
  return (
    <RequireLogin>
      <JobDetail />
    </RequireLogin>
  );
}

// WhatsApp chat with the customer: wa.me takes the number in international form, digits only
// (+2348031234567 → 2348031234567; a local 0803… number becomes 234803…).
function whatsappLink(phone, text) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// The WhatsApp logo (brand green)
function WhatsAppLogo({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        fill="#25D366"
        d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88M20.46 3.49A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.94L.06 24l6.31-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.49-8.41"
      />
    </svg>
  );
}

// "I'm at the customer": saves the customer's location from where the driver stands (backend
// rules: GPS within 100 m; a saved location only moves when two visits agree), so the next
// driver's Directions go to the right door, even when this delivery fails.
function MarkLocation({ jobId }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { kind, text }

  const mark = async () => {
    setBusy(true);
    setResult(null);
    try {
      const location = await currentLocation({ timeout: 20000 });
      const r = await api.post(`/jobs/${jobId}/location`, { location });
      if (!r.ok) setResult({ kind: "bad", text: r.error });
      else setResult({ kind: r.data.action === "ignored" ? "warn" : r.data.action === "pending" ? "info" : "ok", text: r.data.message });
    } catch (err) {
      setResult({ kind: "bad", text: err.message });
    }
    setBusy(false);
  };

  return (
    <div className="space-y-2 p-3">
      <button
        type="button"
        onClick={mark}
        disabled={busy}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-p-line text-sm font-semibold hover:bg-p-bg disabled:opacity-60"
      >
        <LocateFixed className="h-4 w-4" /> {busy ? "Getting your location…" : "I'm at the customer: save location"}
      </button>
      {result && <Alert kind={result.kind}>{result.text}</Alert>}
    </div>
  );
}
