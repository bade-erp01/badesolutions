import React, { Suspense } from "react";
import SingleInvoice from "./page";
import { fetchUser } from "../../../../../../../Functions/useerDataRefresh";
import { serverApi } from "@/lib/serverApi";
import { notFound } from "next/navigation";
import SuspenenseFallBack from "@/app/Components/SuspenenseFallBack";
import BackButton from "@/app/Components/BackBotton";
import MailAndWhatsapp from "@/app/Components/MailAndWhatsapp";
import ShareInvToStore from "@/app/Components/ShareInvToStore";
import PartialInvoiceDisplay from "@/app/Components/PartialInvoiceDisplay";
import Notch from "@/app/Components/Notch";
import Link from "next/link";
import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { businessCurrency } from "@/lib/currency";

export const metadata = {
  title: "B.A.D.E ERP Platform",
  description:
    "Configure and manage your stores with B.A.D.E — Nigeria’s leading AI-powered ERP solution for businesses of all sizes. Built for scalability, automation, and real-time insights.",
  keywords: [
    "Store Management",
    "ERP Nigeria",
    "Business Automation",
    "B.A.D.E",
    "AI ERP",
    "Retail Optimization",
    "Inventory Control",
    "Bernard Fidels Ogoh",
    "ERP Abuja",
    "ERP Lagos",
    "ERP Port Harcourt",
    "Nigerian Business Software",
    "SME ERP",
    "Enterprise Resource Planning",
    "AI Business Tools",
    "Affordable ERP Nigeria",
    "Scalable ERP",
    "Digital Transformation",
    "Next-gen ERP",
    "Business Intelligence",
    "Workflow Automation",
    "Store Settings Dashboard",
    "Tenant Management",
    "Multi-store ERP",
  ],
  author: "Business Automated Dynamic Enterprise [B.A.D.E]",
  robots: "index, follow",
  viewport: "width=device-width, initial-scale=1, theme-color=#f4a8ff",
  ogTitle: " B.A.D.E ERP Platform",
  ogDescription:
    "Take control of your store operations with B.A.D.E — the smart ERP for Nigerian enterprises.",
  ogImage: "/assets/store-settings-og.png",
  ogUrl: "https://badesolutions.com.ng/storelayout",
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: " B.A.D.E ERP Platform",
  twitterDescription:
    "Manage your stores with ease using B.A.D.E — Nigeria’s AI-powered ERP solution.",
  twitterImage: "/assets/store-settings-og.png",
  themeColor: "#f4a8ff",
  applicationName: "B.A.D.E ERP",
  creator: "Bernard Fidels Ogoh",
  favicon: "favicon.ico",
};

// Async data fetching component
async function StoreLayoutContent({ params }) {
  const userInfo = await fetchUser();
  const Params = await params;
  let Inv = [],
    cust = [],
    Inventory = [];

  const crmApp = userInfo.user.Apps.find((app) => app.Name === "CRM");

  // Option 1: Strict check (only allow if they have CRM or are on Basic plan)
  if (userInfo.business?.subscriptionplan !== "Basic" && !crmApp) {
    return notFound(); // or redirect, or show upgrade message
  }

  try {
    const res = await serverApi(`/api/Invoice/${Params.id}`);
    if (!res.ok) throw new Error(res.error);

    const data = res.data;

    Inv = data.Inv || [];
    cust = data.cust || [];
    Inventory = data.products || []
  } catch (err) {
    return (
      <div className="">
        Failed to load. Please try again later.
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Aside (Left Sidebar) */}
      <Notch>
        <BackButton />
        {/* always a way to the sales list: "back" goes nowhere when the order was opened from a notification or a link */}
        <Link
          href={`/${Params.auth}/V4/Sales/Sales`}
          className="flex items-center gap-3 p-3 rounded-md hover:transition"
        >
          <ClipboardDocumentListIcon className="h-6 w-6 text-gray-100" />
          <span className="text-xs">Sales Management</span>
        </Link>
        <hr className="my-4 border-gray-700" />
        <div
          className="rounded-lg shadow-md overflow-y-scroll max-h-[30vh]"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#4B5563 transparent",
          }}
        >
          <ul className="divide-y divide-gray-700">
            {Inv.ActivityLog?.map((log, index) => {
              return (
                <li key={index} className="py-3 px-4 text-xs text-italic">
                  <div className="flex justify-between items-center">
                    <span className="text-italic">{log.logMsg}</span>
                  </div>
                  <hr className="border-gray-500" />
                </li>
              );
            }) || <li className="py-3 px-4 text-sm">No activity logs.</li>}
          </ul>
        </div>
        <br />
        <hr />
        {/* <span className="text-xs mt-2">Share via</span> */}
        <MailAndWhatsapp
          baseUrl={process.env.EXPRESS_PRIVATE_URL}
          billId={Inv._id}
          firstName={userInfo.user.firstName}
          userId={userInfo.user._id}
          businessToken={userInfo.business.tenantId}
        />
        <ShareInvToStore
          baseUrl={process.env.EXPRESS_PRIVATE_URL}
          billId={Inv._id}
          firstName={userInfo.user.firstName}
          userId={userInfo.user._id}
          businessToken={userInfo.business.tenantId}
        />
        <br />
        {/* the bill before its first return, then each partial return (R1, R2, …) */}
        {Inv.memoId && (
          <PartialInvoiceDisplay data={Inv.memoId} business={userInfo.business} original />
        )}
        {(() => {
          const history = (Inv.returnHistory || []).filter((h) => h.memoId && typeof h.memoId === "object");
          const memoKey = (m) => String(m?._id || m || "");
          // returned once before return history existed: that memo was R1
          const legacy = Inv.memoId && !history.some((h) => memoKey(h.memoId) === memoKey(Inv.memoId))
            ? [{ no: 1, memoId: Inv.memoId }]
            : [];
          return [...legacy, ...history].map((h) => (
            <PartialInvoiceDisplay
              key={`${h.no}-${memoKey(h.memoId)}`}
              data={h.memoId}
              entry={h}
              business={userInfo.business}
            />
          ));
        })()}
        <hr />
        <div className="mt-4 p-4 rounded-lg bg-gray-200 shadow-md">
          <span className="block text-xs text-black/80 tracking-wide uppercase">
            Total Payment Recorded
          </span>
          <h5 className="mt-1 text-2xl font-semibold text-black">
            {businessCurrency(userInfo.business).Symbol}
            {Number(Inv?.paymentMethod)?.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }) || 0}
          </h5>
        </div>
      </Notch>

      {/* Main Content (Right Side) */}
      <main className="flex-1 min-w-0">
        <SingleInvoice
          userInfo={userInfo}
          SinglebillItem={Inv}
          customerList={cust}
          Inventory={Inventory}
        />
      </main>
    </div>
  );
}

// Main component with Suspense
export default function StoreLayout({ params }) {
  return (
    <Suspense fallback={<SuspenenseFallBack pagedata="invoice" />}>
      <StoreLayoutContent params={params} />
    </Suspense>
  );
}
