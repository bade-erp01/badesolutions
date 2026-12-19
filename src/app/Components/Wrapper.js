"use client";

import { driver } from "driver.js";
import { planLabel } from "@/lib/niches";
import "driver.js/dist/driver.css";
import { escapeHtml } from "@/lib/security/escapeHtml";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  LogOut,
  Settings,
  ClipboardCheck,
  Briefcase,
  Ticket,
  ClipboardList,
  Users,
  Sparkles,
  Megaphone,
  Activity,
  Landmark
} from "lucide-react";
import NewsEmailsToggle from "@/app/Components/NewsEmailsToggle";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { useRouter, usePathname, useParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import ThemeToggle from "@/components/theme-toggle.jsx";
import { useUser } from "@/components/UserProvider";
import CookiesPolicyAlert from "@/app/Components/Cookies";
import PrivacyIdleOverlay from "@/app/Components/PrivacyOverlay";
import ParticleBackground from "@/app/Components/Particles";
import TermsAndConditionsLink from "@/app/Components/TermsAndCondition";
import BackButton from "@/app/Components/BackBotton";
import Swal from "sweetalert2";
import { plsWait, SuccessToast, ErrorMessage } from "../../../Functions/Mics";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BarChart3, Gift, Menu, RotateCcw, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import ChristmasHat from "@/app/Components/ChristmasHat";
import { useDispatch } from "react-redux";
import { logout as logoutAction } from "../../../lib/User";
import api, { logout as serverLogout } from "@/lib/api";
import NotificationBell from "@/app/Components/NotificationBell";
import { logoutOneSignal } from "@/app/Components/OneSignalProvider";
import { resetPostHog } from "@/app/Components/PostHogProvider";
// phones (below 768px) only: header, bottom tabs and menu in the Sales Portal's style
import { MobileHeader, MobileMenu, MobileTabBar } from "@/app/Components/mobile/MobileShell";
import UsageBeacon from "@/app/Components/UsageBeacon";
import { appHref, hasApp } from "@/app/Components/mobile/apps";
import { useErpBase } from "@/lib/useErpBase";
import { ERP_ROOT, erpVersion, switchHref } from "@/lib/erpPath";
import SwitchBusiness from "@/app/Components/SwitchBusiness";
import RouteFinder from "@/app/Components/RouteFinder";
import UpgradePlanButton from "@/app/Components/UpgradePlanButton";
import { canOpenAppStore } from "@/lib/appStoreAccess";

// Normalize ids (ObjectId / string)
const toId = (v) =>
  v && typeof v === "object" ? String(v) : v != null ? String(v) : "";

export default function Wrapper({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  // The dashboard is /{tenant}/V4, with or without a trailing slash (Next doesn't strip it:
  // skipTrailingSlashRedirect) and whatever the tenant's URL-encoding.
  const isDashboard = /^\/[^/]+\/v[45]\/?$/i.test(pathname || "");
  const { user } = useUser();
  const Params = useParams();
  const base = useErpBase(); // "/<business>/V4" or "/V5"
  const [searchTerm, setSearchTerm] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const page = Params.Module;
  const dispatch = useDispatch();

  // pages with the module search (header search box; on phones, the header's search button)
  const searchAllowed =
    user.business &&
    user.user &&
    !isDashboard &&
    !pathname.includes("Search") &&
    !pathname.includes("Assistant") &&
    !pathname.includes("store") &&
    !pathname.includes("purchases") &&
    !pathname.includes("product-transfer") &&
    !pathname.includes("Forms") &&
    !pathname.includes("inventory") &&
    !pathname.includes("pos") &&
    pathname !== `${base}/Settings` &&
    Params.Module !== `accounting`;

  // Active tenants from toogledTenants
  const activeTenants = useMemo(() => {
    return (
      user?.user?.toogledTenants?.filter(
        (tenant) => tenant?.tenantIds?.isActive
      ) ?? []
    );
  }, [user?.user?.toogledTenants]);

  const navApps = useMemo(() => {
    let apps;
    if (user?.business?.subscriptionplan?.trim() === "Basic") {
      apps = [
        { Name: "CRM", url: "crm" },
        { Name: "Product Management", url: "product" },
        { Name: "Cash Register", url: "payment" },
        { Name: "Stores Operations", url: "store" },
      ];
    } else {
      apps = user?.user?.Apps?.filter((app) => app.url !== "employee").sort((a, b) =>
        a.Name.localeCompare(b.Name),
      ) ?? [];
    }

    const hasCrmAccess = apps.some((app) => app.url?.toLowerCase() === "crm");
    const hasSalesManagement = apps.some((app) => app.url?.toLowerCase() === "sales");
    return hasCrmAccess && !hasSalesManagement
      ? [...apps, { Name: "Sales Management", url: "Sales" }]
      : apps;
  }, [user?.business?.subscriptionplan, user?.user?.Apps]);

  // Selected value must come from the toogledTenants array
  const selectedTenantId = useMemo(() => {
    const currentBusinessId = toId(
      user?.business?.tenantId ?? user?.business?._id
    );

    const match = activeTenants.find(
      (tenant) => toId(tenant?.tenantIds?._id) === currentBusinessId
    );

    return match ? toId(match.tenantIds._id) : undefined;
  }, [activeTenants, user?.business?.tenantId, user?.business?._id]);

  // Driver.js Tour
  const startTour = () => {
    const driverObj = driver({
      showProgress: true,
      animate: true,
      nextBtnText: "Next →",
      prevBtnText: "← Prev",
      doneBtnText: "Finish Tour",
      allowClose: true,
      overlayClickBehavior: "close",
      onDestroyed: () => {
        localStorage.setItem("hasSeenTour", "true");
      },
    });

    driverObj.setSteps([
      {
        element: ".sidebar-logo",
        popover: {
          title: `How'dy ${escapeHtml(user.user.firstName)}, Welcome to Bade`,
          description:
            "I’m Reg, your personal tour assistant. You’re exploring Bade ERP, version 4.1 — let’s make this journey effortless and exciting.",
          side: "right",
        },
      },
      {
        element: "nav",
        popover: {
          title: "Business Modules",
          description: "Access all your apps and modules from here.",
          side: "right",
        },
      },
      {
        element: ".tenant-switch",
        popover: {
          title: "Switch Tenants",
          description: "Manage and switch between different companies.",
          side: "bottom",
        },
      },
      {
        element: ".search-form",
        popover: {
          title: "Smart Search",
          description: "Search across the current module instantly.",
          side: "bottom",
        },
      },
      {
        element: ".theme-toggle",
        popover: {
          title: "Theme Toggle",
          description: "Switch between light and dark mode.",
          side: "left",
        },
      },
      {
        element: ".view",
        popover: {
          title: "Display",
          description:
            "All content will be displayed right here at this target.",
          side: "top",
        },
      },
      {
        element: ".user-profile",
        popover: {
          title: "Profile & Settings",
          description:
            "Access your Notifications, Read T&C of use, settings, and logout.",
          side: "top",
        },
      },
    ]);

    driverObj.drive();
  };

  // Auto start tour for first time users
  useEffect(() => {
    const hasSeenTour = localStorage.getItem("hasSeenTour");
    if (!hasSeenTour && user?.user && ERP_ROOT.test(pathname || "")) {
      const timer = setTimeout(() => {
        startTour();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [user, pathname]);

  const handleSearch = async (e) => {
    e.preventDefault();
    const trimmedTerm = searchTerm.trim();

    if (!trimmedTerm) {
      ErrorMessage("Please enter a search word");
      return;
    }
    router.push(
      `${base}/Search/${encodeURIComponent(page)}?search=${trimmedTerm}`,
    );
    setSearchTerm("");
  };

  const handleTenantSwitch = async (tenantId) => {
    if (!tenantId || toId(tenantId) === toId(user?.business?.tenantId)) return;

    const isDark = document.documentElement.classList.contains("dark");

    const result = await Swal.fire({
      title: "Switch Tenant?",
      html: `
      <div class="py-4">
        <p class="text-lg text-slate-600 dark:text-slate-400">
          Are you sure you want to switch to this tenant?
        </p>
        <p class="text-sm text-slate-500 dark:text-slate-500 mt-3">
          You will be logged into the new tenant's workspace.
        </p>
      </div>
    `,
      imageUrl: user?.business?.companyLogo || "",
      imageWidth: 80,
      imageHeight: 80,
      imageAlt: "Company Logo",
      showCancelButton: true,
      confirmButtonText: "Yes, Switch Tenant",
      cancelButtonText: "Cancel",
      confirmButtonColor: isDark ? "#18181b" : "#0f172a",
      cancelButtonColor: "#ef4444",
      width: "440px",
      padding: "2rem",
      background: isDark ? "#0f172a" : "#ffffff",
      color: isDark ? "#e2e8f0" : "#0f172a",
      customClass: {
        popup: `rounded-3xl shadow-2xl border ${isDark ? "border-slate-700" : "border-slate-200"}`,
        title: `text-2xl font-semibold ${isDark ? "text-white" : "text-slate-900"}`,
        htmlContainer: "text-center",
        confirmButton: "rounded-xl font-medium px-8 py-2.5 text-base",
        cancelButton: "rounded-xl font-medium px-8 py-2.5 text-base",
        image: "mx-auto rounded-2xl object-contain",
      },
      reverseButtons: true,
      allowOutsideClick: true,
      allowEscapeKey: true,
    });

    if (result.isConfirmed) {
      plsWait("Please wait while we switch your tenant...");

      try {
        const response = await api.patch(`/api/switch-tenant/${user.user._id}`, {
          tenantId,
        });

        if (!response.ok) {
          throw new Error("Failed to switch tenant.");
        }

        SuccessToast("Tenant switched successfully.");
        await serverLogout().catch(() => {}); // end the server session too
      await dispatch(logoutAction());
        router.refresh();
      } catch (error) {
        ErrorMessage("An error occurred while switching tenant.");
      }
    }
  };

  return (
    <div className="flex h-[calc(100dvh-var(--push-banner-h,0px))] bg-background">
      {/* Ctrl+K / ⌘K: go to any page the user may open (no button: shortcut only) */}
      {user?.business && user?.user && <RouteFinder />}
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex w-64 shrink-0 border-r bg-card flex-col">
        {/* Logo */}
        <div className="p-5 border-b sidebar-logo">
          <div className="flex items-center gap-3">
            {/* 15–31 December: a Christmas hat on the logo, signed-in users only (ChristmasHat.js) */}
            <div className="relative shrink-0">
              <Avatar className="h-8 w-8 shadow-sm">
                <AvatarImage
                  src="/bade.jpg"
                  alt="Company Logo"
                  className="object-contain p-0.5"
                />
              </Avatar>
              <ChristmasHat show={Boolean(user?.user)} />
            </div>
            <div>
              <div className="font-semibold">Bade</div>
              <Badge
                variant="secondary"
                className="text-xs text-muted-foreground"
              >
                Business Manager .v4.1
              </Badge>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-auto">
          {user.business && user.user && !isDashboard && (
            <BackButton />
          )}

          {navApps.map((item) => {
            const isActive =
              pathname === appHref(base, item);

            return (
              <Button
                key={item._id || item.url}
                disabled={isActive}
                variant={isActive ? "destructive" : "ghost"}
                className="w-full justify-start cursor-pointer"
                onClick={() =>
                  router.push(appHref(base, item))
                }
              >
                {item.Name}
              </Button>
            );
          })}

          {!isDashboard && (
            <Button
              variant="ghost"
              className="w-full justify-start cursor-pointer"
              onClick={() => router.push(base)}
            >
              Business Overview
            </Button>
          )}

          {/* App Store: administrators on every plan (lib/appStoreAccess.js) */}
          {canOpenAppStore(user?.user, user?.business) && (
            <Button
              variant="ghost"
              className="w-full justify-start cursor-pointer"
              onClick={() => router.push(`/${Params.auth}/Apps`)}
            >
              App Store
            </Button>
          )}

          {/* Basic plan: upgrade to Standard (only an administrator can pay for it) */}
          {user?.business?.subscriptionplan?.trim() === "Basic" && (
            <div className="mt-3 rounded-lg border p-3 space-y-2">
              <p className="text-xs text-muted-foreground">
                You&apos;re on the Basic plan. Standard adds Accounting, more users and more warehouses.
              </p>
              {user?.user?.isAdmin === true ? (
                <UpgradePlanButton plan="Basic" />
              ) : (
                <p className="text-xs text-muted-foreground">Ask your administrator to upgrade.</p>
              )}
            </div>
          )}

          
        </nav>

        <div className="p-1 border-t w-full user-profile">
          <UserProfile user={user.user} biz={user.business} />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* ========== PHONE HEADER (below 768px; the header below takes over from 768px) ========== */}
        <MobileHeader
          user={user}
          apps={navApps}
          onOpenMenu={() => setMobileMenuOpen(true)}
          search={{ allowed: Boolean(searchAllowed), value: searchTerm, onChange: setSearchTerm, onSubmit: handleSearch, module: page }}
        />

        {/* ========== TOP HEADER ========== */}
        <div className="max-md:hidden border-b bg-card px-2 sm:px-4 py-2 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* ===== LEFT ZONE ===== */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Mobile Menu */}
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden shrink-0"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>

                <SheetContent side="left" className="w-72 p-0 gap-0 overflow-hidden">
                  <SheetHeader className="p-5 border-b">
                    <SheetTitle className="flex items-center gap-3">
                      <div className="relative shrink-0">
                        <Avatar className="h-8 w-8 shadow-sm">
                          <AvatarImage
                            src="/bade.jpg"
                            alt="Company Logo"
                            className="object-contain p-0.5"
                          />
                        </Avatar>
                        <ChristmasHat show={Boolean(user?.user)} />
                      </div>
                      <div>
                        <div className="font-semibold">Bade</div>
                        <Badge
                          variant="secondary"
                          className="text-xs text-muted-foreground"
                        >
                          Business Manager .v4.1
                        </Badge>
                      </div>
                    </SheetTitle>
                  </SheetHeader>

                  <nav className="flex-1 p-4 space-y-1 overflow-auto">
                    {user.business &&
                      user.user &&
                      !isDashboard && <BackButton />}

                    {navApps.map((item) => {
                        const isActive =
                          pathname ===
                          appHref(base, item);
                        return (
                          <Button
                            key={item._id || item.url}
                            disabled={isActive}
                            variant={isActive ? "destructive" : "ghost"}
                            className="w-full justify-start cursor-pointer"
                            onClick={() =>
                              router.push(
                                appHref(base, item),
                              )
                            }
                          >
                            {item.Name}
                          </Button>
                        );
                      })}

                    {!isDashboard && (
                      <Button
                        variant="ghost"
                        className="w-full justify-start cursor-pointer"
                        onClick={() => router.push(base)}
                      >
                        Business Overview
                      </Button>
                    )}
                    
                  </nav>

                  {/* Tenant Switch - Mobile */}
                  {activeTenants.length > 0 && (
                    <div className="p-4 border-t">
                      <div className="tenant-switch space-y-1.5">
                        <div className="text-sm text-muted-foreground">
                          Switch Tenants
                        </div>
                        <Select
                          value={selectedTenantId}
                          onValueChange={handleTenantSwitch}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select tenant..." />
                          </SelectTrigger>
                          <SelectContent>
                            {activeTenants.map((tenant) => (
                              <SelectItem
                                key={toId(tenant?.tenantIds?._id)}
                                value={toId(tenant?.tenantIds?._id)}
                              >
                                {tenant?.tenantIds?.companyName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  <div className="p-1 border-t w-full user-profile">
                    <UserProfile user={user.user} biz={user.business} />
                  </div>
                </SheetContent>
              </Sheet>

              {/* Tenant Switch - Desktop */}
              {activeTenants.length > 0 && (
                <div className="hidden lg:flex items-center">
                  <div className="tenant-switch space-y-0.5">
                    <div className="text-xs text-muted-foreground">
                      Switch Tenants
                    </div>
                    <Select
                      value={selectedTenantId}
                      onValueChange={handleTenantSwitch}
                    >
                      <SelectTrigger className="w-44 h-9">
                        <SelectValue placeholder="Select tenant..." />
                      </SelectTrigger>
                      <SelectContent>
                        {activeTenants.map((tenant) => (
                          <SelectItem
                            key={toId(tenant?.tenantIds?._id)}
                            value={toId(tenant?.tenantIds?._id)}
                          >
                            {tenant?.tenantIds?.companyName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            {/* ===== CENTER ZONE (Search) ===== */}
            <div className="flex-1 flex justify-center min-w-0">
              {searchAllowed && (
                  <form
                    onSubmit={handleSearch}
                    className="flex items-center gap-2 w-full max-w-md search-form"
                  >
                    <div className="relative flex-1">
                      <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="search"
                        placeholder={`Search ${page || "module"}...`}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 h-9"
                      />
                    </div>
                    <Button type="submit" size="sm" className="h-9 shrink-0 hidden sm:inline-flex">
                      Search
                    </Button>
                  </form>
                )}
            </div>

            {/* ===== RIGHT ZONE ===== */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <NotificationBell />
              <div className="theme-toggle">
                <ThemeToggle />
              </div>

              <div className="hidden lg:flex items-center gap-3">
                <LastUpdated />

                <Button
                  variant="outline"
                  size="sm"
                  onClick={startTour}
                  className="text-xs h-8"
                >
                  Take a Tour
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Main View */}
        <div className="flex-1 min-w-0 overflow-auto p-3 sm:p-4 lg:p-6 space-y-6 sm:space-y-8 view max-md:pb-28">
          <PrivacyIdleOverlay
            idleTimeMs={300000}
            userData={user}
            requirePin={false}
          >
            <CookiesPolicyAlert />
            <ParticleBackground />
            {children}
          </PrivacyIdleOverlay>
        </div>

        {/* anonymous page counts (which screens are used on phones) */}
        <UsageBeacon />

        {/* ========== PHONE TABS + MENU (below 768px) ========== */}
        <MobileTabBar apps={navApps} onOpenMenu={() => setMobileMenuOpen(true)} />
        <MobileMenu
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          user={user}
          apps={navApps}
          tenants={activeTenants}
          selectedTenantId={selectedTenantId}
          onSwitchTenant={handleTenantSwitch}
        />
      </div>
    </div>
  );
}

// ==================== OTHER COMPONENTS ====================

export const LastUpdated = () => {
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formattedDate = now.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const formattedTime = now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      setCurrentTime(`${formattedDate} • ${formattedTime}`);
    };

    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <Separator orientation="vertical" className="h-4" />
      <div className="flex items-center gap-2">
        <Calendar className="h-4 w-4" />
        <span className="font-medium text-foreground whitespace-nowrap">
          {currentTime}
        </span>
      </div>
    </div>
  );
};

export function UserProfile({ user, biz }) {
  const router = useRouter();
  const base = useErpBase();
  const pathname = usePathname();
  const { user: session } = useUser();
  const dispatch = useDispatch();

  const logout = async () => {
    try {
      await logoutOneSignal();
      resetPostHog();
      await serverLogout().catch(() => {}); // end the server session too
      await dispatch(logoutAction());
      SuccessToast("You have been logged out successfully.");
      router.push("/Login");
    } catch (e) {
      ErrorMessage("Logout failed. Please try again.");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto p-1 w-full rounded-2xl hover:bg-muted"
        >
          <div className="flex items-center gap-3">
            <Avatar className="h-11 w-11">
              <AvatarImage src={biz.companyLogo || user.image} alt="User" />
              <AvatarFallback>
                {user.firstName.charAt(0).toUpperCase()}{" "}
                {user.lastName.trim().charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="hidden md:flex flex-col items-start">
              <span className="text-xs text-muted-foreground">
                {planLabel(biz)}{biz.subscriptionplan === "Niche" ? "" : " Plan"}
              </span>
              <span className="font-medium text-sm truncate max-w-[140px] block">
                {user.firstName} {user.lastName}
              </span>
            </div>
          </div>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-72 sm:w-80 max-w-[calc(100vw-1rem)] rounded-sm" align="end">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="font-semibold truncate">{user.Email}</span>
            <span className="text-xs text-muted-foreground">
              {user.firstName} {user.lastName}
            </span>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* V5 (mobile first) while it is rolled out: only people who can use it (lib/erpV5Access.js) */}
        {session?.canUseV5 && (
          <DropdownMenuItem asChild>
            <a href={switchHref(pathname, erpVersion(pathname) === "V5" ? "V4" : "V5")}>
              <Smartphone className="mr-2 h-4 w-4" />
              {erpVersion(pathname) === "V5" ? "Back to the current version" : "Try the new version (V5)"}
            </a>
          </DropdownMenuItem>
        )}

        {/* one login, several businesses (lib/memberships.js): shown only with more than one */}
        <SwitchBusiness />

        {/* BADE staff: career applications and referral partners (lib/referrals.js) */}
        {user.isDev === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Bade-Referrals`)}>
            <Users className="mr-2 h-4 w-4" />
            Referral partners
          </DropdownMenuItem>
        )}

        {/* BADE staff: businesses BADE collects online payments for (lib/payments/badeCollect.js) */}
        {user.isDev === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Bade-Collects`)}>
            <Landmark className="mr-2 h-4 w-4" />
            BADE collects
          </DropdownMenuItem>
        )}

        {/* BADE staff: messages to users, in the app and by email (lib/announcements.js) */}
        {user.isDev === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Bade-Messages`)}>
            <Megaphone className="mr-2 h-4 w-4" />
            Messages to users
          </DropdownMenuItem>
        )}

        {/* BADE staff: server health (lib/health.js) */}
        {user.isDev === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Bade-Health`)}>
            <Activity className="mr-2 h-4 w-4" />
            Server health
          </DropdownMenuItem>
        )}

        {/* online-store return requests (lib/store/returns.js): admins and staff who can return invoices */}
        {(user.isAdmin === true || user.cancelInvoice === true) && session?.business?.features?.onlineStore === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Store-Returns`)}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Return requests
          </DropdownMenuItem>
        )}

        {/* online-store analytics (lib/store/analytics.js): admins, CFO, invoicers */}
        {(user.isAdmin === true || user.isCFO === true || user.raiseInvoice === true) && session?.business?.features?.onlineStore === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Store-Analytics`)}>
            <BarChart3 className="mr-2 h-4 w-4" />
            Store analytics
          </DropdownMenuItem>
        )}

        {/* online-store loyalty points report (lib/store/loyalty.js): admins, CFO, accountants */}
        {(user.isAdmin === true || user.isCFO === true || user.isAccountant === true) && session?.business?.features?.onlineStore === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Loyalty-Points`)}>
            <Gift className="mr-2 h-4 w-4" />
            Loyalty points
          </DropdownMenuItem>
        )}

        {/* the audit trail (backend lib/auditTrail.js): administrators */}
        {user.isAdmin === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Audit-Trail`)}>
            <ShieldCheck className="mr-2 h-4 w-4" />
            Audit trail
          </DropdownMenuItem>
        )}

        {/* online payments collected through BADE, and payouts to the bank (lib/payments/badeMoney.js) */}
        {(user.isAdmin === true || user.isAccountant === true || user.isCFO === true) && (
          <DropdownMenuItem onClick={() => router.push(`${base}/My-Money`)}>
            <Wallet className="mr-2 h-4 w-4" />
            My money
          </DropdownMenuItem>
        )}

        {/* business administrators: is BADE working? */}
        {user.isAdmin === true && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Service-Status`)}>
            <Activity className="mr-2 h-4 w-4" />
            BADE service status
          </DropdownMenuItem>
        )}

        {/* everyone: BADE's product news emails on / off */}
        <NewsEmailsToggle />

        {/* team tasks (lib/teamTasks.js): everyone's own; HR managers also the team's */}
        <DropdownMenuItem onClick={() => router.push(`${base}/Tasks`)}>
          <ClipboardList className="mr-2 h-4 w-4" />
          My tasks
        </DropdownMenuItem>

        {/* staff appraisals (the Human Resources app): everyone's own, the ones they review, HR's cycles */}
        {hasApp(biz, "hr") && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Appraisals`)}>
            <ClipboardCheck className="mr-2 h-4 w-4" />
            Appraisals
          </DropdownMenuItem>
        )}

        {/* recruitment (the Human Resources app): HR's jobs and pipeline; everyone's interviews to do */}
        {hasApp(biz, "hr") && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Recruitment`)}>
            <Briefcase className="mr-2 h-4 w-4" />
            Recruitment
          </DropdownMenuItem>
        )}

        {/* Events & Ticketing app: managers and door staff */}
        {hasApp(biz, "events") && (user.isAdmin || user.eventManager || user.eventCheckIn || user.isAccountant || user.isCFO) && (
          <DropdownMenuItem onClick={() => router.push(`${base}/Events`)}>
            <Ticket className="mr-2 h-4 w-4" />
            Events
          </DropdownMenuItem>
        )}

       {(user.isAdmin || user.isHRM) && (
        <DropdownMenuItem
          onClick={() => router.push(`${base}/Settings`)}
        >
          <Settings className="mr-2 h-4 w-4" />
          Settings
        </DropdownMenuItem>
      )}

        <DropdownMenuItem>
          <TermsAndConditionsLink
            BusinessPlan={user?.business?.subscriptionplan}
          />
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => logout()}
        >
          <LogOut className="mr-2 h-4 w-4" /> Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}