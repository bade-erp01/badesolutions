"use client";

// Sign up by niche (backend lib/niches.js, from Dec 2026): 1. what the business will use BADE for
// (one or more niches) → 2. the apps it gets, how many users, the price → 3. the business's
// details → the setup link (emailed; straight there with Google) → the setup page
// (/auth/SetUp/<token>), where it chooses monthly or yearly and pays or starts its free month.
// E.R.P. has no self-serve price: it opens a request form for the sales team instead.
// The backend prices everything itself: the figures here are only shown.

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, CalendarCheck, Check, Loader2, Repeat, ShoppingBag, Store, Users } from "lucide-react";
import api, { API_URL } from "@/lib/api";
import { referralCode, rememberReferral } from "@/lib/referral";
import GoogleButton from "@/components/GoogleButton";
import Nav1 from "@/app/Components/Nav1";
import TermsAndConditionsLink from "@/app/Components/TermsAndCondition";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ICONS = { hr: Users, retail: ShoppingBag, store: Store, subscriptions: Repeat, events: CalendarCheck, erp: Building2 };
const APP_NAMES = {
  // the Human Resources app, listed by what it does
  hr: ["Staff records and departments", "Leave and time-off", "Payroll and payslips", "Recruitment with your own careers page", "Staff appraisals", "Team tasks"],
  store: "Stores: stock in your warehouses",
  product: "Products and price lists",
  crm: "Customers (CRM)",
  payment: "Cash Register: payments and invoices",
  subscription: "Subscriptions: recurring billing",
  contract: "Contracts and instalments",
  events: "Events & Ticketing",
  accounting: "Accounting",
  expense: "Expenses",
  asset: "Asset Register",
  helpdesk: "Help Desk",
};
const ADDON_NAMES = { 900070: "Field sales", 900080: "Your online store website", 900003: "Delivery app (add drivers as you need them)", 900030: "", 900060: "", 900050: "" };

const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;

