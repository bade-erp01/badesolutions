"use client";

// "Send payment link" on an invoice (backend: controllers/billPayLinks.js). The customer pays the
// full balance due into the business's own Paystack account; the payment arrives as a pending
// customer payment for the accountant to confirm and post.

import Swal from "sweetalert2";
import { LinkIcon } from "@heroicons/react/24/solid";
import api from "@/lib/api";
import { ErrorMessage, SuccessToast, plsWait } from "../../../Functions/Mics";
import { escapeHtml } from "@/lib/security/escapeHtml";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SendPayLink({ bill }) {
  const cust = bill?.customer && typeof bill.customer === "object" ? bill.customer : {};
  const due = Number(bill?.grandTotal || 0) - Number(bill?.paymentMethod || 0);

  const open = async () => {
    const options = {
      ...(cust.Email ? { email: `Email (${cust.Email})` } : {}),
      ...(cust.phone ? { sms: `SMS (${cust.phone})`, whatsapp: `WhatsApp (${cust.phone})` } : {}),
      link: "Copy the link",
    };
    const { value: channel } = await Swal.fire({
      title: "Send payment link",
      html: `<p style="font-size:14px">${escapeHtml(cust.Username || bill?.customerName || "The customer")} pays the balance due (up to ${escapeHtml(naira(due))}) online with Paystack.<br>The payment then waits for an accountant to confirm and post it.</p>`,
      input: "radio",
      inputOptions: options,
      inputValue: cust.Email ? "email" : cust.phone ? "sms" : "link",
      showCancelButton: true,
      confirmButtonText: "Send",
      inputValidator: (v) => (!v ? "Choose how to send it" : undefined),
    });
    if (!channel) return;
    plsWait(channel === "link" ? "Preparing the link…" : "Sending…");
    const r = await api.post(`/api/Bill/${bill._id}/payLink`, { channel });
    Swal.close();
    if (!r.ok) {
      const url = r.data?.url;
      if (url) {
        await Swal.fire({ icon: "warning", title: "Not sent", html: `<p style="font-size:14px">${escapeHtml(r.data?.error || "The link could not be sent.")}</p><p style="font-size:12px;word-break:break-all;margin-top:8px">${escapeHtml(url)}</p>`, confirmButtonText: "Copy link" });
        await navigator.clipboard?.writeText(url).catch(() => {});
        return;
      }
      return ErrorMessage(r.data?.error || r.error || "The link could not be sent.");
    }
    if (channel === "link") {
      await navigator.clipboard?.writeText(r.data.url).catch(() => {});
      await Swal.fire({ icon: "success", title: "Link copied", html: `<p style="font-size:12px;word-break:break-all">${escapeHtml(r.data.url)}</p>` });
      return;
    }
    SuccessToast(r.data.message || "Payment link sent");
  };

  return (
    <button
      title="Send the customer a link to pay this invoice online"
      onClick={open}
      className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm transition"
    >
      <LinkIcon className="w-4 h-4 sm:w-5 sm:h-5" />
      <span>Send payment link</span>
    </button>
  );
}
