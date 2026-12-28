"use client";

// A link copied from another business (or kept after switching business) must not open an app
// the current business hasn't installed. Pages of an app-store app the business doesn't have
// (business.lockedApps from GET /api/v1/Session, backend lib/appGuard.js) show "not installed"
// instead of the page, for everyone, admins too. The backend refuses those apps' requests as well;
// this keeps the page from opening at all.
//
//   - The link's business part (/<slug>/V4/...) must be the signed-in business (the slug the
//     login page makes from the business name): a link from another business moves to the same
//     page of the user's own business, and is checked there.
//   - App pages: /<slug>/V4/<Module>/<app url>/..., and the apps with their own page
//     (/<slug>/V4/Appraisals is the Human Resources app, /<slug>/V4/Assistant is Reg AI).

import Link from "next/link";
import { useEffect } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { erpVersion } from "@/lib/erpPath";

// the same slug as the login page and the backend (lib/payments/billing.js slugOf)
export const slugOf = (name) => String(name || "").toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
const norm = (s) => String(s || "").trim().toLowerCase();
const decode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// pages right under /V4 (or /V5) that belong to one app-store app
const PAGE_APPS = { appraisals: "hr", recruitment: "hr", payroll: "hr", assistant: "assistant", events: "events", facilities: "facilities" };
// sold in the app store: locked when not installed, even if the catalogue couldn't be read
const ALWAYS_STORE_APPS = ["hr", "facilities"];

/** The app-store app a path belongs to ("" for core pages). */
export function appOfPath(pathname) {
  const parts = String(pathname || "").split("/"); // ["", slug, "V4" or "V5", a, b, ...]
  if (!["v4", "v5"].includes(norm(parts[2]))) return "";
  const page = norm(parts[3]);
  if (PAGE_APPS[page]) return PAGE_APPS[page];
  return norm(parts[4]);
}

export default function AppInstalledGuard({ lockedApps = [], businessName = "", modules = [], children }) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const { auth } = useParams() || {};
  const own = slugOf(businessName);
  const otherBusiness = Boolean(own && auth && norm(decode(String(auth))) !== own);

  useEffect(() => {
    if (!otherBusiness) return;
    const rest = pathname.split("/").slice(2).join("/");
    router.replace(`/${own}/${rest}${window.location.search || ""}`);
  }, [otherBusiness, own, pathname, router]);

  if (otherBusiness) return null; // on the way to the user's own business

  const app = appOfPath(pathname);
  const installed = new Set((modules || []).flatMap((m) => [norm(m?.url), norm(m?.Name)]));
  const locked =
    Boolean(app) &&
    (lockedApps.some((u) => norm(u) === app) || (ALWAYS_STORE_APPS.includes(app) && !installed.has(app)));
  if (!locked) return children;

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="max-w-md space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm">
        <PackageX className="mx-auto h-10 w-10 text-muted-foreground" />
        <h1 className="text-lg font-semibold">This app isn&apos;t installed</h1>
        <p className="text-sm text-muted-foreground">
          {businessName || "This business"} doesn&apos;t have this app. A link to an app only opens in a business that has
          installed it. An administrator can add it from the app store.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link href={`/${own || auth}/${erpVersion(pathname)}`}>Back to dashboard</Link>
          </Button>
          <Button asChild>
            <Link href={`/${own || auth}/Apps`}>App store</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
