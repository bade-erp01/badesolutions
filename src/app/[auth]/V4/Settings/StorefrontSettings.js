"use client";

// Settings → Online store → the BADE Store itself (backend controllers/storefrontSettings.js):
// its address (name.badestores.com.ng) and the business's own domains, look, banners, featured
// products, pages, bank details, social links, search, and switching it off. Admins change;
// everyone else sees.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const COLOURS = ["#db2777", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#111827"];
const LAYOUTS = [
  { id: "classic", label: "Classic", hint: "Big banners on top, then all products" },
  { id: "grid", label: "Grid", hint: "Categories first, then a product grid" },
  { id: "minimal", label: "Minimal", hint: "No banners: straight to the products" },
];
const PAGES = [
  ["about", "About us"],
  ["contact", "Contact"],
  ["shipping", "Shipping"],
  ["returns", "Returns"],
  ["terms", "Terms"],
];
const starter = (name) => ({
  about: `${name} sells quality products at fair prices.\n\nWe've served our customers for years and we're glad to serve you online. Every order is packed with care and sent out quickly.`,
  contact: `We're happy to help with orders, delivery and anything else.\n\nCall or message us during business hours, Monday to Saturday.`,
  shipping: `We deliver across Lagos within 1–3 working days, and nationwide within 3–7 working days.\n\nThe delivery fee for your area is shown at checkout. Pickup from our shop is free.`,
  returns: `If an item arrives damaged or isn't what you ordered, contact us within 7 days of delivery and we'll replace it or refund you.\n\nItems must be unused and in their original packaging.`,
  terms: `Prices are in naira and include VAT where it applies. An order is confirmed when we accept it; we'll contact you if anything is out of stock.\n\nBy ordering you agree to these terms and our privacy policy.`,
});
const inputCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

