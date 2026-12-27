"use client";

import React, { useState, useEffect, useMemo } from "react";
import { subscriptionLabel } from "@/lib/subscription";
import {
  UserPlus,
  Search,
  Edit3,
  Loader2,
  X,
  ExternalLink,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import moment from "moment";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import {
  ErrorMessage,
  SuccessToast,
  plsWait,
} from "../../../../../Functions/Mics";
import api from "@/lib/api";
import BusinessLogoUpload from "@/app/Components/BusinessLogoUpload";
import PosAccounts from "@/app/Components/PosAccounts";
import BuyLicencesButton from "@/app/Components/BuyLicencesButton";
import UpgradePlanButton from "@/app/Components/UpgradePlanButton";
import AddNicheButton from "@/app/Components/AddNicheButton";
import RenewButton from "@/app/Components/Renew";
import AddOnsBilling from "@/app/Components/AddOnsBilling";
import { useUser } from "@/components/UserProvider";
import { safeUrl } from "@/lib/security/safeUrl";
import DeliveryFees from "./DeliveryFees";
import CourierDelivery from "./CourierDelivery";
import B2BShop from "./B2BShop";
import B2BAccess from "./B2BAccess";
import CancellationReasons from "./CancellationReasons";
import StoreReturns from "./StoreReturns";
import StoreLoyalty from "./StoreLoyalty";
import PriceLists from "./PriceLists";
import EmailSending from "./EmailSending";
import NrsEInvoice from "./NrsEInvoice";
import CustomerBirthdays from "./CustomerBirthdays";
import MessagingSettings from "./MessagingSettings";
import OnlinePayments from "./OnlinePayments";
import OnlineStore from "./OnlineStore";
import DepartmentsSettings from "./DepartmentsSettings";
import AddExistingUser from "./AddExistingUser";
import { hasApp } from "@/app/Components/mobile/apps";
import { planLabel } from "@/lib/niches";

/* Shared Tailwind classes */
const inputCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const textareaCls =
  "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const labelCls =
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70";
const badgeCls =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors";

export default function SettingsPage({
  userList,
  userData,
  businessInfo,
  baseUrl,
  auditLogs = [],
  customerList,
  storeList,
}) {
  const [activeTab, setActiveTab] = useState("general");
  // Determine user role
  const isAdmin = userData?.user?.isAdmin === true;
  const isHRM = userData?.user?.isHRM === true;
  // ?tab=email (e.g. from the "your email account isn't sending" notification, or the Ctrl+K
  // page finder) opens that tab, also when the page is already open
  const tabParam = useSearchParams().get("tab");
  useEffect(() => {
    if (tabParam && ["general", "users", "notifications", "delivery", "couriers", "b2b", "b2b-access", "cancellations", "returns", "loyalty", "pricelists", "email", "nrs", "birthdays", "payments", "store", "departments", "audit", "App"].includes(tabParam)) setActiveTab(tabParam);
  }, [tabParam]);
  // from the props, not kept in state: router.refresh() after adding someone brings a new list
  const users = useMemo(
    () => userList?.data?.filter((user) => user.isDev !== true) || [],
    [userList],
  );

  // add-on settings only for businesses that have them (backend lib/addons.js settingsFeatures;
  // before the backend sends features, everything shows as before)
  const has = (k) => (businessInfo?.features ? businessInfo.features[k] === true : true);
  // a business that signed up by niche (backend lib/niches.js) sees only the settings of its apps
  const { sells, sellsGoods, hasNicheApp } = nicheApps(userData?.business);

  // only when the backend says so: it is still being built (COURIER_DELIVERY)
  const hasCouriers = businessInfo?.features?.courierDelivery === true;
  const hasB2B = businessInfo?.features?.b2b === true; // likewise (B2B_CONNECT), and only where BADE staff switched it on
  const isStaff = userData?.user?.isDev === true;

  // Sections, grouped (?tab ids unchanged: links and the Ctrl+K page finder use them)
  const groups = [
    {
      label: "Business",
      items: [
        { id: "general", label: "Business account", show: isAdmin },
        { id: "audit", label: "Audit logs", show: isAdmin },
        { id: "App", label: "App Store", show: isAdmin },
      ],
    },
    {
      label: "People",
      items: [
        { id: "users", label: "Users & permissions", show: isAdmin || isHRM },
        { id: "departments", label: "Departments & job titles", show: isAdmin || isHRM },
      ],
    },
    {
      label: "Sales",
      items: [
        { id: "pricelists", label: "Price lists", show: isAdmin && sellsGoods },
        { id: "store", label: "Online store", show: isAdmin && has("onlineStore") },
        { id: "delivery", label: "Delivery fees", show: isAdmin && sellsGoods },
        { id: "couriers", label: "Courier delivery", show: isAdmin && hasCouriers },
        { id: "b2b", label: "B2B shop", show: isAdmin && hasB2B },
        { id: "cancellations", label: "Cancellation reasons", show: isAdmin && sellsGoods },
        { id: "returns", label: "Store returns", show: isAdmin && has("onlineStore") },
        { id: "loyalty", label: "Loyalty", show: isAdmin && has("onlineStore") },
        { id: "payments", label: "Online payments", show: isAdmin && sells },
        { id: "nrs", label: "NRS e-invoice", show: isAdmin && has("nrsEInvoice") },
      ],
    },
    {
      label: "Messages",
      items: [
        { id: "notifications", label: "Notifications", show: isAdmin },
        { id: "email", label: "Email sending", show: isAdmin },
        { id: "birthdays", label: "Customer birthdays", show: isAdmin && hasNicheApp("crm") },
      ],
    },
    { label: "BADE staff", items: [{ id: "b2b-access", label: "B2B access", show: isStaff }] },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show) }))
    .filter((g) => g.items.length);
  const tabs = groups.flatMap((g) => g.items);
  // an HR manager has no Business account section: open on the first section they can see
  useEffect(() => {
    if (tabs.length && !tabs.some((t) => t.id === activeTab)) setActiveTab(tabs[0].id);
  }, [activeTab, tabs]);

  const logs =
    auditLogs?.length > 0
      ? auditLogs
      : businessInfo?.AuditLog ||
        businessInfo?.auditLogs ||
        businessInfo?.logs ||
        [];

  return (
    <div className="w-full min-w-0">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-2 text-muted-foreground">
            Manage your business, people, sales and messages.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* phones and tablets: one dropdown */}
        <div className="lg:hidden">
          <label htmlFor="settings-section" className="sr-only">Settings section</label>
          <select
            id="settings-section"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
            className={selectCls}
          >
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.items.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* desktop: grouped side menu */}
        <nav aria-label="Settings sections" className="hidden lg:block">
          <div className="sticky top-4 space-y-5 rounded-lg border bg-card p-3">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</p>
                <div role="tablist" aria-orientation="vertical" className="space-y-0.5">
                  {g.items.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
                        activeTab === tab.id
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Render tab content only if user has access (min-w-0: wide content scrolls inside, not the page) */}
        <div className="min-w-0">
        {activeTab === "general" && isAdmin && (
          <CompanyProfileForm
            data={businessInfo}
            userData={userData}
            customerList={customerList}
            storeList={storeList}
          />
        )}
        {activeTab === "users" && (isAdmin || isHRM) && <UsersPermissionsPage users={users} />}
        {activeTab === "notifications" && isAdmin && (
          <div className="space-y-6">
            <NotificationSettings data={businessInfo} userData={userData} />
            <MessagingSettings isAdmin={isAdmin} />
          </div>
        )}
        {activeTab === "delivery" && isAdmin && <DeliveryFees isAdmin={userData?.user?.isAdmin === true} />}
        {activeTab === "couriers" && isAdmin && hasCouriers && <CourierDelivery />}
        {activeTab === "b2b" && isAdmin && hasB2B && <B2BShop />}
        {activeTab === "b2b-access" && isStaff && <B2BAccess />}
        {activeTab === "cancellations" && isAdmin && <CancellationReasons isAdmin={isAdmin} />}
        {activeTab === "returns" && isAdmin && has("onlineStore") && <StoreReturns isAdmin={isAdmin} />}
        {activeTab === "loyalty" && isAdmin && has("onlineStore") && <StoreLoyalty isAdmin={isAdmin} />}
        {activeTab === "pricelists" && isAdmin && <PriceLists business={businessInfo} />}
        {activeTab === "email" && isAdmin && (
          <EmailSending
            isAdmin={userData?.user?.isAdmin === true}
            adminEmail={userData?.user?.Email}
            companyName={businessInfo?.companyName}
          />
        )}
        {activeTab === "birthdays" && isAdmin && (
          <CustomerBirthdays isAdmin={isAdmin} businessName={businessInfo?.companyName} />
        )}
        {activeTab === "nrs" && isAdmin && has("nrsEInvoice") && (
          <NrsEInvoice isAdmin={userData?.user?.isAdmin === true} />
        )}
        {activeTab === "payments" && isAdmin && <OnlinePayments isAdmin={isAdmin} />}
        {activeTab === "store" && isAdmin && has("onlineStore") && <OnlineStore isAdmin={isAdmin} business={businessInfo} stores={storeList} />}
        {activeTab === "departments" && (isAdmin || isHRM) && <DepartmentsSettings />}
        {activeTab === "audit" && isAdmin && <AuditLogsPanel logs={logs} />}
        {activeTab === "App" && isAdmin && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Button asChild>
                <Link
                  href="/auth/Apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2"
                >
                  Go to App Store
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}
        </div>
        </div>
      </div>
    </div>
  );
}

