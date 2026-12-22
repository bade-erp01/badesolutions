"use client";

// A courier for an online store order (backend lib/shipping/booking.js): check the address, get prices,
// book one, then follow or cancel it. Booking is paid from the business's Terminal Africa wallet.
//   GET  /api/courier/:billId            POST …/quote {to}    GET …/dropoffs?rate=
//   POST …/book {rateId, handover, dropoffId}    POST …/cancel    POST …/check

import { useCallback, useEffect, useState } from "react";
import moment from "moment";
import { Loader2, Truck } from "lucide-react";
import api from "@/lib/api";
import { useOptionalWebSocket } from "@/app/Components/WebSocketProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorMessage, SuccessToast } from "../../../../../../../Functions/Mics";
import { confirm } from "@/lib/feedback";

const SELECT = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS = {
  booking: ["Being booked", "secondary"],
  check: ["Checking the booking", "outline"],
  booked: ["Booked", "default"],
  "in-transit": ["On its way", "default"],
  delivered: ["Delivered", "secondary"],
  returned: ["Returned", "destructive"],
  cancelling: ["Being cancelled", "outline"],
  cancelled: ["Cancelled", "outline"],
  failed: ["Not booked", "destructive"],
};
const noSubscribe = () => () => {};
const Spin = () => <Loader2 className="mr-1 h-4 w-4 animate-spin" />;

export default function CourierPanel({ bill, canBook, enabled }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(false);
  const path = `/api/courier/${bill._id}`;
  const show = enabled && canBook && bill.means === "Ecomm";

  const load = useCallback(async () => {
    const r = await api.get(path);
    if (r.ok) setData(r.data);
  }, [path]);
  useEffect(() => {
    if (show) load();
  }, [show, load, bill.billStatus]);

  // live: the courier has news of this order
  const subscribe = useOptionalWebSocket()?.subscribe ?? noSubscribe;
  useEffect(() => subscribe("delivery:changed", (e) => show && e?.id === String(bill._id) && load()), [subscribe, show, bill._id, load]);
  // opened from the Delivery app's list (…#courier)
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && window.location.hash === "#courier") document.getElementById("courier")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [ready]);

  if (!show || !data || (!data.available && !data.shipment)) return null;
  const s = data.shipment;
  const [label, variant] = (s && STATUS[s.status]) || [];

  const act = async (what) => {
    if (what === "cancel" && !(await confirm({ title: `Cancel ${s.name || "the courier"}?`, text: "The money goes back to your Terminal wallet.", confirmText: "Cancel the courier", cancelText: "Keep it", danger: true }))) return;
    setBusy(what);
    const r = await api.post(`${path}/${what}`, {});
    setBusy("");
    if (!r.ok) ErrorMessage(r.error);
    if (r.ok) setData(r.data);
    else load();
  };

  return (
    <section id="courier" className="mb-6 scroll-mt-24 space-y-4 rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Truck className="h-4 w-4 text-muted-foreground" />
          <span className="font-semibold">Courier</span>
          {s && <Badge variant={variant}>{label}</Badge>}
          {s?.name && <span className="text-muted-foreground">· {s.name}</span>}
          {data.test && <Badge variant="outline">Test account</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          {s && ["check", "booked", "in-transit", "cancelling", "booking"].includes(s.status) && (
            <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => act("check")}>
              {busy === "check" && <Spin />}Check now
            </Button>
          )}
          {s?.canCancel && (
            <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => act("cancel")}>
              {busy === "cancel" && <Spin />}Cancel courier
            </Button>
          )}
          {data.canBook && !open && (
            <Button size="sm" onClick={() => setOpen(true)}>
              {s ? "Book again" : "Book a courier"}
            </Button>
          )}
        </div>
      </div>

      {data.chosen && (
        <p className="text-sm text-muted-foreground">
          The customer chose {data.chosen.name} and {data.due > 0 ? "is to pay" : "paid"} {naira(data.chosen.price)} for delivery.
        </p>
      )}
      {!data.canBook && !s && <p className="text-sm text-muted-foreground">{data.why}</p>}
      {data.due > 0 && data.canBook && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {naira(data.due)} is still unpaid on this order. Couriers don&apos;t collect cash.
        </p>
      )}

      {s && <Shipment s={s} />}
      {open && data.canBook && (
        <BookForm
          data={data}
          path={path}
          onClose={() => setOpen(false)}
          onBooked={(d) => {
            setData(d);
            setOpen(false);
            SuccessToast("Courier booked");
          }}
          onProblem={load}
        />
      )}
    </section>
  );
}

