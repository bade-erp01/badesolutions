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
  Receipt,
  Repeat,
  ShoppingCart,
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
  "merchant-biller": { short: "Merchant", icon: ShoppingCart },
  contract: { short: "Contracts", icon: FileSignature },
  subscription: { short: "Subscriptions", icon: Repeat },
  purchase: { short: "Purchases", icon: ClipboardList },
  manufacturing: { short: "Production", icon: Factory },
  assistant: { short: "Reg AI", icon: Sparkles },
  helpdesk: { short: "Help Desk", icon: LifeBuoy },
  hr: { short: "HR", icon: ClipboardCheck },
};

// bottom tabs: Home, then the first three of these the user has, then More
const TAB_ORDER = ["store", "crm", "product", "payment", "expense", "accounting", "delivery", "merchant-biller"];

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
const PAGE_OF = { hr: "Appraisals", events: "Events" }; // Events & Ticketing (url "events") opens /V4/Events

/** Has the business installed this app (its modules list)? */
export const hasApp = (business, url) => (business?.modules || []).some((m) => String(m?.url || "").toLowerCase() === String(url).toLowerCase());

/** Where an app's tile goes. */
export const appHref = (auth, app) => {
  const url = String(app?.url || "");
  if (PAGE_OF[url.toLowerCase()]) return `/${auth}/V4/${PAGE_OF[url.toLowerCase()]}`;
  return SINGLE_SEGMENT.has(url.toLowerCase()) ? `/${auth}/V4/${url}` : `/${auth}/V4/${url}/${url}`;
};

/** Is `pathname` inside this app? (/<business>/V4/<url>/...) */
export const inApp = (pathname, auth, app) => {
  const page = PAGE_OF[String(app?.url || "").toLowerCase()];
  const base = `/${String(auth || "").toLowerCase()}/v4/${String(page || app?.url || "").toLowerCase()}`;
  const p = String(pathname || "").toLowerCase();
  return p.startsWith(`${base}/`) || ((page || SINGLE_SEGMENT.has(String(app?.url || "").toLowerCase())) && p === base);
};
