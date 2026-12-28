"use client";

// Page finder: Ctrl+K (⌘K on a Mac) opens a search over the ERP pages THIS user may open, and
// Enter goes there. It has no button on purpose: the shortcut is the only way in.
//
// Access: the list is built from the same rules the app's own menus use — the user's apps
// (a Basic business gets the Basic set, as in the sidebar), the accounting sections by role
// (accounting/page.js), the "New …" forms by permission, and the Settings tabs for admins
// (HR managers: users). The backend still checks every page and request; this only decides what
// is offered.

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CornerDownLeft } from "lucide-react";
import { useUser } from "@/components/UserProvider";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { appHref, appMeta, hasApp } from "@/app/Components/mobile/apps";
import { useErpBase } from "@/lib/useErpBase";
import { hasActiveAddOn } from "@/lib/addons";
import { showSupplierOrdersMenu } from "@/app/Components/SupplierOrders/permissions";

const BASIC_APPS = [
  { Name: "CRM", url: "crm" },
  { Name: "Product Management", url: "product" },
  { Name: "Cash Register", url: "payment" },
  { Name: "Stores Operations", url: "store" },
];

// accounting sections and who may open them (as in accounting/page.js)
const ACCOUNTING = [
  ["Equity", "Equity", ["admin", "cfo"]],
  ["Accounts Receivable", "Receivables", ["admin", "cfo", "accountant"]],
  ["Accounts Payable", "Payables", ["admin", "cfo", "accountant"]],
  ["Balance Sheet", "BalanceSheet", ["admin", "cfo"]],
  ["Income Statement (P&L)", "P&L", ["admin", "cfo"]],
  ["Chart of Accounts", "Chart-Of-Accounts", ["admin", "cfo"]],
  ["Journal Entries", "Journal-Entries", ["admin", "cfo", "accountant"]],
  ["Bank Accounts", "Bank-Accounts", ["admin", "cfo", "accountant"]],
  ["Books Cut-over (opening balances)", "Books-Cutover", ["admin", "cfo", "accountant"]],
  ["Payroll", "PayRoll", ["admin", "hrm"]],
  ["Tax Report", "Tax-Report", ["admin", "cfo", "accountant"]],
  ["Credit Risk", "Credit-Risk", ["admin", "cfo", "accountant"]],
  ["Inventory Costing", "Inventory-Costing", ["admin", "cfo", "accountant"]],
];

const SETTINGS_TABS = [
  ["general", "Business Account"],
  ["users", "Users and Permissions"],
  ["notifications", "Notifications, SMS & WhatsApp"],
  ["store", "Online Store: price list, promotions, coupons"],
  ["delivery", "Delivery Fees"],
  ["cancellations", "Cancellation Reasons"],
  ["returns", "Store Returns"],
  ["loyalty", "Loyalty Points and Referrals"],
  ["pricelists", "Price Lists"],
  ["email", "Email Sending"],
  ["nrs", "NRS E-Invoice"],
  ["birthdays", "Customer Birthdays"],
  ["payments", "Online Payments"],
  ["audit", "Audit Logs"],
  ["App", "App Store"],
];

