// Phone layout (below 768px): short labels and icons for the ERP's apps, and which ones get a
// bottom tab. Apps open at /<business>/V4/<url>/<url> (as in Wrapper's sidebar).

import {
  Briefcase,
  ClipboardCheck,
  Calculator,
  ClipboardList,
  Factory,
  FileSignature,
  LayoutGrid,
  LifeBuoy,
  Package,
  PackageOpen,
  Receipt,
  Repeat,
  Sparkles,
  Store,
  Truck,
  Users,
  Wallet,
} from "lucide-react";

const APPS = {
  store: { short: "Store", icon: Store },
  crm: { short: "Customers", icon: Users },
  product: { short: "Products", icon: Package },
  payment: { short: "Cash", icon: Wallet },
  expense: { short: "Expense", icon: Receipt },
  accounting: { short: "Accounts", icon: Calculator },
  asset: { short: "Assets", icon: Briefcase },
  delivery: { short: "Delivery", icon: Truck },
  contract: { short: "Contracts", icon: FileSignature },
  subscription: { short: "Subscriptions", icon: Repeat },
  purchase: { short: "Purchases", icon: ClipboardList },
  manufacturing: { short: "Production", icon: Factory },
  assistant: { short: "Reg AI", icon: Sparkles },
  helpdesk: { short: "Help Desk", icon: LifeBuoy },
  hr: { short: "HR", icon: ClipboardCheck },
  facilities: { short: "Facilities", icon: PackageOpen },
};

// bottom tabs: Home, then the first three of these the user has, then More
const TAB_ORDER = ["store", "crm", "product", "payment", "expense", "accounting", "delivery", "facilities"];

export const appMeta = (app) => {
  const m = APPS[String(app?.url || "").toLowerCase()];
  return { short: m?.short || app?.Name || app?.url || "App", icon: m?.icon || LayoutGrid };
};

export function tabApps(apps = []) {
  const byUrl = new Map(apps.map((a) => [String(a.url || "").toLowerCase(), a]));
  return TAB_ORDER.map((u) => byUrl.get(u)).filter(Boolean).slice(0, 3);
}

// Apps whose page sits directly at /<business>/V4/<url> rather than /<url>/<url>
// (Reg AI, url "Assistant", is the existing Assistant page).
const SINGLE_SEGMENT = new Set(["assistant"]);
// Apps whose page has another name: the Human Resources app (url "hr") opens Appraisals
const PAGE_OF = { hr: "Appraisals", events: "Events", facilities: "Facilities" }; // Events & Ticketing (url "events") opens /V4/Events

/** Has the business installed this app (its modules list)? */
export const hasApp = (business, url) => (business?.modules || []).some((m) => String(m?.url || "").toLowerCase() === String(url).toLowerCase());

/** Facilities is for all staff of a business that has it, whatever apps each person was given. */
export const withFacilities = (apps, business) =>
  hasApp(business, "facilities") && !apps.some((a) => String(a?.url || "").toLowerCase() === "facilities") ? [...apps, { Name: "Facilities", url: "facilities" }] : apps;

/** Where an app's tile goes. `base`: "/<business>/V4" or "/V5" (useErpBase). */
export const appHref = (base, app) => {
  const url = String(app?.url || "");
  if (PAGE_OF[url.toLowerCase()]) return `${base}/${PAGE_OF[url.toLowerCase()]}`;
  return SINGLE_SEGMENT.has(url.toLowerCase()) ? `${base}/${url}` : `${base}/${url}/${url}`;
};

/** Is `pathname` inside this app? (/<business>/V4/<url>/...) */
export const inApp = (pathname, base, app) => {
  const page = PAGE_OF[String(app?.url || "").toLowerCase()];
  const home = `${String(base || "")}/${String(page || app?.url || "")}`.toLowerCase();
  const p = String(pathname || "").toLowerCase();
  return p.startsWith(`${home}/`) || ((page || SINGLE_SEGMENT.has(String(app?.url || "").toLowerCase())) && p === home);
};
