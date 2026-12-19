"use client";

// Pricing by niche (backend lib/niches.js, GET /api/v1/niches): what a business will use BADE for,
// each with its own monthly price and users. Every card goes to the sign-up page with that niche
// chosen (/get-started?niche=…); E.R.P. is priced by the sales team (request form there).

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Building2, CalendarCheck, Check, ChevronLeft, ChevronRight, Loader2, PlayCircle, Repeat, ShoppingBag, Store, Users } from "lucide-react";
import { rememberReferral } from "@/lib/referral";
import api from "@/lib/api";
import Nav1 from "../Components/Nav1";
import Footer1 from "../Components/Footer1";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trackEvent } from "../Components/PostHogProvider";

const ICONS = { hr: Users, retail: ShoppingBag, store: Store, subscriptions: Repeat, events: CalendarCheck, erp: Building2 };
const APP_NAMES = {
  // the Human Resources app, listed by what it does (like the other niches' several apps)
  hr: ["Staff records and departments", "Leave and time-off", "Payroll and payslips", "Recruitment with your own careers page", "Staff appraisals", "Team tasks"],
  store: "Stores and stock",
  product: "Products and price lists",
  crm: "Customers (CRM)",
  payment: "Cash Register",
  subscription: "Subscriptions",
  contract: "Contracts",
  events: "Events & Ticketing",
  accounting: "Accounting",
  expense: "Expenses",
  asset: "Asset Register",
  helpdesk: "Help Desk",
};
// BADE's YouTube channel: product walk-throughs ("See how it works")
const YOUTUBE_URL = "https://www.youtube.com/@BadeERP";
const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;

export default function Pricing() {
  const [niches, setNiches] = useState(null);
  const [error, setError] = useState("");
  // a referral partner's link (?ref=CODE): kept for the signup form (src/lib/referral.js)
  useEffect(() => {
    rememberReferral();
    api.get("/api/v1/niches").then((r) => (r.ok ? setNiches(r.data?.niches || []) : setError("We couldn't load the prices. Refresh the page to try again.")));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fb] text-zinc-900">
      <Nav1 />
      <main className="flex-1 px-4 py-8 sm:py-10">
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">Pay for what your business does</h1>
          <p className="mt-4 text-base text-zinc-500">
            Choose what you&apos;ll use BADE for. You get only the apps you need, and you can add more any time.
          </p>
        </div>

        {error && <p className="mx-auto max-w-xl rounded-md border border-red-200 bg-red-50 p-3 text-center text-sm text-red-800">{error}</p>}
        {!niches && !error && <p className="flex items-center justify-center gap-2 text-sm text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" />Loading prices…</p>}

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {(niches || []).map((n) => {
            const Icon = ICONS[n.id] || Building2;
            return (
              <Card key={n.id} className={`flex flex-col rounded-3xl border bg-white shadow-sm transition hover:shadow-md ${n.selfServe ? "border-zinc-200" : "border-zinc-900"}`}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Icon className="h-7 w-7 text-emerald-600" aria-hidden="true" />
                    <div className="flex flex-wrap justify-end gap-1">
                      {n.promo && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#1D9BF0] py-0.5 pl-1 pr-2.5 text-xs font-bold text-white shadow-sm">
                          <BadgeCheck className="h-4 w-4 fill-white text-[#1D9BF0]" aria-hidden="true" />
                          {n.promo}
                        </span>
                      )}
                      {n.freeMonth && <Badge variant="secondary">1 month free</Badge>}
                    </div>
                  </div>
                  <CardTitle className="mt-2">{n.name}</CardTitle>
                  <CardDescription>{n.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-5">
                  {n.selfServe ? (
                    <div>
                      <p className="text-3xl font-semibold">{naira(n.monthly)}<span className="text-base font-normal text-zinc-500"> / month</span></p>
                      <p className="text-sm text-zinc-500">
                        VAT included · {n.users} user{n.users === 1 ? "" : "s"} included · extra users {naira(n.extraUserMonthly)} each
                      </p>
                      {n.yearlyDiscount && <p className="text-sm font-medium text-emerald-700">Pay yearly: {Math.round(n.yearlyDiscountRate * 100)}% off for your first {n.yearlyDiscountPayments} years.</p>}
                    </div>
                  ) : (
                    <div>
                      <p className="text-3xl font-semibold">Let&apos;s talk</p>
                      <p className="text-sm text-zinc-500">Priced for your business by our sales team.</p>
                    </div>
                  )}
                  <AppList
                    items={[
                      ...n.apps.flatMap((a) => [].concat(APP_NAMES[a.toLowerCase()] || a)),
                      ...((n.addOns || []).some((a) => a.id === 900070) ? ["Field sales: 2 sales reps included"] : []),
                      ...((n.addOns || []).some((a) => a.id === 900080) ? ["Your own online store website"] : []),
                      ...((n.addOns || []).some((a) => a.id === 900003) ? ["Delivery app (add drivers as you need them)"] : []),
                      ...((n.addOns || []).some((a) => a.id === 900002) ? ["Merchant portal"] : []),
                      ...((n.addOns || []).some((a) => a.id === 900040) ? ["NRS e-invoicing"] : []),
                      ...(n.customApps ? ["Custom applications on request"] : []),
                    ]}
                  />
                  <Button asChild className={`w-full rounded-xl ${n.selfServe ? "" : "bg-zinc-900 text-white hover:bg-zinc-800"}`}>
                    <Link href={`/get-started?niche=${n.id}`} onClick={() => trackEvent("signup_started", { niche: n.id, route: n.selfServe ? "online" : "erp-request" })}>
                      {n.selfServe ? "Get started" : "Talk to sales"}
                    </Link>
                  </Button>
                  {n.selfServe && (
                    <Button asChild variant="outline" className="-mt-3 w-full rounded-xl">
                      <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("see_how_it_works", { niche: n.id })}>
                        <PlayCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                        See how it works
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-zinc-500">
          Need more than one? Pick several when you sign up: the prices add up and you get every app once.
        </p>
      </main>
      <Footer1 />
    </div>
  );
}

// A card's apps, PAGE_SIZE at a time (E.R.P. has many: the card stays short).
const PAGE_SIZE = 6;
function AppList({ items }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const shown = items.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  return (
    <div className="flex-1">
      <ul className="space-y-2 text-sm text-zinc-600">
        {shown.map((label) => (
          <li key={label} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{label}</li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
          <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-zinc-100 disabled:opacity-40" aria-label="Previous apps">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />Prev
          </button>
          <span aria-live="polite">{page + 1} of {pages} · {items.length} apps</span>
          <button type="button" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page === pages - 1} className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-zinc-100 disabled:opacity-40" aria-label="More apps">
            Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
