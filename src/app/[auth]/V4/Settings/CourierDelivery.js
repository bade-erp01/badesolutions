"use client";

// Settings → Courier delivery (backend controllers/courierDelivery.js): the business connects its own
// Terminal Africa account (many couriers, one key), then gives the address parcels are sent from. The
// key is never sent back.

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const SELECT = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const Spin = () => <Loader2 className="mr-1 h-4 w-4 animate-spin" />;

export default function CourierDelivery() {
  const [data, setData] = useState(null);
  const [noWeight, setNoWeight] = useState(0);
  const [banks, setBanks] = useState([]);
  const [changing, setChanging] = useState(false);

  const load = useCallback(async () => {
    const r = await api.get("/api/CourierDelivery");
    if (!r.ok) return ErrorMessage(r.error || "Could not load the courier settings");
    setData(r.data.data);
    setNoWeight(r.data.productsWithoutWeight || 0);
    setBanks(r.data.bankAccounts || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const disconnect = async () => {
    if (!(await confirm({ title: "Disconnect Terminal Africa?", text: "The saved key is deleted.", confirmText: "Disconnect", danger: true }))) return;
    const r = await api.del("/api/CourierDelivery");
    if (!r.ok) return ErrorMessage(r.error || "Could not disconnect");
    setData(r.data.data);
    SuccessToast("Terminal Africa disconnected");
  };

  if (!data) {
    return (
      <div className="flex justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Courier delivery</h2>
        <p className="text-sm text-muted-foreground">
          Offer couriers such as GIG Logistics and Kwik in your online store, through your own Terminal Africa account. Deliveries are paid from your Terminal wallet.
        </p>
      </div>

      <section className="space-y-4 rounded-lg border p-4">
        {data.connected && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
              Terminal Africa
              <Badge variant="secondary">Connected</Badge>
              {data.mode === "test" && <Badge variant="outline">Test account</Badge>}
              <span className="font-normal text-muted-foreground">Key ending {data.keyEnd}</span>
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setChanging((v) => !v)}>
                {changing ? "Cancel" : "Change key"}
              </Button>
              <Button variant="outline" size="sm" onClick={disconnect}>
                Disconnect
              </Button>
            </div>
          </div>
        )}
        {!data.connected || changing ? (
          <KeyForm
            mode={data.mode}
            onDone={(saved) => {
              setData(saved);
              setChanging(false);
              SuccessToast("Terminal Africa connected");
            }}
          />
        ) : (
          <Account key={`${data.mode}:${data.keyEnd}:${data.connectedAt}`} />
        )}
      </section>

      {data.connected && !changing && <SendingForm data={data} noWeight={noWeight} banks={banks} onSaved={setData} />}
    </div>
  );
}

function KeyForm({ mode, onDone }) {
  const [form, setForm] = useState({ key: "", mode });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.put("/api/CourierDelivery/account", form);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not connect to Terminal Africa");
    onDone(r.data.data);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          Open your account at{" "}
          <a href="https://dashboard.terminal.africa" target="_blank" rel="noopener noreferrer" className="underline">
            dashboard.terminal.africa
          </a>
          .
        </li>
        <li>In its Settings, copy your secret key.</li>
        <li>Paste it here.</li>
      </ol>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div className="space-y-1">
          <Label htmlFor="courier-key">Secret key</Label>
          <Input id="courier-key" type="password" autoComplete="off" required value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="courier-mode">Account</Label>
          <select id="courier-mode" className={SELECT} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
            <option value="live">Live</option>
            <option value="test">Test</option>
          </select>
        </div>
      </div>
      <Button type="submit" disabled={busy}>
        {busy && <Spin />}
        {busy ? "Checking the key…" : "Connect"}
      </Button>
      <p className="text-xs text-muted-foreground">We check the key before saving it. It is stored encrypted and never shown again.</p>
    </form>
  );
}

// the wallet and couriers, as they are at Terminal now
function Account() {
  const [info, setInfo] = useState(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(async () => {
    setProblem("");
    const r = await api.get("/api/CourierDelivery/account");
    if (!r.ok) return setProblem(r.error || "Could not load your Terminal Africa account");
    setInfo(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (problem) {
    return (
      <p className="text-sm text-red-600">
        {problem}{" "}
        <button type="button" className="underline" onClick={load}>
          Try again
        </button>
      </p>
    );
  }
  if (!info) return <p className="text-sm text-muted-foreground">Loading your account…</p>;
  const { wallet, carriers } = info;
  return (
    <div className="space-y-3 border-t pt-4 text-sm">
      <p>
        Wallet balance: <strong>{wallet.currency === "NGN" ? naira(wallet.amount) : `${wallet.currency} ${wallet.amount}`}</strong>
        {wallet.amount <= 0 && <span className="text-amber-700"> Top it up at Terminal Africa before booking deliveries.</span>}
      </p>
      <div className="space-y-1">
        <p>Couriers for deliveries in Nigeria:</p>
        {carriers.length ? (
          <div className="flex flex-wrap gap-2">
            {carriers.map((c) => (
              <Badge key={c.slug || c.name} variant="outline">{c.name}</Badge>
            ))}
          </div>
        ) : (
          <p className="text-amber-700">None are switched on.</p>
        )}
        <p className="text-xs text-muted-foreground">Switch couriers on or off in your Terminal Africa account.</p>
      </div>
    </div>
  );
}

function SendingForm({ data, noWeight, banks, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ sender: data.sender, handover: data.handover, defaultWeightKg: String(data.defaultWeightKg), markup: String(data.markup), walletAccountId: data.walletAccountId || "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setSender = (k) => (e) => setForm({ ...form, sender: { ...form.sender, [k]: e.target.value } });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.put("/api/CourierDelivery", form);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not save");
    setForm((f) => ({ ...f, sender: r.data.data.sender }));
    onSaved(r.data.data);
    SuccessToast("Saved");
  };

  const field = (k, label, props) => (
    <div className={`space-y-1 ${props.wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={`courier-${k}`}>{label}</Label>
      <Input id={`courier-${k}`} required maxLength={props.max} type={props.type || "text"} inputMode={props.inputMode} placeholder={props.placeholder} value={form.sender[k]} onChange={setSender(k)} />
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-5 rounded-lg border p-4">
      <div>
        <h3 className="text-sm font-semibold">Where parcels are sent from</h3>
        <p className="text-xs text-muted-foreground">Couriers use this to work out prices and to collect.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Contact person", { max: 80 })}
        {field("phone", "Phone", { max: 20, type: "tel", placeholder: "08031234567" })}
        {field("line1", "Street address", { max: 200, wide: true })}
        {field("city", "City", { max: 60 })}
        <div className="space-y-1">
          <Label htmlFor="courier-state">State</Label>
          <select id="courier-state" className={SELECT} required value={form.sender.state} onChange={setSender("state")}>
            <option value="">Choose a state</option>
            {data.states.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        {field("zip", "Postal code (6 digits)", { max: 6, inputMode: "numeric" })}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">How parcels usually get to the courier</legend>
        {[["collect", "The courier collects them from us"], ["dropoff", "We drop them off"]].map(([v, label]) => (
          <label key={v} className="flex items-center gap-2 text-sm">
            <input type="radio" name="courier-handover" value={v} checked={form.handover === v} onChange={set("handover")} />
            {label}
          </label>
        ))}
        <p className="text-xs text-muted-foreground">You can change it for each order when you book.</p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="courier-weight">Default weight (kg)</Label>
          <Input id="courier-weight" type="number" min="0.1" max="1000" step="0.01" required value={form.defaultWeightKg} onChange={set("defaultWeightKg")} />
          <p className="text-xs text-muted-foreground">
            Used for products without a weight.
            {noWeight > 0 && ` ${noWeight.toLocaleString("en-NG")} product${noWeight === 1 ? "" : "s"} in your online store ${noWeight === 1 ? "has" : "have"} none.`}
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="courier-markup">Add to the courier&apos;s price (₦)</Label>
          <Input id="courier-markup" type="number" min="0" max="1000000" step="0.01" required value={form.markup} onChange={set("markup")} />
          <p className="text-xs text-muted-foreground">For packaging, for example. 0 means shoppers pay the courier&apos;s price.</p>
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="courier-wallet">Bank account for your Terminal wallet</Label>
        <select id="courier-wallet" className={SELECT} value={form.walletAccountId} onChange={set("walletAccountId")}>
          <option value="">Not chosen: courier costs stay out of your books</option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Add a bank account named &quot;Terminal wallet&quot; in BADE and choose it here. Record each top-up as a transfer to it. Each courier you book is then taken from it as a delivery expense.
        </p>
      </div>

      <Button type="submit" disabled={busy}>
        {busy && <Spin />}Save
      </Button>
      <p className="text-xs text-muted-foreground">
        {data.mode === "test"
          ? "With a test account, shoppers don't see couriers. Connect your live account to offer them."
          : "Once saved, shoppers can ask for courier prices at checkout. Book the courier on the order, after you approve it."}
      </p>
    </form>
  );
}
