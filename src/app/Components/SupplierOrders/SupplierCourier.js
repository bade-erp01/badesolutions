"use client";

// A courier from the supplier's pickup address for one supplier order (backend lib/dropship/courier.js),
// on the business's own Terminal Africa account. Looks like the online-order CourierPanel
// (Sales/[id]/CourierPanel.js): check the customer's address, get prices, choose one, book.
//   GET  /api/supplier-orders/:id/courier      POST …/quote {to}    POST …/book {rateId, handover}
//   POST …/cancel    POST …/check
// Everyone who can see supplier orders sees it; only admins and staff who raise purchase orders book or cancel.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import moment from "moment";
import { Loader2, Truck } from "lucide-react";
import api from "@/lib/api";
import { confirm, toastError, toastSuccess } from "@/lib/feedback";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
const CHECKABLE = ["check", "booked", "in-transit", "cancelling", "booking"];
const Spin = () => <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />;

/** `state` is the supplier order's state: the view is loaded again when it changes. */
export default function SupplierCourier({ orderId, state, canAct = false, vendorHref, onChanged }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(false);
  const path = `/api/supplier-orders/${encodeURIComponent(orderId)}/courier`;

  const load = useCallback(async () => {
    const r = await api.get(path);
    if (r.ok) setData(r.data);
  }, [path]);
  useEffect(() => {
    setOpen(false);
    load();
  }, [load, state]);

  if (!data || (!data.available && !data.shipment)) return null;
  const s = data.shipment;
  const [label, variant] = (s && STATUS[s.status]) || [];

  const act = async (what) => {
    if (what === "cancel" && !(await confirm({ title: `Cancel ${s.name || "the courier"}?`, text: "The money goes back to your Terminal wallet.", confirmText: "Cancel the courier", cancelText: "Keep it", danger: true }))) return;
    setBusy(what);
    const r = await api.post(`${path}/${what}`, {});
    setBusy("");
    if (!r.ok) {
      toastError(r.data?.error || r.error || "That didn't work. Try again.");
      return load();
    }
    setData(r.data);
    if (what === "cancel") toastSuccess("Courier cancelled.");
    onChanged?.(); // the courier's news may have moved the order on (sent / delivered)
  };

  const pickupMissing = !data.canBook && !s && /pickup address/i.test(data.why || "");

  return (
    <section className="space-y-4 rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Truck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span className="font-semibold">Courier</span>
          {s && <Badge variant={variant}>{label}</Badge>}
          {s?.name && <span className="text-muted-foreground">· {s.name}</span>}
          {data.test && <Badge variant="outline">Test account</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          {s && CHECKABLE.includes(s.status) && (
            <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => act("check")}>
              {busy === "check" && <Spin />}Check again
            </Button>
          )}
          {canAct && s?.canCancel && (
            <Button type="button" size="sm" variant="outline" className="text-destructive" disabled={Boolean(busy)} onClick={() => act("cancel")}>
              {busy === "cancel" && <Spin />}Cancel courier
            </Button>
          )}
          {canAct && data.canBook && !open && (
            <Button type="button" size="sm" onClick={() => setOpen(true)}>
              {s ? "Book again" : "Book a courier"}
            </Button>
          )}
        </div>
      </div>

      {data.test && <p className="text-xs text-muted-foreground">This is a Terminal Africa test account: nothing is really collected or charged.</p>}
      {data.chosen && <p className="text-sm text-muted-foreground">The shopper paid {naira(data.chosen.price)} for this part{data.chosen.name ? ` (${data.chosen.name})` : ""}.</p>}
      {!data.canBook && !s && data.why && (
        <p className="text-sm text-muted-foreground">
          {data.why}
          {pickupMissing && vendorHref && (
            <>
              {" "}
              <Link href={vendorHref} className="underline">Open the supplier</Link>
            </>
          )}
        </p>
      )}
      {data.from?.line1 && (
        <p className="text-xs text-muted-foreground">
          Collected from: {[data.from.name, data.from.line1, data.from.city, data.from.state, data.from.zip].filter(Boolean).join(", ")}
        </p>
      )}

      {s && <Shipment s={s} />}
      {open && canAct && data.canBook && (
        <BookForm
          data={data}
          path={path}
          onClose={() => setOpen(false)}
          onBooked={(d) => {
            setData(d);
            setOpen(false);
            toastSuccess("Courier booked.");
            onChanged?.();
          }}
          onProblem={load}
        />
      )}
    </section>
  );
}

function Shipment({ s }) {
  const rows = [
    ["Cost", naira(s.amount)],
    ["Handover", s.handover],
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
        <p className="text-xs text-muted-foreground">The cost isn&apos;t in your books yet. Choose the bank account for your Terminal wallet in Settings → Courier delivery.</p>
      )}
    </div>
  );
}