function Shipment({ s }) {
  const rows = [
    ["Cost", `${naira(s.amount)}${s.extra > 0 ? ` + ${naira(s.extra)} extra charged later` : ""}`],
    ["Handover", s.dropoff ? `${s.handover}: ${s.dropoff}` : s.handover],
    ["Expected", s.eta],
    ["Tracking number", s.trackingNumber],
    ["Booked", s.bookedAt && `${moment(s.bookedAt).format("D MMM YYYY, h:mm a")}${s.bookedBy ? ` by ${s.bookedBy}` : ""}`],
    ["Delivered", s.deliveredAt && moment(s.deliveredAt).format("D MMM YYYY, h:mm a")],
  ].filter(([, v]) => v);
  return (
    <div className="space-y-3 text-sm">
      {(s.error || s.warning) && <p className="rounded-md bg-destructive/10 px-3 py-2 text-destructive">{s.error || s.warning}</p>}
      {s.status !== "failed" && (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="break-words font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {(s.trackingUrl || s.labelUrl) && (
        <div className="flex flex-wrap gap-2">
          {s.trackingUrl && (
            <Button asChild size="sm" variant="outline">
              <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer">Track</a>
            </Button>
          )}
          {s.labelUrl && (
            <Button asChild size="sm" variant="outline">
              <a href={s.labelUrl} target="_blank" rel="noopener noreferrer">Print label</a>
            </Button>
          )}
        </div>
      )}
      {s.notBooked && (
        <p className="text-xs text-muted-foreground">
          The cost isn&apos;t in your books yet. Choose the bank account for your Terminal wallet in Settings → Courier delivery.
        </p>
      )}
    </div>
  );
}