// Which settings a niche business (backend lib/niches.js) needs. Businesses on the older plans
// (Basic/Standard) see everything, as before.
function nicheApps(business) {
  const byNiche = business?.subscriptionplan === "Niche";
  const installed = new Set((business?.modules || []).map((m) => String(m?.url || "").toLowerCase()));
  const hasNicheApp = (...urls) => !byNiche || urls.some((u) => installed.has(u));
  return {
    byNiche,
    hasNicheApp,
    sells: hasNicheApp("crm", "payment", "store", "product", "events", "subscription", "contract"),
    sellsGoods: hasNicheApp("store", "product"),
  };
}
/* ========================================================================
   COMPANY PROFILE FORM
   ======================================================================== */
function CompanyProfileForm({ data, userData, customerList, storeList }) {
  const router = useRouter();
  const [formData, setFormData] = useState(data || {});
  const [modules] = useState(data?.modules || []);
  const { sells } = nicheApps(data);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Safely extract arrays (handles both { data: [] } and plain arrays)
  const customers = Array.isArray(customerList)
    ? customerList
    : customerList?.data || [];

  const stores = Array.isArray(storeList)
    ? storeList
    : storeList?.data || [];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData?._id) {
      ErrorMessage("Business ID missing");
      return;
    }

    setIsSubmitting(true);
    plsWait("Saving company profile...");

    try {
      // the business name can change; the business email can't (it's how BADE tells businesses apart)
      const payload = {
        companyName: String(formData.companyName || "").trim(),
        Tel: formData.Tel,
        shopAddress: formData.shopAddress || "",
        companyCity: formData.companyCity || "",
        companyState: formData.companyState || "",
        BusinessType: formData.BusinessType || "",
        industryType: formData.industryType || "",
        website: formData.website || "",
        invoicePolicy: formData.invoicePolicy || "",
        allowPriceChangeOnInvoice: !!formData.allowPriceChangeOnInvoice,
        allowSkuSplitting: !!formData.allowSkuSplitting,
        InvoiceRestriction: !!formData.InvoiceRestriction,
        allowCreditLimit: formData.allowCreditLimit || "",
        clearNotification: formData.clearNotification || "",
        // "" = the POS sells from the e-commerce store's warehouse
        posWarehouse: formData.posWarehouse || "",
        posBiller: formData.posBiller || "",
        invoicePaper: formData.invoicePaper === "80mm" ? "80mm" : "A4",
        recycledInvoiceRef: formData.recycledInvoiceRef === "suffix" ? "suffix" : "new",
        // staff may sign in with Google (backend GoogleLoginChecker); on unless switched off
        allowGoogleSignIn: formData.allowGoogleSignIn !== false,
      };

      const res = await api.patch(`/api/account/${formData._id}`, payload);

      const result = res.data;

      if (!res.ok) {
        throw new Error(result?.error || result?.message || (res.status === 0 ? res.error : "Update failed"));
      }

      SuccessToast(result?.message || "Company profile updated successfully");
      router.refresh();
    } catch (err) {
      ErrorMessage(err.message || "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Header Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6" data-tour="settings-logo">
          <BusinessLogoUpload
            logo={formData.companyLogo}
            name={formData.companyName}
            onChange={(url) => { setFormData((prev) => ({ ...prev, companyLogo: url })); router.refresh(); }}
          />
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight truncate">
              {formData.companyName}
            </h2>
            <div className="flex flex-wrap gap-2 mt-2">
              {formData.isVerified && (
                <span
                  className={`${badgeCls} border-transparent bg-secondary text-secondary-foreground`}
                >
                  ✓ Verified
                </span>
              )}
              {formData.isActive && (
                <span
                  className={`${badgeCls} border-transparent bg-primary text-primary-foreground`}
                >
                  Active
                </span>
              )}
            </div>
          </div>
          <Button
            type="submit"
            size="lg"
            className="shrink-0"
            data-tour="settings-save"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </CardHeader>
      </Card>

      {/* two fixed columns: business details on the left, how the business works on the right */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4 min-w-0">
        {/* Company Information */}
        <Card data-tour="settings-details">
          <CardHeader>
            <CardTitle>Company Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="companyName" className={labelCls}>Company Name</label>
              <input
                id="companyName"
                name="companyName"
                value={formData.companyName || ""}
                onChange={handleChange}
                required
                minLength={2}
                maxLength={120}
                className={inputCls}
              />
              <p className="text-xs text-muted-foreground">Shown on your invoices, payslips, store and emails.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="email" className={labelCls}>
                  Business Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email || ""}
                  readOnly
                  aria-readonly="true"
                  className={`${inputCls} cursor-not-allowed bg-muted/50`}
                />
                <p className="text-xs text-muted-foreground">Your business&apos;s identity on BADE, so it can&apos;t be changed here. To change it, contact BADE support.</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="Tel" className={labelCls}>
                  Phone Number
                </label>
                <input
                  id="Tel"
                  name="Tel"
                  value={formData.Tel || ""}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="shopAddress" className={labelCls}>
                Shop Address
              </label>
              <textarea
                id="shopAddress"
                name="shopAddress"
                value={formData.shopAddress || ""}
                onChange={handleChange}
                className={textareaCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="companyCity" className={labelCls}>
                  City
                </label>
                <input
                  id="companyCity"
                  name="companyCity"
                  value={formData.companyCity || ""}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="companyState" className={labelCls}>
                  State
                </label>
                <input
                  id="companyState"
                  name="companyState"
                  value={formData.companyState || ""}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="BusinessType" className={labelCls}>
                Business Type
              </label>
              <select
                id="BusinessType"
                name="BusinessType"
                value={formData.BusinessType || ""}
                onChange={handleChange}
                className={selectCls}
              >
                <option value="">Select business type</option>
                <option value="Business">Business</option>
                <option value="Individual">Individual</option>
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="industryType" className={labelCls}>
                Industry
              </label>
              <input
                id="industryType"
                name="industryType"
                value={formData.industryType || ""}
                onChange={handleChange}
                className={inputCls}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="website" className={labelCls}>
                Website
              </label>
              <input
                id="website"
                name="website"
                value={formData.website || ""}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </CardContent>
        </Card>

        {/* Subscription Details — read only */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle>Subscription Details</CardTitle>
            <span className={`${badgeCls} border text-foreground`}>
              {subscriptionLabel(formData.subscriptionEndDate) || "Subscription has expired."}
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap justify-between items-start gap-2">
              <div>
                <p className="text-sm text-muted-foreground">Plan</p>
                <p className="font-semibold text-lg">
                  {planLabel(formData)}
                </p>
                <div className="mt-2">
                  <UpgradePlanButton plan={formData.subscriptionplan} />
                  {/* a business on niches adds another one instead of upgrading (backend lib/niches.js) */}
                  <AddNicheButton business={formData} />
                </div>
              </div>
              <span className={`${badgeCls} border text-foreground`}>
                Expires: {formData.subscriptionEndDate || "—"}
              </span>
            </div>
            <hr className="border-border" />
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <div>
                {formData.trial?.status === "active" ? (
                  <span>Free month until {formData.trial.endsAt}. Pay monthly or yearly to keep going after it.</span>
                ) : (
                  <span>
                    Amount: ₦{Number(formData.SubcriptionAmount || 0).toLocaleString()} {formData.billingCycle === "monthly" ? "a month" : "a year"}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span>Pending License: {formData.Pendinglicense}</span>
                {/* no extra users during the free month (backend lib/payments/billing.js startLicences) */}
                {formData.trial?.status !== "active" && <BuyLicencesButton plan={formData.subscriptionplan} />}
                <RenewButton business={formData} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sign-in: "Sign in with Google" for this business's staff */}
        <Card>
          <CardHeader>
            <CardTitle>Sign-in</CardTitle>
            <CardDescription>How your staff can sign in to BADE and the Sales Portal.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <label htmlFor="allowGoogleSignIn" className="text-base cursor-pointer font-medium">
                  Sign in with Google
                </label>
                <p className="text-sm text-muted-foreground">
                  {formData.allowGoogleSignIn !== false
                    ? "Staff can sign in to BADE and the Sales Portal with the Google account that uses their BADE email. Their password still works."
                    : "Off: staff must sign in with their email and password."}
                </p>
              </div>
              <Switch
                id="allowGoogleSignIn"
                checked={formData.allowGoogleSignIn !== false}
                onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, allowGoogleSignIn: checked }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* In-app notifications */}
        <Card>
          <CardHeader>
            <CardTitle>In-app notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <label htmlFor="clearNotification" className={labelCls}>
                Clear In-App Notifications
              </label>
              <select
                id="clearNotification"
                name="clearNotification"
                value={formData.clearNotification || ""}
                onChange={handleChange}
                className={selectCls}
              >
                <option value="">Leave Forever</option>
                <option value="Daily">Daily</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>
          </CardContent>
        </Card>
        </div>
        <div className="space-y-4 min-w-0">
        {/* Invoices: paper, recycled number (backend lib/billing/recycledRef.js), policy text;
            not for a niche business that sells nothing (HR only) */}
        {sells && (
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
            <CardDescription>How invoices print and are numbered. POS receipts always print on 80mm.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
              <label htmlFor="invoicePaper" className={labelCls}>
                Invoice paper
              </label>
              <select
                id="invoicePaper"
                name="invoicePaper"
                value={formData.invoicePaper === "80mm" ? "80mm" : "A4"}
                onChange={handleChange}
                className={selectCls}
              >
                <option value="A4">A4 (full page, PDF)</option>
                <option value="80mm">80mm (receipt printer roll)</option>
              </select>
            </div>
              <div className="space-y-2">
              <label htmlFor="recycledInvoiceRef" className={labelCls}>
                Recycled invoice number
              </label>
              <select
                id="recycledInvoiceRef"
                name="recycledInvoiceRef"
                value={formData.recycledInvoiceRef === "suffix" ? "suffix" : "new"}
                onChange={handleChange}
                className={selectCls}
              >
                <option value="new">A new invoice number (e.g. 002900)</option>
                <option value="suffix">The cancelled invoice&apos;s number with a suffix (e.g. 002881-R1)</option>
              </select>
            </div>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">The recycled number applies to invoices recycled from now on.</p>
            <div className="space-y-2">
              <label htmlFor="invoicePolicy" className={labelCls}>
                Invoice Policy
              </label>
              <input
                id="invoicePolicy"
                name="invoicePolicy"
                value={formData.invoicePolicy || ""}
                onChange={handleChange}
                className={inputCls}
              />
            </div>
          </CardContent>
        </Card>
        )}

        {/* Sales rules (Standard plan) */}
        {hasApp(data, "pos") && (
          <Card>
            <CardHeader>
              <CardTitle>Sales rules</CardTitle>
              <CardDescription>What staff may do on invoices, and how credit limits apply.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="allowPriceChangeOnInvoice"
                    className="text-base cursor-pointer font-medium"
                  >
                    Price Change on Invoice
                  </label>
                  <p className="text-sm text-muted-foreground">
                    {formData.allowPriceChangeOnInvoice
                      ? "Allowed"
                      : "Blocked"}
                  </p>
                </div>
                <Switch
                  id="allowPriceChangeOnInvoice"
                  checked={!!formData.allowPriceChangeOnInvoice}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      allowPriceChangeOnInvoice: checked,
                    }))
                  }
                />
              </div>

              <hr className="border-border" />

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="allowSkuSplitting"
                    className="text-base cursor-pointer font-medium"
                  >
                    Product SKU Splitting
                  </label>
                  <p className="text-sm text-muted-foreground">
                    {formData.allowSkuSplitting ? "Allowed" : "Blocked"}
                  </p>
                </div>
                <Switch
                  id="allowSkuSplitting"
                  checked={!!formData.allowSkuSplitting}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      allowSkuSplitting: checked,
                    }))
                  }
                />
              </div>

              <hr className="border-border" />

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="InvoiceRestriction"
                    className="text-base cursor-pointer font-medium"
                  >
                    Invoice Restriction
                  </label>
                  <p className="text-sm text-muted-foreground">
                    {formData.InvoiceRestriction
                      ? "No restriction on Draft Sales"
                      : "Apply restriction after 24 hours"}
                  </p>
                </div>
                <Switch
                  id="InvoiceRestriction"
                  checked={!!formData.InvoiceRestriction}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({
                      ...prev,
                      InvoiceRestriction: checked,
                    }))
                  }
                />
              </div>

              <hr className="border-border" />

              <div className="space-y-2">
                <label htmlFor="allowCreditLimit" className={labelCls}>
                  Credit Limit Application
                </label>
                <select
                  id="allowCreditLimit"
                  name="allowCreditLimit"
                  value={formData.allowCreditLimit || ""}
                  onChange={handleChange}
                  className={selectCls}
                >
                  <option value="">
                    This doesn&apos;t apply to my business
                  </option>
                  <option value="Customer">Customers</option>
                  <option value="Warehouse">Warehouse</option>
                </select>
              </div>

            </CardContent>
          </Card>
        )}

        {/* P.O.S (only with the POS app); the online store's warehouse is on Settings → Online store */}
        {formData.subscriptionplan === "Standard" && (
          <Card>
            <CardHeader>
              <CardTitle>P.O.S</CardTitle>
              <CardDescription>The cash register: where it sells from and who it bills. The online store&apos;s settings are under Online store.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="posWarehouse" className={labelCls}>
                  P.O.S warehouse
                </label>
                <select
                  id="posWarehouse"
                  name="posWarehouse"
                  value={formData.posWarehouse || ""}
                  onChange={handleChange}
                  className={selectCls}
                >
                  <option value="">Same as the online store (Settings → Online store)</option>
                  {stores.map((store) => (
                    <option key={store._id} value={store._id}>
                      {store.WHName || store.name || "Unnamed Store"}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">The cash register sells and takes stock from this warehouse.</p>
              </div>

              </div>
              <PosAccounts current={formData.posAccounts || {}} />

              <div className="space-y-2">
                <label htmlFor="posBiller" className={labelCls}>
                  P.O.S Biller
                </label>
                <select
                  id="posBiller"
                  name="posBiller"
                  value={formData.posBiller || ""}
                  onChange={handleChange}
                  className={selectCls}
                >
                  <option value="">Choose from customer list</option>
                  {customers.map((customer) => (
                    <option key={customer._id} value={customer._id}>
                      {customer.Username ||
                        customer.customerName ||
                        customer.name ||
                        "Unnamed Customer"}
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>
        )}
        </div>
      </div>

      {/* Monthly apps (shown to admins of businesses on add-on billing): full width */}
      <AddOnsBilling />

      {/* Modules */}
      <Card>
        <CardHeader>
          <CardTitle>Modules</CardTitle>
          <CardDescription>
            System modules and installation status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modules.map((module, index) => (
              <Card key={module._id || index} className="border">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div className="font-semibold min-w-0 break-words">{module.Name}</div>
                    <span
                      className={`${badgeCls} border-transparent ${
                        module.installed
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      Installed
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {module.Description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* a second Save at the bottom of the long form */}
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  );
}

/* ========================================================================
   AUDIT LOGS
   ======================================================================== */
function AuditLogsPanel({ logs = [] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return logs;
    return logs.filter(
      (log) =>
        (log.logMsg || "").toLowerCase().includes(q) ||
        (log.reason || "").toLowerCase().includes(q) ||
        (log.url || "").toLowerCase().includes(q),
    );
  }, [logs, search]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Logs</CardTitle>
        <CardDescription>
          System activity and changes history.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search logs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputCls} pl-10`}
          />
        </div>

        {filtered.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">
            {logs.length === 0
              ? "No audit logs available."
              : "No logs match your search."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left py-3 px-4 font-medium">Date</th>
                  <th className="text-left py-3 px-4 font-medium">Message</th>
                  <th className="text-left py-3 px-4 font-medium">Reason</th>
                  <th className="text-left py-3 px-4 font-medium">URL</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log, i) => (
                  <tr
                    key={i}
                    className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">
                      {log.date
                        ? moment(log.date).format("DD MMM YYYY, hh:mm A")
                        : "—"}
                    </td>
                    <td className="py-3 px-4 font-medium max-w-[280px]">
                      {log.logMsg || "—"}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground max-w-[200px]">
                      {log.reason || "—"}
                    </td>
                    <td className="py-3 px-4">
                      {log.url ? (
                        <a
                          href={safeUrl(log.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                        >
                          {log.url}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ========================================================================
   USERS & PERMISSIONS
   ======================================================================== */
function UsersPermissionsPage({ users }) {
  const usersList = users;
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const Path = useParams();
  const currentUser = useUser();
  const pageSize = 10;
  // useUser() is { user: <the session: { user, business }> }
  const me = currentUser?.user?.user || {};
  const [existingOpen, setExistingOpen] = useState(false);
  const [existingEmail, setExistingEmail] = useState("");

  const [newUser, setNewUser] = useState({
    firstName: "",
    lastName: "",
    Email: "",
    telephone: "",
    DOB: "",
  });

  const filteredUsers = useMemo(() => {
    return [...usersList]
      .sort((a, b) => {
        const nameA = (a.firstName || "").toLowerCase();
        const nameB = (b.firstName || "").toLowerCase();
        return nameA.localeCompare(nameB);
      })
      .filter((user) => {
        const search = searchTerm.toLowerCase().trim();
        const matchesSearch =
          !search ||
          (user.firstName || "").toLowerCase().includes(search) ||
          (user.lastName || "").toLowerCase().includes(search) ||
          (user.Email || "").toLowerCase().includes(search);
        const matchesStatus =
          selectedStatus === "All" ||
          (user.status || "").toLowerCase() === selectedStatus.toLowerCase();
        return matchesSearch && matchesStatus;
      });
  }, [usersList, searchTerm, selectedStatus]);

  const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStatus]);

  const resetForm = () => {
    setNewUser({
      firstName: "",
      lastName: "",
      Email: "",
      telephone: "",
      DOB: "",
    });
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.firstName.trim() || !newUser.Email.trim() || !newUser.telephone.trim() || !newUser.DOB) return;

    setIsSubmitting(true);
    try {
      const payload = {
        firstName: newUser.firstName.trim(),
        lastName: newUser.lastName.trim(),
        Email: newUser.Email.trim(),
        telephone: newUser.telephone.trim(),
        DOB: newUser.DOB,
      };

      const req = await api.post(
        `/api/createUser/${currentUser.user.user._id}`,
        payload,
      );

      const res = req.data;
      if (!req.ok) {
        // the email already belongs to a BADE user: offer to add them as a member (lib/memberships.js)
        if (res?.code === "ACCOUNT_EXISTS") {
          setIsModalOpen(false);
          setExistingEmail(payload.Email);
          setExistingOpen(true);
          return;
        }
        throw new Error(res?.error || res?.message || (req.status === 0 ? req.error : "Failed to create user"));
      }

      resetForm();
      SuccessToast("User created successfully");
      setIsModalOpen(false);
      router.refresh();
    } catch (error) {
      ErrorMessage(
        error.message || "Something went wrong while creating the user",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getUserId = (user) => user._id || user.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">User Management</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage user accounts, roles, and access permissions
          </p>
        </div>
        {(me.isAdmin === true || me.isHRM === true) && (
          <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { setExistingEmail(""); setExistingOpen(true); }}>
            Add an existing BADE user
          </Button>
          <AddExistingUser key={existingEmail || "new"} open={existingOpen} onOpenChange={setExistingOpen} initialEmail={existingEmail} isAdmin={me.isAdmin === true} onAdded={() => router.refresh()} />
          <Button onClick={() => setIsModalOpen(true)} data-tour="users-add">
            <UserPlus className="w-4 h-4 mr-2" />
            Add New User
          </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            placeholder="Search users by name or email..."
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${inputCls} pl-10`}
          />
        </div>
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className={`${selectCls} w-full sm:w-48`}
        >
          <option value="All">All Status</option>
          <option value="Active">Active</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            All Users • {filteredUsers.length} result
            {filteredUsers.length !== 1 ? "s" : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]" data-tour="users-list">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-4 px-4 sm:px-6 font-medium">
                    User
                  </th>
                  <th className="text-left py-4 px-4 sm:px-6 font-medium">
                    Status
                  </th>
                  <th className="text-right py-4 px-4 sm:px-6 font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.length > 0 ? (
                  paginatedUsers.map((user) => (
                    <tr
                      key={getUserId(user)}
                      className="border-b hover:bg-muted/50 transition-colors"
                    >
                      <td className="py-4 px-4 sm:px-6">
                        <div className="font-medium">
                          {user.firstName} {user.lastName}
                        </div>
                        <a
                          href={`mailto:${user.Email}`}
                          className="text-sm text-blue-600 dark:text-blue-400 hover:underline break-all"
                        >
                          {user.Email}
                        </a>
                      </td>
                      <td className="py-4 px-4 sm:px-6">
                        <span
                          className={`${badgeCls} ${
                            user.status?.toLowerCase() === "active"
                              ? "border-transparent bg-primary text-primary-foreground"
                              : "border-transparent bg-secondary text-secondary-foreground"
                          }`}
                        >
                          {user.status || "—"}
                        </span>
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="cursor-pointer"
                          onClick={() =>
                            router.push(
                              `/${Path.auth}/V4/users/users/${getUserId(user)}`,
                            )
                          }
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="text-center py-12 text-muted-foreground"
                    >
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
              <div className="text-sm text-muted-foreground">
                Showing {(currentPage - 1) * pageSize + 1} to{" "}
                {Math.min(currentPage * pageSize, filteredUsers.length)} of{" "}
                {filteredUsers.length} users
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(prev - 1, 1))
                  }
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <div className="flex gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((page) => {
                      if (totalPages <= 5) return true;
                      return (
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - currentPage) <= 1
                      );
                    })
                    .map((page, index, arr) => (
                      <div key={page} className="flex items-center">
                        {index > 0 && arr[index - 1] !== page - 1 && (
                          <span className="px-1 text-muted-foreground">…</span>
                        )}
                        <Button
                          variant={
                            currentPage === page ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </Button>
                      </div>
                    ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-background text-foreground rounded-2xl w-full max-w-lg max-h-[90dvh] overflow-hidden border shadow-xl flex flex-col">
            <div className="flex items-center justify-between p-4 sm:p-6 border-b shrink-0">
              <div className="flex items-center gap-3">
                <UserPlus className="h-6 w-6 text-primary" />
                <h2 className="text-xl font-semibold">Add New User</h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <form
              onSubmit={handleAddUser}
              className="p-4 sm:p-6 space-y-5 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="firstName" className={labelCls}>
                    First Name <span className="text-destructive" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="firstName"
                    required
                    value={newUser.firstName}
                    onChange={(e) =>
                      setNewUser({ ...newUser, firstName: e.target.value })
                    }
                    placeholder="John"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="lastName" className={labelCls}>
                    Last Name <span className="text-destructive" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="lastName"
                    required
                    value={newUser.lastName}
                    onChange={(e) =>
                      setNewUser({ ...newUser, lastName: e.target.value })
                    }
                    placeholder="Doe"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="email" className={labelCls}>
                  Email Address <span className="text-destructive" aria-hidden="true">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={newUser.Email}
                  onChange={(e) =>
                    setNewUser({ ...newUser, Email: e.target.value })
                  }
                  placeholder={
                    currentUser?.user?.business?.email || "user@example.com"
                  }
                  className={inputCls}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="telephone" className={labelCls}>
                  Telephone <span className="text-destructive" aria-hidden="true">*</span>
                </label>
                <input
                  id="telephone"
                  type="tel"
                  required
                  value={newUser.telephone}
                  onChange={(e) =>
                    setNewUser({ ...newUser, telephone: e.target.value })
                  }
                  placeholder="+234 901 234 5678"
                  className={inputCls}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="dob" className={labelCls}>
                  Date of Birth <span className="text-destructive" aria-hidden="true">*</span>
                </label>
                <input
                  id="dob"
                  type="date"
                  required
                  value={newUser.DOB}
                  onChange={(e) =>
                    setNewUser({ ...newUser, DOB: e.target.value })
                  }
                  className={inputCls}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetForm();
                  }}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create User"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================
   NOTIFICATION SETTINGS
   ======================================================================== */
function NotificationSettings({ data, userData, onSubmit }) {
  const router = useRouter();
  const [settings, setSettings] = useState({
    dailyReport: data?.dailyReport || false,
    monthlyCutStatement: data?.monthlyCutStatement || false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleToggle = (key) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!data?._id) {
      ErrorMessage("Business ID missing");
      return;
    }

    setIsSubmitting(true);
    plsWait("Saving notification settings...");

    try {
      const payload = {
        dailyReport: settings.dailyReport,
        monthlyCutStatement: settings.monthlyCutStatement,
      };

      const res = await api.patch(`/api/account/${data._id}`, payload);

      const result = res.data;

      if (!res.ok) {
        throw new Error(result?.error || result?.message || (res.status === 0 ? res.error : "Update failed"));
      }

      SuccessToast(result?.message || "Notification settings saved");
      if (onSubmit) onSubmit(settings);
      router.refresh();
    } catch (err) {
      ErrorMessage(err.message || "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Notification Settings</CardTitle>
          <CardDescription>
            Enable services below.{" "}
            <span className="text-amber-600 font-medium">
              Each activated service incurs additional cost.
            </span>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4 py-1">
            <div className="space-y-1 min-w-0">
              <label
                htmlFor="dailyReport"
                className="text-base cursor-pointer font-medium"
              >
                Daily Business Report
              </label>
              <p className="text-sm text-muted-foreground">
                An in-app notification will be sent to admin users
              </p>
            </div>
            <Switch
              id="dailyReport"
              checked={settings.dailyReport}
              onCheckedChange={() => handleToggle("dailyReport")}
            />
          </div>

          <hr className="border-border" />

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="space-y-1 min-w-0">
              <label
                htmlFor="monthlyCutStatement"
                className="text-base cursor-pointer font-medium"
              >
                Monthly Customer Statements
              </label>
              <p className="text-sm text-muted-foreground">
                Generate and send statements automatically
              </p>
            </div>
            <Switch
              id="monthlyCutStatement"
              checked={settings.monthlyCutStatement}
              onCheckedChange={() => handleToggle("monthlyCutStatement")}
            />
          </div>

          <div className="mt-6 pt-4 border-t border-border bg-amber-50 dark:bg-amber-950/30 rounded-lg p-4">
            <div className="flex gap-3">
              <div className="text-amber-600 mt-0.5 text-lg">⚠️</div>
              <div className="text-sm">
                <p className="font-medium text-amber-700 dark:text-amber-400">
                  Additional Cost Notice
                </p>
                <p className="text-amber-600/80 dark:text-amber-500">
                  Each service you turn on may attract extra charges depending
                  on your current subscription plan. You will be notified before
                  any billing occurs.
                </p>
              </div>
            </div>
          </div>
        </CardContent>

        <CardContent className="pt-0 pb-6">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Settings"
            )}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}