function BookForm({ data, path, onClose, onBooked, onProblem }) {
  const [to, setTo] = useState(data.to);
  const [offer, setOffer] = useState(null); // { weightKg, rates }
  const [rateId, setRateId] = useState("");
  const [handover, setHandover] = useState("");
  const [busy, setBusy] = useState("");
  const rate = offer?.rates.find((r) => r.id === rateId);
  const option = rate?.handovers.find((h) => h.type === handover);
  const total = (rate?.amount || 0) + (option?.extra || 0);

  const set = (k) => (e) => {
    setTo({ ...to, [k]: e.target.value });
    setOffer(null); // prices are for the address they were asked for
  };
  const pick = (r) => {
    setRateId(r.id);
    setHandover((r.handovers.find((h) => h.type === "pickup") || r.handovers[0])?.type || "");
  };

  const prices = async (e) => {
    e.preventDefault();
    setBusy("prices");
    const r = await api.post(`${path}/quote`, { to });
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || r.error || "Couldn't get prices. Try again.");
    setOffer(r.data);
    // start on the courier the shopper paid for, when it is offered
    const paidFor = String(data.chosen?.name || "").toLowerCase();
    const same = paidFor ? r.data.rates.find((x) => String(x.name || "").toLowerCase() === paidFor) : null;
    if (r.data.rates.length) pick(same || r.data.rates[0]);
  };
  const book = async () => {
    const ok = await confirm({
      title: `Book ${rate.name}?`,
      text: `${naira(total)} is paid from your Terminal Africa wallet. ${option.label}.`,
      confirmText: `Book for ${naira(total)}`,
    });
    if (!ok) return;
    setBusy("book");
    const r = await api.post(`${path}/book`, { rateId, handover });
    setBusy("");
    if (!r.ok) {
      toastError(r.data?.error || r.error || "The courier wasn't booked.");
      setOffer(null);
      return onProblem();
    }
    onBooked(r.data);
  };

  const field = (k, label, props = {}) => (
    <div className={`space-y-1 ${props.wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`so-to-${k}`}>{label}</Label>
      <Input
        id={`so-to-${k}`}
        required={k !== "email"}
        maxLength={props.max || 200}
        type={props.type || "text"}
        inputMode={props.inputMode}
        pattern={props.pattern}
        value={to[k] || ""}
        onChange={set(k)}
      />
    </div>
  );
  return (
    <div className="space-y-4 border-t pt-4">
      <form onSubmit={prices} className="space-y-4">
        <p className="text-sm font-medium">Deliver to (check the customer&apos;s address)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Name", { max: 80 })}
          {field("phone", "Phone", { max: 20, type: "tel" })}
          {field("line1", "Street address", { wide: true })}
          {field("city", "City", { max: 60 })}
          <div className="space-y-1">
            <Label htmlFor="so-to-state">State</Label>
            <select id="so-to-state" required className={SELECT} value={to.state || ""} onChange={set("state")}>
              <option value="">Choose a state</option>
              {(data.states || []).map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          </div>
          {field("zip", "Postal code (6 digits)", { max: 6, inputMode: "numeric", pattern: "\\d{6}" })}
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

      {offer && !offer.rates.length && <p className="text-sm text-muted-foreground">No courier has a price for this route. Check the city, or switch on more couriers in your Terminal Africa account.</p>}
      {offer?.rates.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">The parcel weighs {Number(offer.weightKg || 0).toLocaleString("en-NG")} kg.</p>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {offer.rates.map((r) => (
              <label key={r.id} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${r.id === rateId ? "border-primary bg-card" : "border-border"}`}>
                <input type="radio" name="so-courier-rate" className="mt-1" checked={r.id === rateId} onChange={() => pick(r)} />
                <span className="flex-1">
                  <span className="font-medium">{r.name}</span>
                  <span className="block text-xs text-muted-foreground">{[r.service, r.eta].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="font-medium">{naira(r.amount)}</span>
              </label>
            ))}
          </div>
          {rate && (
            <div className="space-y-1 sm:max-w-sm">
              <Label htmlFor="so-handover">How the courier gets the parcel</Label>
              <select id="so-handover" className={SELECT} value={handover} onChange={(e) => setHandover(e.target.value)}>
                {rate.handovers.map((h) => (
                  <option key={h.type} value={h.type}>
                    {h.label}
                    {h.extra > 0 ? ` (+${naira(h.extra)})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button type="button" disabled={Boolean(busy) || !option} onClick={book}>
            {busy === "book" && <Spin />}
            {busy === "book" ? "Booking…" : `Book and pay ${naira(total)} from the wallet`}
          </Button>
        </div>
      )}
    </div>
  );
}