function BookForm({ data, path, onClose, onBooked, onProblem }) {
  const [to, setTo] = useState(data.to);
  const [offer, setOffer] = useState(null); // { weightKg, rates }
  const [rateId, setRateId] = useState("");
  const [handover, setHandover] = useState("");
  const [places, setPlaces] = useState({}); // rate id → its drop-off places
  const [dropoffId, setDropoffId] = useState("");
  const [busy, setBusy] = useState("");
  const rate = offer?.rates.find((r) => r.id === rateId);
  const option = rate?.handovers.find((h) => h.type === handover);

  const set = (k) => (e) => {
    setTo({ ...to, [k]: e.target.value });
    setOffer(null); // prices are for the address they were asked for
  };
  const pick = (r) => {
    setRateId(r.id);
    const usual = data.handover === "dropoff" ? "dropoff" : "pickup";
    choose(r, (r.handovers.find((h) => h.type === usual) || r.handovers[0]).type);
  };
  const choose = async (r, type) => {
    setHandover(type);
    setDropoffId("");
    if (type !== "dropoff" || places[r.id]) return;
    const res = await api.get(`${path}/dropoffs?rate=${encodeURIComponent(r.id)}`);
    if (!res.ok) return ErrorMessage(res.error);
    setPlaces((p) => ({ ...p, [r.id]: res.data.places || [] }));
  };

  const prices = async (e) => {
    e.preventDefault();
    setBusy("prices");
    const r = await api.post(`${path}/quote`, { to });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error);
    setOffer(r.data);
    setPlaces({});
    if (r.data.rates.length) pick(r.data.rates[0]);
  };
  const book = async () => {
    setBusy("book");
    const r = await api.post(`${path}/book`, { rateId, handover, dropoffId });
    setBusy("");
    if (!r.ok) {
      ErrorMessage(r.error);
      setOffer(null);
      return onProblem();
    }
    onBooked(r.data);
  };

  const field = (k, label, props = {}) => (
    <div className={`space-y-1 ${props.wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`to-${k}`}>{label}</Label>
      <Input id={`to-${k}`} required={k !== "email"} maxLength={props.max || 200} type={props.type || "text"} inputMode={props.inputMode} value={to[k]} onChange={set(k)} />
    </div>
  );
  return (
    <div className="space-y-4 border-t pt-4">
      <form onSubmit={prices} className="space-y-4">
        <p className="text-sm font-medium">Deliver to</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Name", { max: 80 })}
          {field("phone", "Phone", { max: 20, type: "tel" })}
          {field("line1", "Street address", { wide: true })}
          {field("city", "City", { max: 60 })}
          <div className="space-y-1">
            <Label htmlFor="to-state">State</Label>
            <select id="to-state" required className={SELECT} value={to.state} onChange={set("state")}>
              <option value="">Choose a state</option>
              {data.states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          {field("zip", "Postal code (6 digits)", { max: 6, inputMode: "numeric" })}
          {field("email", "Email (optional)", { type: "email" })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant={offer ? "outline" : "default"} disabled={Boolean(busy)}>
            {busy === "prices" && <Spin />}
            {offer ? "Get prices again" : "Get prices"}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={Boolean(busy)} onClick={onClose}>
            Close
          </Button>
        </div>
      </form>

      {offer && !offer.rates.length && <p className="text-sm text-muted-foreground">No courier has a price for this address. Check the city, or switch on more couriers in your Terminal Africa account.</p>}
      {offer?.rates.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">The parcel weighs {offer.weightKg.toLocaleString("en-NG")} kg.</p>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {offer.rates.map((r) => (
              <label key={r.id} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${r.id === rateId ? "border-primary bg-card" : "border-border"}`}>
                <input type="radio" name="courier-rate" className="mt-1" checked={r.id === rateId} onChange={() => pick(r)} />
                <span className="flex-1">
                  <span className="font-medium">{r.name}</span>
                  <span className="block text-xs text-muted-foreground">{[r.service, r.eta].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="font-medium">{naira(r.amount)}</span>
              </label>
            ))}
          </div>
          {rate && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="handover">How the courier gets the parcel</Label>
                <select id="handover" className={SELECT} value={handover} onChange={(e) => choose(rate, e.target.value)}>
                  {rate.handovers.map((h) => (
                    <option key={h.type} value={h.type}>{h.label}{h.extra > 0 ? ` (+${naira(h.extra)})` : ""}</option>
                  ))}
                </select>
              </div>
              {handover === "dropoff" && (
                <div className="space-y-1">
                  <Label htmlFor="dropoff">Where you&apos;ll drop it off</Label>
                  <select id="dropoff" className={SELECT} value={dropoffId} onChange={(e) => setDropoffId(e.target.value)}>
                    <option value="">{!places[rateId] ? "Loading…" : places[rateId].length ? "Choose a place" : "No place in your state"}</option>
                    {(places[rateId] || []).map((p) => (
                      <option key={p.id} value={p.id}>{[p.address, p.city].filter(Boolean).join(", ")}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
          <Button disabled={Boolean(busy) || !option || (handover === "dropoff" && !dropoffId)} onClick={book}>
            {busy === "book" && <Spin />}
            {busy === "book" ? "Booking…" : `Book and pay ${naira((rate?.amount || 0) + (option?.extra || 0))} from the wallet`}
          </Button>
        </div>
      )}
    </div>
  );
}
