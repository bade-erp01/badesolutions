"use client";

// The door: scan a ticket's QR code with the phone camera (the browser's BarcodeDetector where it
// exists, e.g. Chrome on Android; jsQR elsewhere, e.g. iPhone Safari) or type the code.
// Each ticket gets in once: the server marks it used in one conditional update.
//   POST /api/events/:id/check-in { code } → { result: ok | already | cancelled | other-event | unknown, message, checkedIn, issued }

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, Loader2, XCircle, AlertTriangle, Banknote, ShoppingCart } from "lucide-react";
import Swal from "sweetalert2";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { escapeHtml } from "@/lib/security/escapeHtml";
import { naira, newKey } from "./shared";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const TONE = {
  unpaid: { cls: "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100", Icon: Banknote, title: "Not paid yet" },
  ok: { cls: "border-green-600 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-100", Icon: CheckCircle2, title: "Valid ticket" },
  already: { cls: "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100", Icon: AlertTriangle, title: "Already used" },
  cancelled: { cls: "border-red-600 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100", Icon: XCircle, title: "Cancelled ticket" },
  "other-event": { cls: "border-red-600 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100", Icon: XCircle, title: "Wrong event" },
  unknown: { cls: "border-red-600 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100", Icon: XCircle, title: "Not a ticket" },
};
const SAME_CODE_MS = 4000; // a code held in front of the camera is checked once, not every frame

function beep(ok) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220;
    g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + (ok ? 0.12 : 0.35));
    if (navigator.vibrate) navigator.vibrate(ok ? 80 : [120, 80, 120]);
  } catch { /* no sound: fine */ }
}

const METHODS = [["cash", "Cash"], ["transfer", "Transfer"], ["card", "Card"]];