/** The pages this user may open: [{ group, label, href, keywords }]. */
export function routesFor({ auth, base = `/${auth}/V4`, user, business }) {
  if (!auth || !user) return [];
  const out = [{ group: "Go to", label: "Dashboard", href: base, keywords: "home start" }];
  // the Human Resources app: everyone's own appraisals
  if (hasApp(business, "hr")) out.push({ group: "Go to", label: "Appraisals", href: `${base}/Appraisals`, keywords: "appraisal performance review kpi hr" });
  if (hasApp(business, "hr")) out.push({ group: "Go to", label: "Recruitment", href: `${base}/Recruitment`, keywords: "recruitment hiring jobs careers candidates applicants vacancy cv hr" });
  // Events & Ticketing app: events, attendees, the door check-in
  if (hasApp(business, "events")) out.push({ group: "Go to", label: "Events", href: `${base}/Events`, keywords: "events tickets ticketing registration rsvp check-in attendees guests" });
  if (hasApp(business, "facilities")) out.push({ group: "Go to", label: "Facilities", href: `${base}/Facilities`, keywords: "facilities request items store school supplies return borrow storekeeper" });
  out.push({ group: "Go to", label: "My tasks", href: `${base}/Tasks`, keywords: "tasks to do assigned work team" });
  if (user.isAdmin) out.push({ group: "Go to", label: "Request a custom app", href: `${base}/Custom-Apps`, keywords: "custom app build develop request feature" });
  const add = (group, label, href, keywords = "") => out.push({ group, label, href, keywords });
  if (user.isAdmin) add("Go to", "Audit trail", `${base}/Audit-Trail`, "audit trail log history who changed deleted exported security roles keys");
  if (user.isAdmin || user.isAccountant || user.isCFO) add("Go to", "My money", `${base}/My-Money`, "money payouts paystack online payments settlements bank fees collected");
  if ((user.isAdmin || user.cancelInvoice) && business?.features?.onlineStore === true) add("Go to", "Return requests", `${base}/Store-Returns`, "returns return requests refund online store shopper rma");
  if ((user.isAdmin || user.isCFO || user.raiseInvoice) && business?.features?.onlineStore === true) add("Go to", "Store analytics", `${base}/Store-Analytics`, "analytics visitors traffic conversion funnel searches online store report");
  if ((user.isAdmin || user.isCFO || user.isAccountant) && business?.features?.onlineStore === true) add("Go to", "Loyalty points", `${base}/Loyalty-Points`, "loyalty points referrals rewards owed online store report");
  if (user.isDev) add("BADE", "Ad-hosting requests", `${base}/Bade-Ads`, "sponsored ads stores publishers approval review");

  const apps = (business?.subscriptionplan?.trim() === "Basic"
    ? BASIC_APPS
    : (user.Apps || []).filter((a) => a && a.url && a.url !== "employee")).filter((a) => !["hr", "events", "facilities"].includes(String(a.url).toLowerCase())); // HR: "Appraisals"; Events, Facilities: above
  const has = new Set(apps.map((a) => String(a.url).toLowerCase()));
  for (const app of apps) add("Apps", app.Name || appMeta(app).short, appHref(base, app), `${appMeta(app).short} ${app.url}`);

  const roles = new Set([user.isAdmin && "admin", user.isHRM && "hrm", user.isCFO && "cfo", user.isAccountant && "accountant"].filter(Boolean));

  if (has.has("store")) {
    if (user.isAdmin) add("Create", "New store", `${base}/Forms/store`, "warehouse add");
    if (user.raiseLpo || user.editVendor) add("Stores", "Vendors", `${base}/vendor/vendor`, "suppliers");
    if (user.isAdmin && (user.raiseLpo || user.editVendor)) add("Create", "New vendor", `${base}/Forms/vendor`, "supplier add");
    if (user.raiseLpo || user.allowInternalTransfers) {
      add("Stores", "Purchases", `${base}/purchases/purchases`, "lpo purchase orders");
      add("Stores", "Transits", `${base}/transits/transits`, "transfers in transit");
      add("Stores", "Product transfer", `${base}/product-transfer/product-transfer`, "move stock warehouse");
    }
  }
  // products supplied to order: what each supplier sends straight to the customer
  if (showSupplierOrdersMenu(user, business)) add("Stores", "Supplier orders", `${base}/supplier-orders/supplier-orders`, "supplied to order dropship dropshipping vendor sends customer");
  if (has.has("crm")) {
    add("Sales", "Sales invoices", `${base}/Sales/Sales`, "bills orders invoices");
    if (user.createCustomer) add("Create", "New customer", `${base}/Forms/crm`, "client add");
  }
  if (has.has("product") && user.createProduct) add("Create", "New product", `${base}/Forms/product`, "item add");
  if (has.has("asset") && user.AssetManager) add("Create", "New asset", `${base}/Forms/asset`, "fixed asset add");
  if (has.has("expense") && user.expenseUser) add("Create", "New expense", `${base}/Forms/expense`, "spend add");
  if (has.has("accounting")) {
    for (const [label, seg, allowed] of ACCOUNTING) {
      if (seg === "Inventory-Costing" && !hasActiveAddOn(business, "inventoryCosting")) continue; // paid add-on
      if (allowed.some((r) => roles.has(r))) add("Accounting", label, `${base}/accounting/accounting/${seg}/${seg}`, "accounting finance");
    }
  }

  if (user.isAdmin) {
    // add-on sections only for businesses that have them (as on the Settings page)
    const needs = { store: "onlineStore", returns: "onlineStore", loyalty: "onlineStore", nrs: "nrsEInvoice" };
    const has = (k) => (business?.features ? business.features[k] === true : true);
    for (const [tab, label] of SETTINGS_TABS) if (!needs[tab] || has(needs[tab])) add("Settings", label, `${base}/Settings?tab=${tab}`, "settings");
  } else if (user.isHRM) {
    add("Settings", "Users and Permissions", `${base}/Settings?tab=users`, "settings staff");
  }
  return out;
}

export default function RouteFinder() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const params = useParams();
  const base = useErpBase();
  const { user } = useUser();

  // Ctrl+K / ⌘K only; caught before other page shortcuts (POS scanner) see it
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const routes = useMemo(
    () => routesFor({ auth: params?.auth, base, user: user?.user, business: user?.business }),
    [params?.auth, user?.user, user?.business],
  );
  const groups = useMemo(() => {
    const m = new Map();
    for (const r of routes) m.set(r.group, [...(m.get(r.group) || []), r]);
    return [...m.entries()];
  }, [routes]);

  if (!routes.length) return null;
  const go = (href) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Go to a page" description="Search the pages you can open">
      <CommandInput placeholder="Go to a page… (Ctrl+K)" />
      <CommandList>
        <CommandEmpty>No page you can open matches.</CommandEmpty>
        {groups.map(([group, items]) => (
          <CommandGroup key={group} heading={group}>
            {items.map((r) => (
              <CommandItem key={r.href} value={`${r.label} ${group} ${r.keywords}`} onSelect={() => go(r.href)}>
                <span className="flex-1">{r.label}</span>
                <CornerDownLeft className="opacity-40" aria-hidden="true" />
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