/** What this store has earned from BADE ads (backend lib/store/adEarnings.js). Amounts in naira. */
function AdEarnings() {
  const [e, setE] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/api/v1/billing/ad-host").then((r) => {
      if (r.ok && r.data?.earnings) setE(r.data.earnings);
      else setError(r.data?.error || r.error || "Could not load your ad earnings.");
    });
  }, []);
  const money = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
  const views = (n) => `${Number(n || 0).toLocaleString("en-NG")} view${Number(n) === 1 ? "" : "s"}`;
  const list = (title, rows, amount, when) => rows.length > 0 && (
    <div>
      <h4 className="text-sm font-medium">{title}</h4>
      <ul className="divide-y">
        {rows.map((r) => (
          <li key={r.campaignId || r.reference} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block truncate">{r.kind === "subscription" ? "Used for your BADE subscription" : r.productName || "Sponsored products"}</span>
              <span className="block text-xs text-muted-foreground">{r.kind === "subscription" ? "" : `${views(r.views)} · `}{when(r)}</span>
            </span>
            <span className="shrink-0 tabular-nums">{amount(r)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  if (error) return <p className="text-sm text-muted-foreground">{error}</p>;
  if (!e) return <p className="text-sm text-muted-foreground">Loading your ad earnings…</p>;
  return (
    <section aria-label="Ad earnings" className="max-w-xl space-y-4 border-t pt-4">
      <div className="flex flex-wrap gap-x-10 gap-y-3">
        <div>
          <p className="text-xs text-muted-foreground">Ad earnings balance</p>
          <p className="text-xl font-semibold tabular-nums">{money(e.balance)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Earned so far</p>
          <p className="text-xl font-semibold tabular-nums">{money(e.lifetime)}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">When a campaign ends, {Math.round((e.poolShare || 0) * 100)}% of its price is shared between the stores that showed it, by their share of the views. A visitor counts once a day for each campaign. You can use your balance when you renew your BADE subscription (Settings → Business account).</p>
      {list("Running now", e.running || [], (r) => `about ${money(r.estimate)}`, (r) => `ends ${day(r.endsAt)}`)}
      {list("History", e.history || [], (r) => (r.amount < 0 ? `−${money(-r.amount)}` : money(r.amount)), (r) => day(r.at))}
      {!(e.running || []).length && !(e.history || []).length && <p className="text-sm text-muted-foreground">No ad views yet. Earnings appear here once shoppers see ads on your store.</p>}
    </section>
  );
}

/** Shrinks a picked image (longest side ≤ max px) to a JPEG data URL before upload. */
async function shrink(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function ImagePick({ value, onChange, bizId, disabled, label, wide }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return ErrorMessage("Choose a PNG, JPG or WebP image.");
    if (file.size > 8 * 1024 * 1024) return ErrorMessage("That image is over 8 MB.");
    setBusy(true);
    try {
      const data = await shrink(file, wide ? 1920 : 800);
      const r = await api.post(`/api/images/upload?id=${bizId}&module=Storefront`, { image: [data] });
      if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Upload failed");
      onChange(r.data.data);
    } catch {
      ErrorMessage("Couldn't read that image.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-3">
      <div className={`${wide ? "h-16 w-28" : "h-16 w-16"} shrink-0 overflow-hidden rounded-md border bg-muted`}>
        {value ? <img src={value} alt={label} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={disabled || busy} onClick={() => ref.current && ref.current.click()}>
          {busy ? "Uploading…" : value ? "Change" : "Upload"}
        </Button>
        {value && !disabled && (
          <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => onChange("")}>Remove</Button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pick} />
    </div>
  );
}

const STATUS = {
  active: { label: "Live", cls: "bg-emerald-100 text-emerald-800" },
  pending: { label: "Waiting for DNS", cls: "bg-amber-100 text-amber-900" },
  failed: { label: "Not working", cls: "bg-red-100 text-red-800" },
};

/** Your own domain (backend lib/store/customDomains.js): add, DNS record, check, main address, remove. */
function Domains({ data, onData, ro, savedName }) {
  const [host, setHost] = useState("");
  const [busy, setBusy] = useState("");
  const cd = data.customDomains || {};
  const list = data.settings.domains || [];
  const mainHost = (list.find((d) => d.status === "active") || {}).host;
  const run = async (key, call) => {
    setBusy(key);
    const r = await call();
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    SuccessToast(r.data.message || "Done");
    onData(r.data);
    return true;
  };
  const add = async (e) => {
    e.preventDefault();
    if (await run("add", () => api.post("/api/Storefront/domains", { host: host.trim() }))) setHost("");
  };
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => SuccessToast("Copied"), () => null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Your own domain</CardTitle>
        <CardDescription>
          Use your own web address, like shop.yourbusiness.com, for your store. The secure certificate is free and set up for you. Once it&apos;s live, your {data.rootDomain} address sends shoppers there.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!cd.available ? (
          <p className="text-sm text-muted-foreground">Custom domains aren&apos;t switched on yet. Contact BADE support.</p>
        ) : !savedName ? (
          <p className="text-sm text-muted-foreground">Choose your store&apos;s address above and save first.</p>
        ) : (
          <>
            {list.map((d) => {
              const st = STATUS[d.status] || STATUS.pending;
              return (
                <div key={d.host} className="space-y-3 rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <a href={`https://${d.host}`} target="_blank" rel="noopener noreferrer" className="truncate font-medium hover:underline">{d.host}</a>
                      <span className={`rounded px-2 py-0.5 text-xs ${st.cls}`}>{st.label}</span>
                      {d.host === mainHost && <Badge variant="outline">Main address</Badge>}
                      {d.managed && <Badge variant="outline">Set up by BADE</Badge>}
                    </div>
                    {!ro && (
                      <div className="flex flex-wrap gap-2">
                        {d.status !== "active" && (
                          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`c-${d.host}`, () => api.post("/api/Storefront/domains/check", { host: d.host }))}>
                            {busy === `c-${d.host}` ? "Checking…" : "Check now"}
                          </Button>
                        )}
                        {d.status === "active" && d.host !== mainHost && (
                          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`p-${d.host}`, () => api.post("/api/Storefront/domains/primary", { host: d.host }))}>Make main address</Button>
                        )}
                        {!d.managed && <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          disabled={!!busy}
                          onClick={async () => { if (await confirm({ title: `Disconnect ${d.host}?`, text: "Shoppers using it won't reach your store.", confirmText: "Disconnect", danger: true })) run(`r-${d.host}`, () => api.del(`/api/Storefront/domains?host=${encodeURIComponent(d.host)}`)); }}
                        >
                          Remove
                        </Button>}
                      </div>
                    )}
                  </div>
                  {d.status !== "active" && (
                    <div className="space-y-2 text-sm">
                      <p>Add this record where you manage your domain&apos;s DNS (your registrar, or Cloudflare):</p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="text-muted-foreground">
                            <tr><th className="pr-4 font-medium">Type</th><th className="pr-4 font-medium">Name</th><th className="font-medium">Value / points to</th></tr>
                          </thead>
                          <tbody className="font-mono">
                            <tr>
                              <td className="pr-4">{d.dns.type}</td>
                              <td className="pr-4">{d.dns.name}</td>
                              <td>
                                {d.dns.value}{" "}
                                <button type="button" className="ml-1 font-sans text-primary hover:underline" onClick={() => copy(d.dns.value)}>Copy</button>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      {d.dns.note && <p className="text-xs text-muted-foreground">{d.dns.note}</p>}
                      <p className="text-xs text-muted-foreground">
                        If your domain is on Cloudflare, set the record to &quot;DNS only&quot; (grey cloud). It usually goes live within minutes of adding the record, and can take a few hours. We check each time you open this page.
                      </p>
                      {d.problem && <p className="text-xs text-destructive">{d.problem}</p>}
                    </div>
                  )}
                </div>
              );
            })}
            {!ro && list.length < (cd.max || 3) && (
              <form onSubmit={add} className="flex max-w-xl flex-col gap-2 sm:flex-row">
                <Input placeholder="shop.yourbusiness.com" value={host} onChange={(e) => setHost(e.target.value)} />
                <Button type="submit" disabled={!host.trim() || !!busy}>{busy === "add" ? "Adding…" : "Add domain"}</Button>
              </form>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function StorefrontSettings({ isAdmin, business }) {
  const [data, setData] = useState(null);
  const [f, setF] = useState(null); // the form
  const [saving, setSaving] = useState(false);
  const [nameCheck, setNameCheck] = useState(null);
  const [page, setPage] = useState("about");
  const [catalog, setCatalog] = useState(null);
  const [q, setQ] = useState("");
  const [adHostNote, setAdHostNote] = useState("");
  const [adHostBusy, setAdHostBusy] = useState(false);
  const bizId = business?._id;

  const load = useCallback(async () => {
    const r = await api.get("/api/Storefront");
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    setData(r.data);
    const s = r.data.settings;
    setF({ ...s, name: s.name || r.data.suggestion || "", allowBadeAds: s.allowBadeAds === true, keywords: (s.seo.keywords || []).join(", ") });
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // the name, checked as it's typed
  useEffect(() => {
    if (!f || !data) return;
    const name = f.name.trim().toLowerCase();
    if (!name || name === data.settings.name) return setNameCheck(null);
    const t = setTimeout(async () => {
      const r = await api.get(`/api/Storefront/name-available?name=${encodeURIComponent(name)}`);
      if (r.ok) setNameCheck(r.data);
    }, 400);
    return () => clearTimeout(t);
  }, [f, data]);

  const loadCatalog = useCallback(async () => {
    if (catalog) return;
    const p = await api.get("/api/Products");
    if (!p.ok) return ErrorMessage(p.data?.error || p.error);
    // featured products by product id (the storefront matches its stock rows to them)
    const list = (p.data?.productList || []).filter((x) => !x.isAservice).map((x) => ({ productId: String(x._id), name: x.Name }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    setCatalog({ list });
  }, [catalog]);

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v && v.target ? v.target.value : v }));
  const setIn = (k, sub) => (v) => setF((x) => ({ ...x, [k]: { ...(x[k] || {}), [sub]: v && v.target ? v.target.value : v } }));

  const requestAdHosting = async () => {
    setAdHostBusy(true);
    const r = await api.post("/api/v1/billing/ad-host/request", { note: adHostNote });
    setAdHostBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Could not send your request.");
    setAdHostNote("");
    setData((x) => ({ ...x, settings: { ...x.settings, adHosting: { ...x.settings.adHosting, ...r.data } } }));
    setF((x) => ({ ...x, allowBadeAds: false }));
    SuccessToast(r.data.message || "Request sent to BADE for review.");
  };

  const save = async () => {
    setSaving(true);
    const body = {
      name: f.name.trim().toLowerCase(),
      tagline: f.tagline, layout: f.layout, colour: f.colour, logo: f.logo,
      banners: f.banners, featured: f.featured, pages: f.pages,
      bank: f.bank && f.bank.accountNumber ? f.bank : { accountNumber: "" },
      social: f.social, seo: { title: f.seo.title, description: f.seo.description, keywords: f.keywords },
      closed: f.closed,
      allowBadeAds: f.allowBadeAds === true,
      digitalRefunds: f.digitalRefunds === "beforeDownload" ? "beforeDownload" : "none",
    };
    const r = await api.put("/api/Storefront", body);
    setSaving(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error);
    SuccessToast(r.data.message || "Saved");
    const savedSettings = { ...r.data.settings, allowBadeAds: r.data.settings.allowBadeAds ?? body.allowBadeAds };
    setData({ ...r.data, settings: savedSettings });
    setF({ ...savedSettings, keywords: (savedSettings.seo.keywords || []).join(", ") });
    setNameCheck(null);
  };

  const featuredRows = useMemo(() => {
    if (!catalog) return [];
    const s = q.trim().toLowerCase();
    return catalog.list.filter((x) => !s || String(x.name).toLowerCase().includes(s)).slice(0, 100);
  }, [catalog, q]);

  if (!data || !f) return <p className="text-sm text-muted-foreground">Loading the store settings…</p>;
  const ro = !isAdmin;
  const address = `${f.name.trim().toLowerCase() || "your-name"}.${data.rootDomain}`;
  const banners = f.banners || [];
  const setBanner = (i, k, v) => setF((x) => ({ ...x, banners: x.banners.map((b, j) => (j === i ? { ...b, [k]: v } : b)) }));
  const moveBanner = (i, d) => setF((x) => {
    const b = [...x.banners];
    const j = i + d;
    if (j < 0 || j >= b.length) return x;
    [b[i], b[j]] = [b[j], b[i]];
    return { ...x, banners: b };
  });

  return (
    <div className="space-y-6">
      {/* 1. address + open */}
      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Your store</CardTitle>
            <CardDescription>Your online store&apos;s address, and whether it&apos;s open.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={data.state.open && !f.closed ? "default" : "outline"}>{data.state.open && !f.closed ? "Open" : "Closed"}</Badge>
            {data.url && (
              <a href={data.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">Visit store ↗</a>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2" data-tour="store-address">
            <Label htmlFor="sf-name">Store address</Label>
            <div className="flex max-w-xl items-center rounded-md border">
              <span className="pl-3 text-sm text-muted-foreground">https://</span>
              <input
                id="sf-name"
                className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"
                value={f.name}
                disabled={ro}
                onChange={(e) => set("name")(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30))}
              />
              <span className="pr-3 text-sm text-muted-foreground">.{data.rootDomain}</span>
            </div>
            {nameCheck && (
              <p className={`text-xs ${nameCheck.available ? "text-emerald-600" : "text-destructive"}`}>
                {nameCheck.available ? `${address} is free.` : nameCheck.reason}
              </p>
            )}
            {data.settings.name && f.name !== data.settings.name && (
              <p className="text-xs text-muted-foreground">Your old address will keep working for 90 days and send shoppers to the new one.</p>
            )}
          </div>
          {data.state.reason && data.state.reason !== "switched-off" && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Your store is closed because {data.state.reason === "subscription" ? "your BADE subscription has ended" : data.state.reason === "add-on" ? "the Online store add-on has ended" : "your business is suspended"}. Renew to reopen it.
            </p>
          )}
          <label className="flex max-w-xl items-center justify-between gap-3 rounded-md border px-3 py-2">
            <span className="text-sm">
              <span className="font-medium">Take orders online</span>
              <span className="block text-xs text-muted-foreground">Off: shoppers see a &quot;temporarily closed&quot; page with your contact details.</span>
            </span>
            <Switch checked={!f.closed} disabled={ro} onCheckedChange={(on) => set("closed")(!on)} />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">BADE ads</CardTitle>
          <CardDescription>Apply to earn BADE account credit by hosting sponsored products on your store. BADE reviews each request.</CardDescription>
        </CardHeader>
        <CardContent className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Application status</span>
            <Badge variant={f.adHosting?.status === "approved" ? "default" : f.adHosting?.status === "requested" ? "secondary" : f.adHosting?.status === "rejected" ? "destructive" : "outline"}>
              {({ not_requested: "Not applied", requested: "Pending BADE review", approved: "Approved", rejected: "Not approved" })[f.adHosting?.status || "not_requested"]}
            </Badge>
          </div>
          {f.adHosting?.status === "rejected" && f.adHosting.reviewNote && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">BADE review note: {f.adHosting.reviewNote}</p>
          )}
          {f.adHosting?.status !== "approved" ? (
            <div className="space-y-2">
              <Label htmlFor="ad-host-note">Note for BADE reviewers (optional)</Label>
              <textarea id="ad-host-note" value={adHostNote} maxLength={1000} disabled={ro || adHostBusy || f.adHosting?.status === "requested"} onChange={(e) => setAdHostNote(e.target.value)} rows={3} className="w-full max-w-xl rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Tell us about your store audience or anything reviewers should know." />
              <div>
                <Button type="button" size="sm" disabled={ro || adHostBusy || f.adHosting?.status === "requested"} onClick={requestAdHosting}>{adHostBusy ? "Sending…" : f.adHosting?.status === "rejected" ? "Apply again" : "Request approval"}</Button>
              </div>
            </div>
          ) : (
            <label className="flex max-w-xl items-center justify-between gap-3 rounded-md border px-3 py-2">
              <span className="text-sm">
                <span className="font-medium">Allow BADE ads on my store</span>
                <span className="block text-xs text-muted-foreground">You can switch ad placements off at any time.</span>
              </span>
              <Switch checked={f.allowBadeAds === true} disabled={ro} onCheckedChange={set("allowBadeAds")} aria-label="Allow BADE ads on my store" />
            </label>
          )}
          {data.settings.adHosting?.status === "approved" && <AdEarnings />}
        </CardContent>
      </Card>

      {/* own domains (saved straight away, separately from the Save button) */}
      <Domains
        data={data}
        ro={ro}
        savedName={data.settings.name}
        onData={(d) => {
          setData(d);
          setF((x) => ({ ...x, domains: d.settings.domains }));
        }}
      />

      {/* 2. look */}
      <Card data-tour="store-look">
        <CardHeader>
          <CardTitle className="text-base">Look</CardTitle>
          <CardDescription>Your logo, colour and home page layout.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>Logo</Label>
              <ImagePick value={f.logo || data.businessLogo} onChange={set("logo")} bizId={bizId} disabled={ro} label="Logo" />
              {!f.logo && data.businessLogo && <p className="text-xs text-muted-foreground">Using your business logo. Upload another for the store if you like.</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-tagline">Tagline</Label>
              <Input id="sf-tagline" value={f.tagline} disabled={ro} maxLength={120} onChange={set("tagline")} placeholder="e.g. Original cosmetics at wholesale prices" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Brand colour</Label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOURS.map((c) => (
                <button key={c} type="button" disabled={ro} onClick={() => set("colour")(c)} aria-label={c}
                  className={`h-8 w-8 rounded-full border-2 ${f.colour === c ? "border-foreground" : "border-transparent"}`} style={{ background: c }} />
              ))}
              <input type="color" value={f.colour} disabled={ro} onChange={set("colour")} className="h-8 w-10 cursor-pointer rounded border" aria-label="Pick any colour" />
              <span className="font-mono text-xs text-muted-foreground">{f.colour}</span>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Home page layout</Label>
            <div className="grid gap-3 sm:grid-cols-3">
              {LAYOUTS.map((l) => (
                <button key={l.id} type="button" disabled={ro} onClick={() => set("layout")(l.id)}
                  className={`rounded-lg border p-3 text-left transition ${f.layout === l.id ? "border-primary ring-2 ring-primary/30" : "hover:bg-muted/50"}`}>
                  <span className="block text-sm font-medium">{l.label}</span>
                  <span className="block text-xs text-muted-foreground">{l.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. banners */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Banners</CardTitle>
          <CardDescription>Up to 6 pictures across the top of your home page (Classic layout). Without banners, your products are shown there.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {banners.map((b, i) => (
            <div key={i} className="space-y-3 rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ImagePick value={b.image} onChange={(v) => setBanner(i, "image", v)} bizId={bizId} disabled={ro} label={`Banner ${i + 1}`} wide />
                {!ro && (
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="sm" onClick={() => moveBanner(i, -1)} disabled={i === 0}>↑</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => moveBanner(i, 1)} disabled={i === banners.length - 1}>↓</Button>
                    <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setF((x) => ({ ...x, banners: x.banners.filter((_, j) => j !== i) }))}>Remove</Button>
                  </div>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input value={b.title} disabled={ro} maxLength={80} placeholder="Title" onChange={(e) => setBanner(i, "title", e.target.value)} />
                <Input value={b.subtitle} disabled={ro} maxLength={160} placeholder="Subtitle" onChange={(e) => setBanner(i, "subtitle", e.target.value)} />
                <Input value={b.cta} disabled={ro} maxLength={30} placeholder="Button text (e.g. Shop now)" onChange={(e) => setBanner(i, "cta", e.target.value)} />
                <Input value={b.href} disabled={ro} maxLength={300} placeholder="Link (e.g. /pages/about or https://…)" onChange={(e) => setBanner(i, "href", e.target.value)} />
              </div>
            </div>
          ))}
          {!ro && banners.length < 6 && (
            <Button type="button" variant="outline" onClick={() => setF((x) => ({ ...x, banners: [...(x.banners || []), { image: "", title: "", subtitle: "", cta: "", href: "" }] }))}>Add a banner</Button>
          )}
        </CardContent>
      </Card>

      {/* 4. featured */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Featured products</CardTitle>
          <CardDescription>Up to 24 products shown first on your home page.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!catalog ? (
            <Button type="button" variant="outline" onClick={loadCatalog}>{f.featured.length ? `Edit ${f.featured.length} featured product(s)` : "Choose products"}</Button>
          ) : (
            <>
              <Input placeholder="Search your products" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
              <div className="max-h-64 overflow-y-auto rounded-md border">
                {featuredRows.map((x) => {
                  const on = f.featured.includes(x.productId);
                  return (
                    <label key={x.productId} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted">
                      <input type="checkbox" checked={on} disabled={ro || (!on && f.featured.length >= 24)}
                        onChange={() => set("featured")(on ? f.featured.filter((id) => id !== x.productId) : [...f.featured, x.productId])} />
                      <span className="truncate">{x.name}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">{f.featured.length} of 24 chosen.</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 5. pages */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pages</CardTitle>
          <CardDescription>Plain text. Leave a page empty to hide it. Your privacy policy is written for you from your business details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1">
            {PAGES.map(([k, label]) => (
              <Button key={k} type="button" size="sm" variant={page === k ? "default" : "outline"} onClick={() => setPage(k)}>
                {label}{f.pages[k] ? " ✓" : ""}
              </Button>
            ))}
          </div>
          <textarea
            rows={8}
            value={f.pages[page] || ""}
            disabled={ro}
            maxLength={20000}
            onChange={(e) => setF((x) => ({ ...x, pages: { ...x.pages, [page]: e.target.value } }))}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="Write this page, or start from our suggested text."
          />
          {!ro && !f.pages[page] && (
            <Button type="button" variant="outline" size="sm" onClick={() => setF((x) => ({ ...x, pages: { ...x.pages, [page]: starter(business?.companyName || "We")[page] } }))}>Use suggested text</Button>
          )}
        </CardContent>
      </Card>

      {/* 5b. refunds of digital products */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Refunds of digital products</CardTitle>
          <CardDescription>Shoppers see this rule before they pay. Products you ship are not affected.</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset className="relative space-y-2" disabled={ro}>
            <legend className="sr-only">Refunds of digital products</legend>
            {[
              ["none", "No refunds once paid"],
              ["beforeDownload", "Refunds until the first download"],
            ].map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="sf-digital-refunds"
                  value={value}
                  checked={(f.digitalRefunds || "none") === value}
                  onChange={() => set("digitalRefunds")(value)}
                  className="h-4 w-4 accent-primary"
                />
                {label}
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>

      {/* 6. bank, social, search */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Bank details for transfers</CardTitle>
            <CardDescription>Shown at checkout when shoppers pay by bank transfer.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input value={f.bank?.bank || ""} disabled={ro} maxLength={80} placeholder="Bank" onChange={setIn("bank", "bank")} />
            <Input value={f.bank?.accountName || ""} disabled={ro} maxLength={120} placeholder="Account name" onChange={setIn("bank", "accountName")} />
            <Input value={f.bank?.accountNumber || ""} disabled={ro} inputMode="numeric" maxLength={14} placeholder="Account number (10 digits)" onChange={setIn("bank", "accountNumber")} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Social and WhatsApp</CardTitle>
            <CardDescription>Your WhatsApp number shows a chat button on every page.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input value={f.social?.whatsapp || ""} disabled={ro} maxLength={20} placeholder="WhatsApp number" onChange={setIn("social", "whatsapp")} />
            <Input value={f.social?.instagram || ""} disabled={ro} maxLength={120} placeholder="Instagram @handle" onChange={setIn("social", "instagram")} />
            <Input value={f.social?.facebook || ""} disabled={ro} maxLength={120} placeholder="Facebook page" onChange={setIn("social", "facebook")} />
            <Input value={f.social?.x || ""} disabled={ro} maxLength={120} placeholder="X @handle" onChange={setIn("social", "x")} />
            <Input value={f.social?.tiktok || ""} disabled={ro} maxLength={120} placeholder="TikTok @handle" onChange={setIn("social", "tiktok")} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search engines</CardTitle>
          <CardDescription>How your store appears on Google and when shared.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input value={f.seo?.title || ""} disabled={ro} maxLength={70} placeholder={`Title (default: ${business?.companyName || "your business name"})`} onChange={setIn("seo", "title")} />
          <textarea rows={2} value={f.seo?.description || ""} disabled={ro} maxLength={300} placeholder="A sentence or two about your store"
            onChange={setIn("seo", "description")} className={`${inputCls} h-auto`} />
          <Input value={f.keywords || ""} disabled={ro} placeholder="Keywords, separated by commas" onChange={set("keywords")} />
        </CardContent>
      </Card>

      {isAdmin && (
        <div className="sticky bottom-4 z-10 flex justify-end">
          <Button size="lg" onClick={save} disabled={saving || (nameCheck && nameCheck.available === false)} className="shadow-lg" data-tour="store-save">
            {saving ? "Saving…" : "Save store settings"}
          </Button>
        </div>
      )}
    </div>
  );
}