// the email inside Google's ID token, to show it (the backend checks the token itself)
const googleEmail = (credential) => {
  try {
    return JSON.parse(atob(credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || "";
  } catch {
    return "";
  }
};

export default function GetStarted() {
  const params = useSearchParams();
  const router = useRouter();
  const [niches, setNiches] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [chosen, setChosen] = useState([]);
  const [step, setStep] = useState(1);
  const [users, setUsers] = useState("");
  const [erp, setErp] = useState(false);

  useEffect(() => {
    rememberReferral();
    let cancelled = false;
    api.get("/api/v1/niches").then((r) => {
      if (cancelled) return;
      if (!r.ok) return setLoadError("We couldn't load the options. Refresh the page to try again.");
      const list = r.data?.niches || [];
      setNiches(list);
      // /get-started?niche=hr (a module's landing page) starts with it chosen
      const want = String(params.get("niche") || "").toLowerCase();
      if (want === "erp") setErp(true);
      else if (list.some((n) => n.id === want && n.selfServe)) setChosen([want]);
    });
    return () => {
      cancelled = true;
    };
  }, [params]);

  const selected = useMemo(() => (niches || []).filter((n) => chosen.includes(n.id)), [niches, chosen]);
  const included = selected.length ? Math.max(...selected.map((n) => n.users)) : 0;
  const userCount = Math.max(included, parseInt(users, 10) || included);
  const extraUserMonthly = selected[0]?.extraUserMonthly || 1000;
  const vatRate = selected[0]?.vatRate ?? 0.075;
  // prices include VAT (backend lib/niches.js)
  const monthly = selected.reduce((s, n) => s + n.monthly, 0) + (userCount - included) * extraUserMonthly;
  const yearlyMonths = selected[0]?.yearlyMonthsCharged || 12;
  const yearlyFull = monthly * yearlyMonths;
  // 5% off the first 2 yearly payments, but not on the Online store's own price (backend lib/niches.js)
  const discountRate = Math.max(0, ...selected.map((n) => n.yearlyDiscountRate || 0));
  const undiscounted = selected.filter((n) => !n.yearlyDiscount).reduce((s, n) => s + n.monthly * yearlyMonths, 0);
  const yearlyOff = discountRate ? Math.round(Math.max(0, yearlyFull - undiscounted) * discountRate) : 0;
  const yearly = yearlyFull - yearlyOff;
  const discountYears = selected[0]?.yearlyDiscountPayments || 2;
  const freeMonth = selected.length > 0 && selected.every((n) => n.freeMonth);
  const apps = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const n of selected) {
      for (const a of n.apps) {
        const k = a.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(...[].concat(APP_NAMES[k] || a));
        }
      }
      for (const a of n.addOns || []) {
        const name = ADDON_NAMES[a.id];
        if (name && !seen.has(`addon:${a.id}`)) {
          seen.add(`addon:${a.id}`);
          out.push(a.units && a.id === 900070 ? `${name}: ${a.units} sales reps included` : name);
        }
      }
    }
    return out;
  }, [selected]);

  const toggle = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-white">
      <Nav1 />
      <main className="flex flex-1 justify-center px-4 py-8 sm:py-14">
        <div className="w-full max-w-5xl">
          {erp ? (
            <ErpRequest onBack={() => setErp(false)} />
          ) : step === 1 ? (
            <section>
              <p className="text-sm text-emerald-400">Step 1 of 3</p>
              <h1 className="mt-1 text-3xl font-semibold">What will you use BADE for?</h1>
              <p className="mt-2 max-w-2xl text-sm text-zinc-400">
                Pick one or more. You only get, and pay for, the apps your business needs. You can add more later.
              </p>
              {loadError && <p className="mt-6 rounded-md border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{loadError}</p>}
              {!niches && !loadError && (
                <p className="mt-8 flex items-center gap-2 text-sm text-zinc-400"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
              )}
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(niches || []).map((n) => {
                  const Icon = ICONS[n.id] || Building2;
                  const on = chosen.includes(n.id);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      data-niche={n.id}
                      aria-pressed={n.selfServe ? on : undefined}
                      onClick={() => (n.selfServe ? toggle(n.id) : setErp(true))}
                      className={`relative flex flex-col rounded-2xl border p-5 text-left transition ${on ? "border-emerald-500 bg-emerald-500/10" : "border-zinc-800 bg-zinc-900 hover:border-zinc-600"}`}
                    >
                      {on && <Check className="absolute right-4 top-4 h-5 w-5 text-emerald-400" aria-hidden="true" />}
                      {n.promo && (
                        <span className="absolute right-12 top-4 inline-flex items-center gap-1 rounded-full bg-[#1D9BF0] py-0.5 pl-1 pr-2.5 text-xs font-bold text-white">
                          <BadgeCheck className="h-4 w-4 fill-white text-[#1D9BF0]" aria-hidden="true" />
                          {n.promo}
                        </span>
                      )}
                      <Icon className="h-7 w-7 text-emerald-400" aria-hidden="true" />
                      <span className="mt-3 text-lg font-semibold">{n.name}</span>
                      <span className="mt-1 text-sm text-zinc-400">{n.description}</span>
                      <span className="mt-4 text-sm">
                        {n.selfServe ? (
                          <>
                            <span className="font-semibold">{naira(n.monthly)}</span>
                            <span className="text-zinc-400"> / month · {n.users} user{n.users === 1 ? "" : "s"}</span>
                          </>
                        ) : (
                          <span className="font-semibold text-emerald-400">Talk to sales →</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-8 flex justify-end">
                <Button size="lg" className="bg-emerald-500 text-black hover:bg-emerald-400" disabled={!chosen.length} onClick={() => setStep(2)}>
                  Continue<ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </section>
          ) : step === 2 ? (
            <section className="mx-auto max-w-2xl">
              <button type="button" onClick={() => setStep(1)} className="mb-4 flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Change</button>
              <p className="text-sm text-emerald-400">Step 2 of 3</p>
              <h1 className="mt-1 text-3xl font-semibold">Your setup</h1>
              <p className="mt-2 text-sm text-zinc-400">{selected.map((n) => n.name).join(" + ")}</p>
              <Card className="mt-6 border-zinc-800 bg-zinc-900 text-white">
                <CardHeader>
                  <CardTitle className="text-base">What you get</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <ul className="space-y-2 text-sm">
                    {apps.map((a) => (
                      <li key={a} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />{a}</li>
                    ))}
                  </ul>
                  <div className="space-y-2">
                    <Label htmlFor="users">How many people will use BADE?</Label>
                    <Input
                      id="users"
                      type="number"
                      inputMode="numeric"
                      min={included}
                      max={500}
                      value={users === "" ? included : users}
                      onChange={(e) => setUsers(e.target.value)}
                      className="max-w-[140px] border-zinc-700 bg-zinc-950"
                    />
                    <p className="text-xs text-zinc-400">
                      {included} included. Each extra user is {naira(extraUserMonthly)} a month.
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm">
                    <p>
                      <span className="text-2xl font-semibold">{naira(monthly)}</span> a month
                    </p>
                    <p className="mt-1 text-zinc-400">
                      or {naira(yearly)} a year
                      {yearlyOff > 0 ? ` (${Math.round(discountRate * 100)}% off, saving ${naira(yearlyOff)}, for your first ${discountYears} years; then ${naira(yearlyFull)})` : ""}. Both include {Math.round(vatRate * 1000) / 10}% VAT.
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">You choose monthly or yearly when you finish setting up.</p>
                    {freeMonth && <p className="mt-3 font-semibold text-emerald-400">Start with a free month: no payment to start.</p>}
                  </div>
                </CardContent>
              </Card>
              <div className="mt-8 flex justify-end">
                <Button size="lg" className="bg-emerald-500 text-black hover:bg-emerald-400" onClick={() => setStep(3)}>
                  Continue<ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </section>
          ) : (
            <Details
              niches={chosen}
              users={userCount}
              summary={`${selected.map((n) => n.name).join(" + ")} · ${userCount} user${userCount === 1 ? "" : "s"} · ${naira(monthly)} a month`}
              onBack={() => setStep(2)}
              onDone={(res) => {
                if (res.setupUrl) window.location.assign(res.setupUrl);
                else router.push("/onboarding-success");
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function Details({ niches, users, summary, onBack, onDone }) {
  const [form, setForm] = useState({ CompayName: "", email: "", Tel: "", referalCode: "" });
  const [google, setGoogle] = useState(null); // { credential, email }
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const code = referralCode();
    if (code) setForm((f) => (f.referalCode ? f : { ...f, referalCode: code }));
  }, []);
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!agree) return setError("Please agree to the terms and conditions.");
    setBusy(true);
    const r = await api.post("/auth/SignUp", { ...form, niches, users, ...(google ? { credential: google.credential } : {}) });
    setBusy(false);
    if (!r.ok) return setError(r.data?.error || r.error || "We couldn't create your account. Please try again.");
    try {
      window.posthog?.capture?.("signup_submitted", { niches: niches.join(","), users });
    } catch {}
    onDone(r.data || {});
  };

  return (
    <section className="mx-auto max-w-md">
      <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Back</button>
      <Card className="border-none bg-white text-black">
        <CardHeader>
          <p className="text-sm text-emerald-700">Step 3 of 3</p>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>{summary}</CardDescription>
        </CardHeader>
        <CardContent>
          {!google && (
            <GoogleButton
              apiUrl={API_URL}
              text="signup_with"
              divider="OR SIGN UP WITH YOUR EMAIL"
              onCredential={(credential) => {
                const email = googleEmail(credential);
                setGoogle({ credential, email });
                setForm((f) => ({ ...f, email }));
              }}
            />
          )}
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="CompayName">Business name</Label>
              <Input id="CompayName" name="CompayName" value={form.CompayName} onChange={change} required maxLength={120} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Business email</Label>
              <Input id="email" name="email" type="email" value={form.email} onChange={change} readOnly={Boolean(google)} className={google ? "bg-zinc-100" : undefined} required />
              {google && (
                <p className="text-xs text-emerald-700">
                  Verified by Google.{" "}
                  <button type="button" className="underline" onClick={() => { setGoogle(null); setForm((f) => ({ ...f, email: "" })); }}>Use a different email</button>
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="Tel">Phone number</Label>
              <Input id="Tel" name="Tel" type="tel" value={form.Tel} onChange={change} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="referalCode">Referral code (optional)</Label>
              <Input id="referalCode" name="referalCode" value={form.referalCode} onChange={change} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" />
              <span>I agree to the terms and conditions.</span>
            </label>
            <TermsAndConditionsLink BusinessPlan="BADE" />
            {error && <p className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-800" role="alert">{error}</p>}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}Create account
            </Button>
            <p className="text-center text-xs text-zinc-500">Next you finish your business profile, then pay securely with Paystack or start your free month.</p>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

function ErpRequest({ onBack }) {
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", users: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    const r = await api.post("/api/v1/erp-request", form);
    setBusy(false);
    if (!r.ok) return setError(r.data?.error || r.error || "We couldn't send your request. Please try again.");
    setSent(r.data?.data || "Thank you. Our sales team will contact you shortly.");
  };
  return (
    <section className="mx-auto max-w-md">
      <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" />Back to the options</button>
      <Card className="border-none bg-white text-black">
        <CardHeader>
          <CardTitle className="text-2xl">E.R.P. for your business</CardTitle>
          <CardDescription>Every standard app in one business, priced for you by our sales team. Tell us about your business and we&apos;ll contact you.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{sent}</p>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="erp-name">Your name</Label><Input id="erp-name" name="name" value={form.name} onChange={change} required maxLength={120} /></div>
              <div className="space-y-2"><Label htmlFor="erp-company">Business name</Label><Input id="erp-company" name="company" value={form.company} onChange={change} required maxLength={120} /></div>
              <div className="space-y-2"><Label htmlFor="erp-email">Business email</Label><Input id="erp-email" name="email" type="email" value={form.email} onChange={change} required /></div>
              <div className="space-y-2"><Label htmlFor="erp-phone">Phone number</Label><Input id="erp-phone" name="phone" type="tel" value={form.phone} onChange={change} required /></div>
              <div className="space-y-2"><Label htmlFor="erp-users">About how many users?</Label><Input id="erp-users" name="users" type="number" min={1} value={form.users} onChange={change} className="max-w-[140px]" /></div>
              <div className="space-y-2"><Label htmlFor="erp-message">Anything we should know? (optional)</Label><Textarea id="erp-message" name="message" value={form.message} onChange={change} maxLength={1000} /></div>
              {error && <p className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-800" role="alert">{error}</p>}
              <Button type="submit" className="h-11 w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send request</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