export default function CheckIn({ eventId, issued, checkedIn, onChange, event }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopRef = useRef(null);
  const lastRef = useRef({ code: "", at: 0 });
  const busyRef = useRef(false);
  const [camera, setCamera] = useState(false);
  const [camError, setCamError] = useState("");
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState(null);
  const [counts, setCounts] = useState({ issued, checkedIn });
  const [busy, setBusy] = useState(false);

  const submit = useCallback(async (raw) => {
    const code = String(raw || "").trim();
    if (!code || busyRef.current) return;
    const now = Date.now();
    if (code === lastRef.current.code && now - lastRef.current.at < SAME_CODE_MS) return;
    lastRef.current = { code, at: now };
    busyRef.current = true;
    setBusy(true);
    const r = await api.post(`/api/events/${eventId}/check-in`, { code });
    busyRef.current = false;
    setBusy(false);
    if (!r.ok) {
      setResult({ result: "unknown", message: r.data?.error || r.error || "Couldn't check this ticket" });
      beep(false);
      return;
    }
    setResult(r.data);
    beep(r.data.result === "ok");
    if (r.data.issued !== undefined) setCounts({ issued: r.data.issued, checkedIn: r.data.checkedIn });
    if (r.data.result === "ok") onChange && onChange();
  }, [eventId, onChange]);

  const stop = useCallback(() => {
    if (loopRef.current) cancelAnimationFrame(loopRef.current);
    loopRef.current = null;
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera(false);
  }, []);
  useEffect(() => stop, [stop]);

  const start = async () => {
    setCamError("");
    if (!navigator.mediaDevices?.getUserMedia) return setCamError("This browser can't use the camera. Type the code instead.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setCamera(true);
      const detector = "BarcodeDetector" in window ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
      const jsQR = detector ? null : (await import("jsqr")).default;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let lastScan = 0;
      const tick = async (t) => {
        loopRef.current = requestAnimationFrame(tick);
        if (t - lastScan < 200 || video.readyState < 2 || busyRef.current) return; // ~5 scans a second
        lastScan = t;
        try {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) submit(codes[0].rawValue);
          } else {
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (!w || !h) return;
            const scale = Math.min(1, 640 / w);
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const found = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (found?.data) submit(found.data);
          }
        } catch { /* a bad frame: try the next */ }
      };
      loopRef.current = requestAnimationFrame(tick);
    } catch (e) {
      stop();
      setCamError(e?.name === "NotAllowedError" ? "Camera access was refused. Allow the camera for this site in the browser settings, or type the code." : "The camera couldn't start. Type the code instead.");
    }
  };

  const tone = result ? TONE[result.result] || TONE.unknown : null;

  // a reservation paid at the door: the sale is posted on the event's door account, then the scanned ticket gets in
  const takePayment = async (method) => {
    if (!result?.orderId) return;
    setBusy(true);
    const r = await api.post(`/api/events/orders/${result.orderId}/pay-at-door`, { method, checkInTicketId: result.ticket?._id });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The payment couldn't be recorded");
    SuccessToast(`${naira(r.data.amount)} received (${method})`);
    if (r.data.checkIn) {
      setResult(r.data.checkIn);
      beep(r.data.checkIn.result === "ok");
      if (r.data.checkIn.issued !== undefined) setCounts({ issued: r.data.checkIn.issued, checkedIn: r.data.checkIn.checkedIn });
    }
    onChange && onChange();
  };

  // a walk-in buys at the door
  const sellAtDoor = async () => {
    const tiers = (event?.tiers || []).filter((t) => t.price > 0);
    if (!tiers.length) return ErrorMessage("This event has no paid ticket types.");
    const res = await Swal.fire({
      title: "Sell at the door",
      html: `<div style="display:grid;gap:8px;text-align:left">
        <label>Ticket <select id="ds-tier" class="swal2-select" style="width:100%;margin:4px 0">${tiers.map((t) => `<option value="${escapeHtml(t._id)}">${escapeHtml(t.name)} · ${escapeHtml(naira(t.price))}${t.left !== null ? ` · ${escapeHtml(t.left)} left` : ""}</option>`).join("")}</select></label>
        <label>How many <input id="ds-qty" type="number" min="1" max="20" value="1" class="swal2-input" style="width:100%;margin:4px 0" /></label>
        <label>Paid by <select id="ds-method" class="swal2-select" style="width:100%;margin:4px 0">${METHODS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        <input id="ds-name" class="swal2-input" placeholder="Buyer's name (optional)" style="width:100%;margin:4px 0" />
        <input id="ds-phone" class="swal2-input" placeholder="Phone (optional)" style="width:100%;margin:4px 0" />
      </div>`,
      showCancelButton: true, confirmButtonText: "Sell and check in",
      preConfirm: () => {
        const qty = Number(document.getElementById("ds-qty").value);
        if (!Number.isInteger(qty) || qty < 1 || qty > 20) { Swal.showValidationMessage("1 to 20 tickets"); return false; }
        const name = document.getElementById("ds-name").value.trim();
        return { tierId: document.getElementById("ds-tier").value, quantity: qty, method: document.getElementById("ds-method").value, holder: name ? { name, phone: document.getElementById("ds-phone").value.trim() } : { phone: document.getElementById("ds-phone").value.trim() } };
      },
    });
    if (!res.isConfirmed) return;
    setBusy(true);
    const r = await api.post(`/api/events/${eventId}/door-sale`, { ...res.value, checkIn: true }, { headers: { "Idempotency-Key": newKey() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "The sale couldn't be recorded");
    SuccessToast(`${r.data.tickets.length} ticket(s) sold: ${naira(r.data.amount)} · invoice ORD/${r.data.invoice}`);
    setResult({ result: "ok", message: `Sold and checked in: ${r.data.tickets.length} ticket(s)` });
    beep(true);
    onChange && onChange();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="relative overflow-hidden rounded-lg bg-black" style={{ aspectRatio: "4 / 3" }}>
            <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${camera ? "" : "hidden"}`} />
            {!camera && <div className="flex h-full items-center justify-center text-sm text-white/70">Camera off</div>}
            {camera && <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-white/80" />}
            <canvas ref={canvasRef} className="hidden" />
          </div>
          {camera
            ? <Button variant="outline" className="w-full" onClick={stop}><CameraOff className="h-4 w-4" />Stop camera</Button>
            : <Button className="w-full" onClick={start}><Camera className="h-4 w-4" />Scan with camera</Button>}
          {camError && <p className="text-sm text-destructive">{camError}</p>}
          {event && event.doorAccountId && (event.tiers || []).some((t) => t.price > 0) && <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={sellAtDoor}><ShoppingCart className="h-4 w-4" />Sell at the door</Button>}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); lastRef.current = { code: "", at: 0 }; submit(typed); setTyped(""); }}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} placeholder="Or type the code, e.g. K7Q2M-X9P4T" autoComplete="off" />
            <Button type="submit" disabled={busy || !typed.trim()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}</Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div><p className="text-xs uppercase tracking-wide text-muted-foreground">Checked in</p><p className="text-3xl font-semibold">{counts.checkedIn}<span className="text-lg font-normal text-muted-foreground"> / {counts.issued}</span></p></div>
            {busy && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          </CardContent>
        </Card>
        {result ? (
          <div className={`rounded-lg border-2 p-5 ${tone.cls}`} role="status" aria-live="assertive">
            <div className="flex items-center gap-3"><tone.Icon className="h-10 w-10 shrink-0" /><p className="text-2xl font-bold">{tone.title}</p></div>
            <p className="mt-2 text-lg">{result.message}</p>
            {result.ticket && <p className="mt-1 text-sm opacity-80">{result.ticket.tierName} · {result.ticket.code}</p>}
            {result.result === "unpaid" && result.orderId && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {METHODS.map(([k, l]) => <Button key={k} className="h-11" disabled={busy} onClick={() => takePayment(k)}>{l}</Button>)}
              </div>
            )}
          </div>
        ) : (
          <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Scan a ticket, or type its code. The result shows here.</CardContent></Card>
        )}
      </div>
    </div>
  );
}
