"use client";
import React, { useEffect, useRef } from "react";
import { toastInfo } from "@/lib/feedback";
import { safeUrl } from "@/lib/security/safeUrl";
// Ensure Animate.css is imported globally: import 'animate.css';

const PendingPaymentReminder = ({ data, business }) => {
  const pendingPayments = Array.isArray(data) ? data : [];
  const shownPaymentSignature = useRef("");
  const paymentSignature = JSON.stringify(
    pendingPayments
      .map((payment) => String(
        payment?._id ||
        payment?.paymentReferenceNo ||
        `${payment?.PaymentDate || ""}:${payment?.Amount ?? payment?.crAmount ?? ""}`,
      ))
      .sort(),
  );

  useEffect(() => {
    if (!pendingPayments.length || shownPaymentSignature.current === paymentSignature) return;
    shownPaymentSignature.current = paymentSignature;

    const logo = safeUrl(business?.companyLogo || "", "");
    toastInfo("⚠️ Payment Alert", {
      id: "pending-payments", // one on screen, however often this mounts
      duration: 10000,
      position: "top-right",
      // the logo sits beside the text: Sonner's own icon slot is 16px wide, so a 50px logo there
      // lay on top of the words
      description: (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, textAlign: "left", lineHeight: 1.5 }}>
          {logo ? (
            <img
              src={logo}
              alt="Company Logo"
              style={{ width: 50, height: 50, maxWidth: "none", borderRadius: "50%", border: "2px solid #b22222", flexShrink: 0 }}
            />
          ) : null}
          <div>
            <span style={{ fontSize: 15, fontWeight: 600 }}>
              You have <strong style={{ color: "#d32f2f" }}>{pendingPayments.length}</strong> payment(s) awaiting approval.
            </span>
            <br />
            <span style={{ fontSize: 14 }}>
              👉 Kindly visit your <strong style={{ color: "#b22222" }}>Cash Register</strong> to update payment status
              and customer ledger <strong style={{ color: "#b22222" }}>immediately</strong>.
            </span>
          </div>
        </div>
      ),
    });
  }, [paymentSignature, pendingPayments.length, business?.companyLogo]);

  return null; // Component only triggers the toast
};

export default PendingPaymentReminder;
