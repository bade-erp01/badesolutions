"use client";
import "animate.css";
import React, { useState, useEffect } from "react";
import Image from "next/image";
import api from "@/lib/api";
import Nav1 from "@/app/Components/Nav1";
import {
  plsWait,
  ErrorMessage,
  AppDescription,
} from "../../../../Functions/Mics";
import { useParams, useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ChevronDown, ChevronUp, PlayCircle, Shield, Zap } from "lucide-react";
import { safeUrlOrNull } from "@/lib/security/safeUrl";
import AddOnsBilling from "@/app/Components/AddOnsBilling";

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
    <>
      {/* <Nav1
        user={userInfo.user}
        business={userInfo.business}
        page={`App Store`}
      /> */}
      <div className="min-h-dvh bg-linear-to-br from-slate-50 via-white to-slate-100 pt-20">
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

        {/* Monthly apps (Merchant app, Delivery, Reg AI): signed-in admins subscribe here */}
        {isMounted && userInfo?.user?.isAdmin && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
            <AddOnsBilling title="Monthly apps" />
          </div>
        )}

        {/* Modules Grid */}
        {isMounted && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-24">
            {!modules && (
              <p className="text-center text-sm text-slate-500">{loadError || "Loading modules…"}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(modules || []).map((item, index) => (
                <ModuleCard
                  key={item.id || index}
                  item={item}
                  userInfo={userInfo}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

const ModuleCard = ({ item, userInfo }) => {
  const router = useRouter();
  const params = useParams();
  const [expanded, setExpanded] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handlePayment = async (module) => {
    try {
      if (!userInfo) {
        window.location.href = "/Pricing";
        return;
      }

      setIsLoading(true);
      plsWait(`Setting up installation for ${module.Name} Module.`);
      await new Promise((resolve) => setTimeout(resolve, 3000));

      const request = await api.post("/api/Payment_Collection", module);

      const response = request.data;
      if (!request.ok) throw new Error(response?.error || request.error || "Something went wrong...Please try again");
      if (!response) throw new Error(request.error);

      if (response.error) {
        throw new Error(response.error);
      }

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

  if (!isMounted) return null;

  // a module that comes only with a higher plan (Accounting: Standard) isn't sold to a lower one
  const plan = userInfo?.business?.subscriptionplan?.trim();
  const needsPlan = item.onlyOnPlan && plan && plan !== item.onlyOnPlan ? item.onlyOnPlan : null;

  return (
    <Card className="group relative overflow-hidden border-slate-200 hover:border-slate-300 transition-all duration-300 hover:shadow-xl md:hover:scale-105 animate__animated animate__fadeInUp animate__faster">
      {/* Background gradient effect */}
      <div className="absolute inset-0 bg-linear-to-br from-slate-50 to-white opacity-0 group-hover:opacity-100 transition-opacity" />

      <CardHeader className="relative z-10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 flex-1">
            {item.icon && (
              <Image
                src={
                  item.icon.startsWith("http")
                    ? item.icon
                    : `/assets/${item.icon}`
                }
                alt={item.Name}
                width={48}
                height={48}
                className="shrink-0 rounded-lg"
              />
            )}
            <div className="min-w-0 flex-1">
              <CardTitle className="text-lg sm:text-xl text-slate-900 break-words">
                {item.Name}
              </CardTitle>
              {item.installed && (
                <Badge className="mt-2 bg-green-100 text-green-800 border-green-300">
                  ✓ Installed
                </Badge>
              )}
              {!item.installed && item.comingSoon && (
                <Badge className="mt-2 bg-amber-100 text-amber-800 border-amber-300">Coming soon</Badge>
              )}
            </div>
          </div>
        </div>
        <CardDescription className="text-slate-600">
          {expanded ? item.Description : `${item.Description.slice(0, 60)}...`}
        </CardDescription>
      </CardHeader>

      <CardContent className="relative z-10 space-y-4">
        {/* Apps List */}
        {expanded && item.apps?.length > 0 && (
          <>
            <Separator className="bg-slate-200" />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Apps in Module ({item.apps.length})
              </p>
              <div className="grid gap-2">
                {item.apps.map((app, index) => (
                  <Dialog key={app.id || index}>
                    <DialogTrigger asChild>
                      <Button
                        variant="ghost"
                        className="justify-start text-left h-auto min-h-10 p-2 whitespace-normal hover:bg-slate-100"
                        onClick={() => AppDescription(app, item.Name)}
                      >
                        <Image
                          src={app.icon}
                          width={20}
                          height={20}
                          alt={app.Name}
                          className="mr-2 shrink-0"
                        />
                        <span className="text-sm text-slate-700">
                          {app.Name}
                        </span>
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{app.Name}</DialogTitle>
                        <DialogDescription>
                          {app.Description}
                        </DialogDescription>
                      </DialogHeader>
                    </DialogContent>
                  </Dialog>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Expand/Collapse Button */}
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-slate-600 hover:text-slate-900"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <>
              <ChevronUp className="w-4 h-4 mr-2" />
              Show Less
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4 mr-2" />
              Read More
            </>
          )}
        </Button>

        <Separator className="bg-slate-200" />

        {/* Pricing & CTA */}
        {!item.installed && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 font-medium">Price</p>
                <p className="text-2xl font-bold text-slate-900">
                  ₦{item.Amount.toLocaleString()}
                </p>
              </div>
              <Image
                height={40}
                width={100}
                src="/assets/paystack-logo-png_seeklogo-409509-removebg-preview.png"
                alt="Paystack"
                className="opacity-70"
              />
            </div>

            {/* catalogue: comingSoon / purchasable: false → listed, but not on sale */}
            <Button
              onClick={() => handlePayment(item)}
              disabled={isLoading || item.purchasable === false || item.comingSoon || Boolean(needsPlan)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-6 text-base disabled:bg-slate-300 disabled:text-slate-600"
            >
              {needsPlan ? `Comes with the ${needsPlan} plan` : item.comingSoon ? "Coming soon" : item.purchasable === false ? "Not available to buy" : isLoading ? "Processing..." : "Start Your Experience"}
            </Button>

            {/* how the app works: catalogue videoUrl, YouTube until each app has its own video */}
            {needsPlan && (
              <Button variant="outline" className="w-full border-slate-300" onClick={() => router.push(`/${params?.auth || "auth"}/V4/Settings`)}>
                Upgrade to {needsPlan}
              </Button>
            )}
            {!needsPlan && !item.comingSoon && item.purchasable !== false && <WatchVideo url={item.videoUrl} name={item.Name} />}
          </>
        )}

        {!userInfo && !item.installed && (
          <Button
            onClick={() => (window.location.href = "/Pricing")}
            variant="outline"
            className="w-full border-slate-300"
          >
            View Plans
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

// "Watch how it works": opens the app's video in a new tab
export const WatchVideo = ({ url, name }) => (
  <Button asChild variant="outline" className="w-full border-slate-300">
    <a href={safeUrlOrNull(url) || "https://www.youtube.com"} target="_blank" rel="noopener noreferrer" aria-label={`Watch how ${name} works (opens YouTube in a new tab)`}>
      <PlayCircle className="w-4 h-4 mr-2" />
      Watch how it works
    </a>
  </Button>
);

export default ModulesPage;
