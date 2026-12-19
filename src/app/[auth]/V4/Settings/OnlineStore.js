"use client";

// Settings → Online store: the warehouse the store sells from (Business.EcommerceStore, saved
// with PATCH /api/account/:id; moved here from Business account), the price list the store sells
// at, and the store's promotions and coupons (backend controllers/storePromotions.js, lib/store/;
// docs/store-promotions.md).
//   GET    /api/StorePromotions                 { storePriceList, chosen, priceLists, rules }
//   PATCH  /api/StorePriceList    { name }       "" = back to Web Price 1
//   POST   /api/StorePromotions   { rule }
//   PATCH  /api/StorePromotions/:id { rule }
//   DELETE /api/StorePromotions/:id
// Admins change them; everyone else sees them. Promotions apply to the online store only.

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import StorefrontSettings from "./StorefrontSettings";

const DEFAULT_PL = "Web Price 1";
const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const today = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10); // Lagos
const fmtDay = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "—");

const SCOPES = [
  { id: "all", label: "Everything in the store" },
  { id: "categories", label: "Chosen categories" },
  { id: "vendors", label: "Chosen vendors" },
  { id: "products", label: "Chosen products" },
];

function status(rule) {
  const d = today();
  if (!rule.active) return { label: "Off", variant: "outline" };
  if (rule.code && rule.maxUses > 0 && rule.used >= rule.maxUses) return { label: "Used up", variant: "outline" };
  if (rule.startsAt > d) return { label: "Scheduled", variant: "secondary" };
  if (rule.endsAt < d) return { label: "Ended", variant: "outline" };
  return { label: "Running", variant: "default" };
}

function describe(rule, catalog) {
  if (rule.type === "free") {
    const freeName = rule.freeProduct ? (catalog?.products || []).find((p) => p.id === String(rule.freeProduct))?.name || "a chosen product" : "";
    const gift = `buy ${rule.buyQty}, get ${rule.getQty} ${freeName ? `of ${freeName} ` : ""}free`;
    return [gift, rule.freeDelivery ? "free delivery" : ""].filter(Boolean).join(" + ") + (rule.minOrder > 0 ? ` on orders of ${naira(rule.minOrder)}+` : "");
  }
  const off = rule.value > 0 ? (rule.type === "percent" ? `${rule.value}% off` : `${naira(rule.value)} off each piece`) : "";
  const parts = [off, rule.freeDelivery ? "free delivery" : ""].filter(Boolean).join(" + ");
  const conds = [
    rule.minOrder > 0 ? `orders of ${naira(rule.minOrder)}+` : "",
    rule.minQty > 0 ? `${rule.minQty}+ pieces of a product` : "",
  ].filter(Boolean);
  return `${parts}${conds.length ? ` on ${conds.join(", ")}` : ""}`;
}

