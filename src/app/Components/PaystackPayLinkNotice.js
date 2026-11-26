"use client";

// On an invoice, while the business hasn't connected Paystack: tells staff they can now collect
// invoice payments on BADE with a payment link (components/SendPayLink.js) once Paystack is set
// up (Settings → Online payments). Administrators get the button to set it up; others are told
// to ask one. Can be hidden; it stays hidden on this device.

import { useEffect, useState } from "react";
import Link from "next/link";
import { CreditCardIcon, XMarkIcon } from "@heroicons/react/24/outline";

const HIDDEN_KEY = "bade.payLinkNotice.hidden";

export default function PaystackPayLinkNotice({ business, user, auth, bill }) {
  const [hidden, setHidden] = useState(true); // decided after reading this device's choice
  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(HIDDEN_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);

  const status = String(bill?.billStatus || "").toUpperCase();
  const canUse = user?.isAdmin || user?.postPayment || user?.isAccountant;
  const connected = Boolean(business?.paystackCollection?.enabled);
  if (hidden || connected || !canUse || !["INVOICE", "ORDER"].includes(status) || bill?.means === "Subscription") return null;

  const hide = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      /* private mode: hidden until the page reloads */
    }
  };

  return (
    <div className="mb-4 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
      <CreditCardIcon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1 text-sm">
        <p className="font-semibold">New: collect invoice payments on BADE</p>
        <p className="mt-0.5">
          Connect your Paystack account and send customers a payment link from any invoice, by email (with the invoice
          attached as a PDF), SMS or WhatsApp. The money goes straight to your Paystack account, and each payment waits
          for your accountant to confirm it before it is posted.
        </p>
        {user?.isAdmin ? (
          <Link
            href={`/${auth}/V4/Settings?tab=payments`}
            className="mt-2 inline-flex items-center rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Set up Paystack
          </Link>
        ) : (
          <p className="mt-1 text-xs opacity-80">Ask an administrator to connect Paystack in Settings → Online payments.</p>
        )}
      </div>
      <button onClick={hide} title="Hide" aria-label="Hide this notice" className="rounded p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/40">
        <XMarkIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
