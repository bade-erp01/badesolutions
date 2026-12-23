"use client";

// Your pickup address: where couriers collect the orders you send to the business's customers
// (GET / PUT /api/portal/merchant/pickup-address, backend lib/dropship/pickup.js). The business can also set it.

import { useEffect, useState } from "react";
import api from "@/portals/merchant/lib/api";
import { Alert, Button, Card, Field, Input } from "@/portals/merchant/components/ui";

const EMPTY = { name: "", phone: "", line1: "", city: "", state: "", zip: "" };

export default function PickupAddress() {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get("/pickup-address").then((r) => (r.ok ? setView(r.data) : setError(r.error)));
  }, []);

  const edit = () => {
    setForm({ ...EMPTY, ...(view?.address || {}) });
    setSaved(false);
    setError("");
    setEditing(true);
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await api("/pickup-address", { method: "PUT", body: { address: form } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setView(r.data);
    setEditing(false);
    setSaved(true);
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!view) return error ? <Alert>{error}</Alert> : null;
  const a = view.address || EMPTY;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">Pickup address</p>
          {!editing &&
            (view.set ? (
              <p className="text-sm text-p-muted">
                {[a.name, a.phone].filter(Boolean).join(" · ")}
                <br />
                {[a.line1, a.city, a.state, a.zip].filter(Boolean).join(", ")}
              </p>
            ) : (
              <p className="text-sm text-p-muted">Add your pickup address so couriers can collect from you.</p>
            ))}
        </div>
        {!editing && (
          <Button size="sm" variant="outline" onClick={edit}>
            {view.set ? "Change" : "Add address"}
          </Button>
        )}
      </div>
      {saved && <Alert kind="ok">Saved. The business sees your new pickup address.</Alert>}
      {error && <Alert>{error}</Alert>}
      {editing && (
        <form onSubmit={save} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Contact name">
              <Input required maxLength={80} value={form.name} onChange={set("name")} />
            </Field>
            <Field label="Phone">
              <Input required type="tel" maxLength={20} value={form.phone} onChange={set("phone")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Street address">
                <Input required maxLength={200} value={form.line1} onChange={set("line1")} />
              </Field>
            </div>
            <Field label="City">
              <Input required maxLength={60} value={form.city} onChange={set("city")} />
            </Field>
            <Field label="State">
              <select required value={form.state} onChange={set("state")} className="h-12 w-full rounded-xl border border-p-line bg-p-surface px-4 text-[15px] text-p-ink">
                <option value="">Choose a state</option>
                {(view.states || []).map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Postal code" hint="6 digits">
              <Input required maxLength={6} inputMode="numeric" pattern="\d{6}" value={form.zip} onChange={set("zip")} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="success" disabled={busy}>
              {busy ? "Saving…" : "Save address"}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(false)}>
              Back
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