export default function OnlineStore({ isAdmin, business, stores: storeList }) {
  const [data, setData] = useState(null);
  const warehouses = (Array.isArray(storeList) ? storeList : storeList?.data || []).filter((w) => w && w._id);
  const [storeWh, setStoreWh] = useState(business?.EcommerceStore ? String(business.EcommerceStore) : "");
  const [catalog, setCatalog] = useState(null); // { products, vendors, categories }
  const [editing, setEditing] = useState(null); // null | {} new | rule
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    const r = await api.get("/api/StorePromotions");
    if (!r.ok) {
      setData({ storePriceList: DEFAULT_PL, chosen: false, priceLists: [], rules: [] });
      return ErrorMessage(r.data?.error || r.error);
    }
    setData(r.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // products, vendors and categories for the "chosen ..." scopes (loaded when first needed)
  const loadCatalog = useCallback(async () => {
    if (catalog) return;
    const r = await api.get("/api/Products");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    const products = (r.data?.productList || [])
      .filter((p) => !p.isAservice)
      .map((p) => ({ id: String(p._id), name: p.Name, category: String(p.category || "").trim() }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .map((c) => ({ id: c, name: c }));
    const vendors = (r.data?.vendorList || [])
      .map((v) => ({ id: String(v._id), name: v.Name }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    setCatalog({ products, vendors, categories });
  }, [catalog]);

  const setWarehouse = async (id) => {
    if (!business?._id) return ErrorMessage("Business ID missing");
    const before = storeWh;
    setStoreWh(id);
    setBusy("wh");
    const r = await api.patch(`/api/account/${business._id}`, { EcommerceStore: id });
    setBusy(null);
    if (!r.ok) {
      setStoreWh(before);
      return ErrorMessage(r.data?.error || r.data?.message || r.error);
    }
    SuccessToast("Online store warehouse saved");
  };

  const setPriceList = async (name) => {
    setBusy("pl");
    const r = await api.patch("/api/StorePriceList", { name });
    setBusy(null);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    setData((d) => ({ ...d, ...r.data }));
    SuccessToast(r.data?.message || "Saved");
  };

  const toggle = async (rule) => {
    setBusy(rule._id);
    const r = await api.patch(`/api/StorePromotions/${rule._id}`, { ...rule, active: !rule.active });
    setBusy(null);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    setData((d) => ({ ...d, rules: d.rules.map((x) => (x._id === rule._id ? r.data.data : x)) }));
    SuccessToast(r.data.data.active ? `${rule.name} is on` : `${rule.name} is off`);
  };

  const remove = async () => {
    const rule = deleting;
    setBusy(rule._id);
    const r = await api.del(`/api/StorePromotions/${rule._id}`);
    setBusy(null);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    setDeleting(null);
    setData((d) => ({ ...d, rules: d.rules.filter((x) => x._id !== rule._id) }));
    SuccessToast(`${rule.name} deleted`);
  };

  const saved = (rule, isNew) => {
    setData((d) => ({ ...d, rules: isNew ? [...d.rules, rule] : d.rules.map((x) => (x._id === rule._id ? rule : x)) }));
    setEditing(null);
  };

  const rules = useMemo(() => {
    const order = { Running: 0, Scheduled: 1, "Used up": 2, Off: 3, Ended: 4 };
    return [...(data?.rules || [])].sort((a, b) => order[status(a).label] - order[status(b).label] || String(b.startsAt).localeCompare(String(a.startsAt)));
  }, [data]);

  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const plOptions = data.priceLists.includes(DEFAULT_PL) ? data.priceLists : [DEFAULT_PL, ...data.priceLists];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Online store</h2>
        <p className="text-sm text-muted-foreground max-w-3xl">
          The prices your online store sells at, and its promotions and coupon codes. Promotions apply to the online store
          only, never to orders raised in the ERP.
        </p>
      </div>

      {!isAdmin && (
        <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Only an admin can change the online store&apos;s prices and promotions.
        </p>
      )}

      {/* the BADE Store: address, look, banners, pages, bank, social, search */}
      <StorefrontSettings isAdmin={isAdmin} business={business} />

      <AdCampaigns isAdmin={isAdmin} />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Store warehouse</CardTitle>
          <CardDescription>The warehouse the online store sells from. The P.O.S uses it too unless it has its own (Business account → P.O.S).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-sm space-y-2">
            <Label htmlFor="store-wh">Warehouse</Label>
            <select id="store-wh" className={selectCls} value={storeWh} disabled={!isAdmin || busy === "wh"} onChange={(e) => setWarehouse(e.target.value)}>
              <option value="">Select a warehouse</option>
              {warehouses.map((w) => (
                <option key={w._id} value={String(w._id)}>
                  {w.WHName || w.name || "Unnamed warehouse"}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Store price list</CardTitle>
          <CardDescription>
            The price list the store sells at. A product with no price on it isn&apos;t sold online.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-sm space-y-2">
            <Label htmlFor="store-pl">Price list</Label>
            <select
              id="store-pl"
              className={selectCls}
              value={data.storePriceList}
              disabled={!isAdmin || busy === "pl"}
              onChange={(e) => setPriceList(e.target.value === DEFAULT_PL && !data.priceLists.includes(DEFAULT_PL) ? "" : e.target.value)}
            >
              {plOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                  {n === DEFAULT_PL && !data.chosen ? " (default)" : ""}
                </option>
              ))}
            </select>
            {!data.priceLists.includes(data.storePriceList) && (
              <p className="text-xs text-amber-600">
                &ldquo;{data.storePriceList}&rdquo; isn&apos;t one of your price lists, so nothing is for sale online. Choose one of yours.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Promotions and coupons</CardTitle>
            <CardDescription className="max-w-2xl">
              A promotion without a code applies to everyone; one with a code only when the shopper enters it. A shopper
              gets the better of a product&apos;s own promo and your promotions (never both), and the biggest promotion wins.
            </CardDescription>
          </div>
          {isAdmin && (
            <Button
              className="w-full shrink-0 sm:w-auto"
              onClick={() => {
                setEditing({});
                loadCatalog();
              }}
            >
              Add promotion
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Promotion</TableHead>
                  <TableHead>Applies to</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  {isAdmin && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                      No promotions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  rules.map((r) => {
                    const s = status(r);
                    return (
                      <TableRow key={r._id} className={busy === r._id ? "opacity-60" : ""}>
                        <TableCell>
                          <div className="font-medium">{r.name}</div>
                          <div className="text-xs text-muted-foreground">{describe(r, catalog)}</div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {r.scope === "all" ? "Everything" : `${r.targets.length} ${r.scope === "categories" ? "categor" + (r.targets.length === 1 ? "y" : "ies") : r.scope.slice(0, -1) + (r.targets.length === 1 ? "" : "s")}`}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm">
                          {fmtDay(r.startsAt)} – {fmtDay(r.endsAt)}
                        </TableCell>
                        <TableCell className="text-sm">
                          {r.code ? (
                            <div>
                              <span className="font-mono font-medium">{r.code}</span>
                              <div className="text-xs text-muted-foreground">
                                used {r.used}
                                {r.maxUses > 0 ? ` of ${r.maxUses}` : ""}
                                {r.maxUsesPerCustomer > 0 ? ` · ${r.maxUsesPerCustomer} per customer` : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Automatic</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {isAdmin && (
                              <Switch checked={r.active} disabled={busy === r._id} onCheckedChange={() => toggle(r)} aria-label={`Switch ${r.name} on or off`} />
                            )}
                            <Badge variant={s.variant}>{s.label}</Badge>
                          </div>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy === r._id}
                                onClick={() => {
                                  setEditing(r);
                                  loadCatalog();
                                }}
                              >
                                Edit
                              </Button>
                              <Button size="sm" variant="ghost" className="text-destructive" disabled={busy === r._id} onClick={() => setDeleting(r)}>
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Developers isAdmin={isAdmin} />

      {editing && <RuleDialog rule={editing} catalog={catalog} onClose={() => setEditing(null)} onSaved={saved} />}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleting?.name}?</DialogTitle>
            <DialogDescription>
              The store stops applying it at once. Orders already placed keep their discount. To pause it instead, switch it off.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={busy === deleting?._id} onClick={remove}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdCampaigns({ isAdmin }) {
  const [data, setData] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [find, setFind] = useState("");
  const [days, setDays] = useState(1);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const r = await api.get("/api/v1/billing/ad-campaigns");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not load ad campaigns.");
    setData(r.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const products = data?.products || [];
  const maxProducts = data?.maxProducts || 5;
  const shown = products.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()));
  const toggle = (id) => setChosen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < maxProducts ? [...ids, id] : ids));

  const submit = async () => {
    setBusy("submit");
    const r = await api.post("/api/v1/billing/ad-campaigns", { storeProductIds: chosen, days: Number(days) });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not submit the campaign.");
    SuccessToast("Campaign sent to BADE for approval. Payment is requested only after approval.");
    setChosen([]);
    setFind("");
    load();
  };

  const pay = async (campaign) => {
    setBusy(`pay-${campaign.id}`);
    const r = await api.post(`/api/v1/billing/ad-campaigns/${campaign.id}/pay`, {});
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not start campaign payment.");
    if (r.data?.url) window.location.assign(r.data.url);
    else ErrorMessage("Payment checkout link was not returned.");
  };

  const label = (status) => ({ requested: "Waiting for BADE review", approved_unpaid: "Approved · payment due", paid: "Paid", active: "Running", rejected: "Not approved", ended: "Ended" })[status] || status;
  const variant = (status) => status === "active" || status === "paid" ? "default" : status === "rejected" ? "destructive" : "secondary";
  const total = Number(data?.dailyRate || 1000) * Number(days || 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Advertise in BADE stores</CardTitle>
        <CardDescription>Choose up to {maxProducts} online products, shown together as one ad, and the campaign length. BADE reviews your request before payment. Approved campaigns cost {naira(data?.dailyRate || 1000)} per day in total, for up to {data?.maxDays || 7} days.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!isAdmin && <p className="text-sm text-muted-foreground">Only a business admin can submit ad campaigns.</p>}
        {isAdmin && (
          <div className="max-w-3xl space-y-3">
            <fieldset className="space-y-2" disabled={busy !== ""}>
              <legend className="text-sm font-medium">Products to advertise ({chosen.length} of {maxProducts})</legend>
              {products.length > 8 && <Input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a product" aria-label="Find a product" />}
              <div className="max-h-60 divide-y overflow-y-auto rounded-md border">
                {data && products.length === 0 && <p className="p-3 text-sm text-muted-foreground">No products can be advertised yet. They need stock and an online selling price.</p>}
                {products.length > 0 && shown.length === 0 && <p className="p-3 text-sm text-muted-foreground">No product matches.</p>}
                {shown.map((p) => {
                  const on = chosen.includes(p.id);
                  const full = !on && chosen.length >= maxProducts;
                  return (
                    <label key={p.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${full ? "opacity-50" : "cursor-pointer"}`}>
                      <input type="checkbox" className="h-4 w-4" checked={on} disabled={full} onChange={() => toggle(p.id)} />
                      <span className="min-w-0 truncate">{p.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-32 space-y-2">
                <Label htmlFor="ad-campaign-days">Days</Label>
                <Input id="ad-campaign-days" type="number" min="1" max={data?.maxDays || 7} step="1" value={days} disabled={busy !== ""} onChange={(e) => setDays(Math.min(data?.maxDays || 7, Math.max(1, Number(e.target.value) || 1)))} />
              </div>
              <Button type="button" disabled={!chosen.length || busy !== "" || !data} onClick={submit}>{busy === "submit" ? "Submitting…" : `Submit · ${naira(total)}`}</Button>
            </div>
          </div>
        )}
        <div className="divide-y border-t">
          {(data?.requests || []).length === 0 && <p className="py-4 text-sm text-muted-foreground">No campaign requests yet.</p>}
          {(data?.requests || []).map((campaign) => (
            <div key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{campaign.productName} · {campaign.days} day{campaign.days === 1 ? "" : "s"}</p>
                {campaign.products?.length > 1 && <p className="text-xs text-muted-foreground">{campaign.products.map((p) => p.name).join(", ")}</p>}
                <p className="text-xs text-muted-foreground">Campaign total: {naira(campaign.amount)}{campaign.reviewNote ? ` · ${campaign.reviewNote}` : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={variant(campaign.status)}>{label(campaign.status)}</Badge>
                {campaign.status === "approved_unpaid" && <Button size="sm" disabled={busy !== ""} onClick={() => pay(campaign)}>{busy === `pay-${campaign.id}` ? "Opening…" : `Pay ${naira(campaign.amount)}`}</Button>}
              </div>
            </div>
          ))}
        </div>
        {(data?.campaigns || []).length > 0 && <p className="text-xs text-muted-foreground">Paid campaigns run only for the approved dates and appear on opted-in stores other than your own.</p>}
      </CardContent>
    </Card>
  );
}

/* ---------- Developers: the Store API / @bade/store-sdk (backend controllers/storeDevelopers.js) ---------- */
function Developers({ isAdmin }) {
  const [d, setD] = useState(null);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.get("/api/StoreDevelopers").then((r) => setD(r.ok ? r.data : { error: r.data?.error || r.error }));
  }, []);
  if (!d) return null;
  // hidden until BADE switches the developer API on (backend lib/store/developerAccess.js)
  if (d.error || d.enabled === false) return null;

  const copy = (text, what) => {
    navigator.clipboard?.writeText(text).then(() => SuccessToast(`${what} copied`), () => {});
  };
  const save = async (origins) => {
    setBusy(true);
    const r = await api.put("/api/StoreDevelopers", { origins });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    setD(r.data);
    setAdding("");
    SuccessToast(r.data.message || "Saved");
  };
  const add = (e) => {
    e.preventDefault();
    const v = adding.trim();
    if (!v) return;
    save([...d.origins, v]);
  };

  const Row = ({ label, value, what }) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
        <Button type="button" variant="outline" onClick={() => copy(value, what)}>Copy</Button>
      </div>
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Developers</CardTitle>
        <CardDescription className="max-w-3xl">
          Build your own online store or shopping app on your BADE data with the Store API and the{" "}
          <span className="font-mono">@bade/store-sdk</span> package. Orders, customers, prices and stock stay in BADE.{" "}
          <a href={d.docs || "/developers"} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Developer guide</a>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <Row label="Store ID" value={d.storeId} what="Store ID" />
          <Row label="API address" value={d.apiBase} what="API address" />
        </div>
        <div className="space-y-1">
          <Label>Install</Label>
          <pre className="overflow-x-auto rounded-md border bg-muted/40 px-3 py-2 text-xs">{`npm install @bade/store-sdk

import { createStore } from "@bade/store-sdk";
const store = createStore({ storeId: "${d.storeId}" });`}</pre>
        </div>

        <div className="space-y-2">
          <Label>Web addresses allowed to use your store</Label>
          <p className="text-xs text-muted-foreground max-w-3xl">
            Browsers can only call your store from these addresses (https; http://localhost for testing). Your apps on phones and
            servers don&apos;t need to be listed. Up to {d.maxOrigins}.
          </p>
          {d.origins.length === 0 ? (
            <p className="text-sm text-muted-foreground">None yet.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {d.origins.map((o) => (
                <li key={o} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="font-mono break-all">{o}</span>
                  {isAdmin && (
                    <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => save(d.origins.filter((x) => x !== o))}>
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isAdmin && d.origins.length < d.maxOrigins && (
            <form onSubmit={add} className="flex max-w-xl gap-2">
              <Input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="https://shop.example.com" />
              <Button type="submit" disabled={busy || !adding.trim()}>Add</Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- add / edit a promotion ---------- */
function RuleDialog({ rule, catalog, onClose, onSaved }) {
  const isNew = !rule._id;
  const [f, setF] = useState(() => ({
    name: rule.name || "",
    active: rule.active !== false,
    type: rule.type || "percent",
    value: rule.value ?? "",
    scope: rule.scope || "all",
    targets: rule.targets || [],
    startsAt: rule.startsAt || today(),
    endsAt: rule.endsAt || "",
    minOrder: rule.minOrder || "",
    minQty: rule.minQty || "",
    code: rule.code || "",
    maxUses: rule.maxUses || "",
    maxUsesPerCustomer: rule.maxUsesPerCustomer || "",
    freeDelivery: rule.freeDelivery === true,
    buyQty: rule.buyQty || "",
    getQty: rule.getQty || "",
    freeProduct: rule.freeProduct || "", // "" = the same product
  }));
  const [saving, setSaving] = useState(false);
  const isFree = f.type === "free";
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e && e.target ? e.target.value : e }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const body = { ...f, code: f.code.trim(), targets: f.scope === "all" ? [] : f.targets, ...(isFree ? { scope: "products", value: 0 } : {}) };
    const r = isNew ? await api.post("/api/StorePromotions", body) : await api.patch(`/api/StorePromotions/${rule._id}`, body);
    setSaving(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    SuccessToast(r.data?.message || "Saved");
    onSaved(r.data.data, isNew);
  };

  const scope = isFree ? "products" : f.scope;
  const options = scope === "all" ? [] : catalog ? catalog[scope] : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isNew ? "Add promotion" : `Edit ${rule.name}`}</DialogTitle>
          <DialogDescription>Applies to the online store only.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="pr-name">Name</Label>
            <Input id="pr-name" value={f.name} onChange={set("name")} placeholder="December sale" maxLength={80} required />
          </div>

          {/* the discount */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pr-type">Discount</Label>
              <select
                id="pr-type"
                className={selectCls}
                value={f.type}
                onChange={(e) => setF((x) => ({ ...x, type: e.target.value, ...(e.target.value === "free" && x.scope !== "products" ? { scope: "products", targets: [] } : {}) }))}
              >
                <option value="percent">Percent off</option>
                <option value="amount">Naira off each piece</option>
                <option value="free">Free items (buy X, get Y free)</option>
              </select>
            </div>
            {!isFree && (
              <div className="space-y-2">
                <Label htmlFor="pr-value">{f.type === "percent" ? "Percent (%)" : "Naira (₦)"}</Label>
                <Input id="pr-value" type="number" min="0" max={f.type === "percent" ? 100 : undefined} step="any" value={f.value} onChange={set("value")} placeholder={f.type === "percent" ? "10" : "500"} />
              </div>
            )}
          </div>
          {isFree && (
            <div className="space-y-3 rounded-md border p-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pr-buy">Buy (pieces)</Label>
                  <Input id="pr-buy" type="number" min="1" step="1" value={f.buyQty} onChange={set("buyQty")} placeholder="10" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-get">Get free (pieces)</Label>
                  <Input id="pr-get" type="number" min="1" step="1" value={f.getQty} onChange={set("getQty")} placeholder="1" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pr-freeprod">What is free</Label>
                <select id="pr-freeprod" className={selectCls} value={f.freeProduct} onChange={set("freeProduct")}>
                  <option value="">The same product</option>
                  {(catalog?.products || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-muted-foreground">
                It repeats: buy {Number(f.buyQty) > 0 ? Number(f.buyQty) * 2 : 20}, get {Number(f.getQty) > 0 ? Number(f.getQty) * 2 : 2} free. Free items are added to the order as FOC at ₦0, as far as stock goes, so what is given free needs an FOC product (Products → the product → Create FOC).
              </p>
            </div>
          )}
          <label className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
            <span className="text-sm">
              <span className="font-medium">Free delivery</span>
              <span className="block text-xs text-muted-foreground">Waive the delivery fee when this promotion&apos;s conditions are met.</span>
            </span>
            <Switch checked={f.freeDelivery} onCheckedChange={set("freeDelivery")} />
          </label>

          {/* what it applies to */}
          <div className="space-y-2">
            <Label htmlFor="pr-scope">{isFree ? "Products to buy" : "Applies to"}</Label>
            {!isFree && (
              <select id="pr-scope" className={selectCls} value={f.scope} onChange={(e) => setF((x) => ({ ...x, scope: e.target.value, targets: [] }))}>
                {SCOPES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
            {scope !== "all" && <TargetPicker options={options} value={f.targets} onChange={(targets) => setF((x) => ({ ...x, targets }))} />}
          </div>

          {/* when */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pr-start">Starts</Label>
              <Input id="pr-start" type="date" value={f.startsAt} onChange={set("startsAt")} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pr-end">Ends (included)</Label>
              <Input id="pr-end" type="date" value={f.endsAt} min={f.startsAt} onChange={set("endsAt")} required />
            </div>
          </div>

          {/* conditions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pr-minorder">Minimum order (₦)</Label>
              <Input id="pr-minorder" type="number" min="0" step="any" value={f.minOrder} onChange={set("minOrder")} placeholder="None" />
              <p className="text-xs text-muted-foreground">The order&apos;s items at full price.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pr-minqty">Minimum pieces of a product</Label>
              <Input id="pr-minqty" type="number" min="0" step="1" value={f.minQty} onChange={set("minQty")} placeholder="None" />
            </div>
          </div>

          {/* coupon */}
          <div className="space-y-3 rounded-md border p-3">
            <div className="space-y-2">
              <Label htmlFor="pr-code">Coupon code</Label>
              <Input
                id="pr-code"
                value={f.code}
                onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30) }))}
                placeholder="Leave empty: applies to everyone automatically"
                className="font-mono"
              />
            </div>
            {f.code && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pr-maxuses">Total uses</Label>
                  <Input id="pr-maxuses" type="number" min="0" step="1" value={f.maxUses} onChange={set("maxUses")} placeholder="No limit" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-maxper">Uses per customer</Label>
                  <Input id="pr-maxper" type="number" min="0" step="1" value={f.maxUsesPerCustomer} onChange={set("maxUsesPerCustomer")} placeholder="No limit" />
                </div>
                {!isNew && <p className="text-xs text-muted-foreground sm:col-span-2">Used {rule.used || 0} time(s) so far.</p>}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={f.active} onCheckedChange={set("active")} />
            {f.active ? "On" : "Off (saved, not applied)"}
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : isNew ? "Add promotion" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* a searchable checklist of categories / vendors / products */
function TargetPicker({ options, value, onChange }) {
  const [q, setQ] = useState("");
  if (!options) return <p className="text-xs text-muted-foreground">Loading the list…</p>;
  const chosen = new Set(value.map((v) => String(v).toLowerCase()));
  const s = q.trim().toLowerCase();
  const shown = options.filter((o) => !s || String(o.name).toLowerCase().includes(s)).slice(0, 200);
  const flip = (id) => onChange(chosen.has(String(id).toLowerCase()) ? value.filter((v) => String(v).toLowerCase() !== String(id).toLowerCase()) : [...value, id]);
  const names = options.filter((o) => chosen.has(String(o.id).toLowerCase())).map((o) => o.name);
  return (
    <div className="space-y-2 rounded-md border p-2">
      <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-52 overflow-y-auto">
        {shown.length === 0 ? (
          <p className="p-2 text-sm text-muted-foreground">Nothing matches.</p>
        ) : (
          shown.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
              <input type="checkbox" checked={chosen.has(String(o.id).toLowerCase())} onChange={() => flip(o.id)} />
              <span className="min-w-0 truncate">{o.name}</span>
            </label>
          ))
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {names.length ? `${names.length} chosen: ${names.slice(0, 5).join(", ")}${names.length > 5 ? "…" : ""}` : "None chosen yet."}
        {options.length > 200 && !s ? " Search to see more." : ""}
      </p>
    </div>
  );
}
