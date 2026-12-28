"use client";
import "animate.css";
import React, { useState, useEffect } from "react";
import api from "@/lib/api";
import { plsWait, ErrorMessage } from "../../../../Functions/Mics";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, PlayCircle, Shield, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import { safeUrlOrNull } from "@/lib/security/safeUrl";
import AddOnsBilling from "@/app/Components/AddOnsBilling";

// App Store: every app in ONE box, in the same tiles as the monthly add-ons
// (Components/AddOnsBilling.js): the add-ons the business has, the monthly add-ons it can add,
// then the one-time apps (modules: BadeAdmin "modulecatalogue", GET /api/v1/modules; bought through
// POST /api/Payment_Collection → Paystack).

const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;

// Apps made for chosen businesses: not on sale, so not in the catalogue the page reads. Shown as
// installed to the businesses that have them.
const PRIVATE_APPS = [
  { id: 900400, url: "facilities", Name: "Facilities", Description: "Staff ask a store for items, the storekeeper hands them over, and items that must come back are followed until they do. With a report." },
];
const privateApps = (business) =>
  PRIVATE_APPS.filter((a) => (business?.modules || []).some((m) => String(m?.url || "").toLowerCase() === a.url)).map((a) => ({ ...a, installed: true, noVideo: true }));

const ModulesPage = ({ userInfo }) => {
  const [isMounted, setIsMounted] = useState(false);
  // modules and prices from the backend (BadeAdmin "modulecatalogue")
  const [modules, setModules] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    setIsMounted(true);
    let cancelled = false;
    api.get("/api/v1/modules").then((r) => {
      if (cancelled) return;
      if (r.ok && Array.isArray(r.data?.modules)) setModules(r.data.modules);
      else setLoadError(r.error || "Could not load the modules.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-dvh w-full bg-linear-to-br from-slate-50 via-white to-slate-100 pt-20">
      {/* Hero Section */}
      <div className="relative overflow-hidden px-4 sm:px-6 lg:px-8 py-12 sm:py-24">
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 right-0 w-96 h-96 bg-slate-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-slate-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000" />
        </div>

        <div className="max-w-4xl mx-auto text-center space-y-6">
          <Badge variant="outline" className="mx-auto">
            <Zap className="w-3 h-3 mr-2" />
            Explore Our Ecosystem
          </Badge>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900">
            Powerful Modules for{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-slate-700 to-slate-900">
              Your Business
            </span>
          </h1>

          <p className="text-base sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Unlock the full potential of your business with our expertly
            crafted modules. From seamless integrations to advanced
            functionalities, designed to streamline operations and drive
            growth.
          </p>

          <div className="flex items-center justify-center gap-2 text-center text-sm text-slate-500 pt-4">
            <Shield className="w-4 h-4 shrink-0" />
            Secured with industry-leading standards
          </div>
        </div>
      </div>

      {/* every app in one box: monthly add-ons, then one-time apps, in the same tiles */}
      {isMounted && (
        <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pb-12 sm:px-6 sm:pb-24 lg:px-10">
          {/* custom apps (Standard): a request with a call, backend lib/customApps.js */}
          <CustomAppCard userInfo={userInfo} />
          <AddOnsBilling
            title="Apps"
            description="Monthly apps are paid month by month on top of your yearly plan (cancel any time; they keep working for 3 days after their month ends). One-time apps are paid once and stay installed."
          >
            <div className="space-y-3">
              <p className="text-sm font-medium">One-time apps</p>
              {!modules && <p className="text-sm text-muted-foreground">{loadError || "Loading apps…"}</p>}
              {modules && modules.length === 0 && !privateApps(userInfo?.business).length && <p className="text-sm text-muted-foreground">No one-time apps right now.</p>}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {(modules ? [...privateApps(userInfo?.business), ...modules] : []).map((item, index) => (
                  <ModuleTile key={item.id || index} item={item} userInfo={userInfo} />
                ))}
              </div>
            </div>
          </AddOnsBilling>
        </div>
      )}
    </div>
  );
};

/** Need something that isn't here? Standard businesses request a custom app (₦3,000 request fee). */
const CustomAppCard = ({ userInfo }) => {
  const { auth } = useParams() || {};
  const plan = String(userInfo?.business?.subscriptionplan || "").trim();
  const standard = Boolean(plan) && plan !== "Basic";
  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-6 w-6 shrink-0" />
        <div>
          <p className="font-semibold">Need an app built for your business?</p>
          <p className="text-sm text-muted-foreground">
            {standard
              ? "Describe how it should work and book a call with our development team. The ₦3,000 request fee isn't the price of the app; we quote after the call."
              : "Custom apps are for the Standard plan. Upgrade under Settings → Subscription to request one."}
          </p>
        </div>
      </div>
      <Button asChild className="shrink-0">
        <Link href={standard ? `/${auth}/V4/Custom-Apps` : `/${auth}/V4/Settings`}>{standard ? "Request a custom app" : "See plans"}</Link>
      </Button>
    </div>
  );
};

/** One one-time app, in the same tile as a monthly add-on (AddOnsBilling "Add an app"). */
const ModuleTile = ({ item, userInfo }) => {
  const router = useRouter();
  const params = useParams();
  const [isLoading, setIsLoading] = useState(false);

  const handlePayment = async (module) => {
    try {
      if (!userInfo) {
        window.location.href = "/Pricing";
        return;
      }
      setIsLoading(true);
      plsWait(`Setting up installation for ${module.Name} Module.`);
      const request = await api.post("/api/Payment_Collection", module);
      const response = request.data;
      if (!request.ok) throw new Error(response?.error || request.error || "Something went wrong...Please try again");
      if (!response) throw new Error(request.error);
      if (response.error) throw new Error(response.error);
      if (response.data) {
        const target = safeUrlOrNull(response.data);
        if (!target) throw new Error("Invalid payment link");
        window.location.href = target;
      }
    } catch (err) {
      ErrorMessage(err.message || "Something went wrong...Please try again");
    } finally {
      setIsLoading(false);
    }
  };

  // a module that comes only with a higher plan (Accounting: Standard) isn't sold to a lower one
  const plan = userInfo?.business?.subscriptionplan?.trim();
  const needsPlan = item.onlyOnPlan && plan && plan !== item.onlyOnPlan ? item.onlyOnPlan : null;
  // the signup apps ("Sales": Stores, Products, CRM, Cash Register) come with every plan, and plan-only
  // apps (Accounting) with their plan: neither has a price or a buy button
  const included = item.included === true;
  const onSale = !item.installed && !included && !needsPlan && !item.onlyOnPlan && !item.comingSoon && item.purchasable !== false;
  const apps = (item.apps || []).map((a) => a.Name).filter(Boolean);

  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border p-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{item.Name}</p>
          {item.installed && <Badge variant="secondary">Installed</Badge>}
          {!item.installed && item.comingSoon && <Badge variant="outline">Coming soon</Badge>}
          {!item.installed && needsPlan && <Badge variant="outline">{needsPlan} plan</Badge>}
          {!item.installed && included && <Badge variant="outline">Included with every plan</Badge>}
        </div>
        {item.Description && <p className="text-sm text-muted-foreground">{item.Description}</p>}
        {apps.length > 1 && <p className="mt-1 text-xs text-muted-foreground">Includes: {apps.join(", ")}</p>}
        {!item.installed && (
          <p className="mt-1 text-sm">
            {included ? "Included with every plan" : item.onlyOnPlan ? `Included with the ${item.onlyOnPlan} plan (at signup or by upgrading)` : Number(item.Amount) > 0 ? `${naira(item.Amount)} one-time` : "Price to be confirmed"}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onSale && (
          <Button size="sm" disabled={isLoading} onClick={() => handlePayment(item)}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Get {item.Name}
          </Button>
        )}
        {!item.installed && needsPlan && (
          <>
            <Button size="sm" disabled>Comes with the {needsPlan} plan</Button>
            <Button size="sm" variant="outline" onClick={() => router.push(`/${params?.auth || "auth"}/V4/Settings`)}>
              Upgrade to {needsPlan}
            </Button>
          </>
        )}
        {!item.installed && !needsPlan && !included && !item.onlyOnPlan && (item.comingSoon || item.purchasable === false) && (
          <Button size="sm" disabled>{item.comingSoon ? "Coming soon" : "Not available to buy"}</Button>
        )}
        {/* how the app works: catalogue videoUrl, YouTube until each app has its own video */}
        {!item.comingSoon && !item.noVideo && (
          <Button size="sm" variant="outline" asChild>
            <a href={safeUrlOrNull(item.videoUrl) || "https://www.youtube.com"} target="_blank" rel="noopener noreferrer" aria-label={`Watch how ${item.Name} works (opens in a new tab)`}>
              <PlayCircle className="mr-1 h-4 w-4" />
              Watch how it works
            </a>
          </Button>
        )}
      </div>
    </div>
  );
};

export default ModulesPage;
