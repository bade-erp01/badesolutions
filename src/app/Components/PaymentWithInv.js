"use client"; // if using Next.js App Router

import React from "react";
import { askFor, notice, wait } from "@/lib/feedback";
import {useRouter} from "next/navigation";
import {BanknotesIcon} from "@heroicons/react/24/outline";
import moment from "moment";
import api from "@/lib/api";

const InvoicePaymentForm = ({ customerId, user, config, invoices,baseUrl }) => {
  const Router = useRouter()
  const handlePayment = async () => {
    // Build invoice options dynamically
    const InvOptions = invoices.sort((a, b) => moment(b.startDate).diff(moment(a.startDate)))
      .map((c) => ({
        value: c._id,
        label: `${c.billStatus.toUpperCase().slice(0,3)}/${c.billReferenceNo}`,
      }));

    const formValues = await askFor({
      title: "Register Payment on Invoice",
      fields: [
        { name: "amount", label: "Amount (₦)", type: "number", min: 1, placeholder: "Amount (₦)" },
        { name: "date", label: "Payment Date", type: "date" },
        { name: "reference", label: "Reference", type: "text", placeholder: "Reference" },
        {
          name: "type",
          label: "Payment Method",
          type: "select",
          placeholder: "Select Payment Method",
          options: [
            { value: "Cash", label: "Cash" },
            { value: "Transfer", label: "Transfer" },
          ],
        },
        { name: "Invoice", label: "Invoice Ref", type: "select", placeholder: "Select an Invoice Ref", options: InvOptions },
      ],
      confirmText: "Submit",
      validate: ({ amount, date, reference, type, Invoice }) => {
        if (!amount || !date || !type || !Invoice) return "All fields are required";
        // a Cash payment without a reference gets one below
        if (type !== "Cash" && !reference) return "Reference is required";
        return undefined;
      },
    });

    if (!formValues) return; // User cancelled

    // Auto-generate reference if type is Cash and reference is empty
    if (formValues.type === "Cash" && !formValues.reference) {
      formValues.reference = `Cash-${Date.now()}`;
    }

    wait("Registering payment …");

    try {
      // session cookie + CSRF (src/lib/api.js); idempotency etc. from config are kept
      const { Authorization, authorization, access, sessionKey, sessionkey, ...extraHeaders } = config?.headers || {};
      const r = await api.post(
        `/api/Payment/${customerId}`,
        {
            customer: customerId,
            Amount: formValues.amount,
            Date: formValues.date,
            paymentReferenceNo: formValues.reference,
            type: formValues.type,
            Accountant: user,
            BillNo: formValues.Invoice,
          },
        { headers: extraHeaders },
      );



      const data = r.data || {};
      if (!r.ok) {
        throw new Error(data.error || r.error || "Payment failed");
      }

      notice({
        icon: "success",
        title: "Payment Registered and pending approval",
        content: (
          <>
            <p><strong>Invoice:</strong> {formValues.Invoice}</p>
            <p><strong>Amount:</strong> ₦{formValues.amount}</p>
            <p><strong>Date:</strong> {formValues.date}</p>
            <p><strong>Reference:</strong> {formValues.reference}</p>
            <p><strong>Method:</strong> {formValues.type}</p>
          </>
        ),
        closeText: "OK",
      });

      // Redirect after success
      Router.push(`/auth/${user._id}/payment/payment/${data.data}?Module=payment`);

    } catch (err) {
      notice({
        icon: "error",
        title: "Error",
        text: err.message || "Something went wrong. Please try again.",
        closeText: "Close",
      });
    }
  };

  return (
    <span
      onClick={handlePayment}
      className="flex items-center gap-2 bg-gray-600 text-white px-5 py-2.5 rounded-lg shadow hover:bg-gray-800 transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
    >
      <BanknotesIcon className="h-5 w-5 text-white" />
      Register Payment on Invoice
    </span>
  );
};

export default InvoicePaymentForm;
