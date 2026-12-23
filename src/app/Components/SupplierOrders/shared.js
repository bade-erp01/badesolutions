"use client";

// Supplier orders: products supplied to order, which the vendor sends straight to the customer
// (backend lib/dropship/supplierOrders.js, controllers/supplierOrders.js). Shared by the
// Supplier orders page and the invoice page's "Supplied to order" panel.
//   states: new → accepted → sent → delivered; or declined / cancelled
//   see: admins, staff who raise purchase orders or invoices, accountants, the CFO
//   act: admins and staff who raise purchase orders

import { useState } from "react";
import { Check, Truck, PackageCheck, XCircle, Ban, ArrowRightLeft } from "lucide-react";
import api from "@/lib/api";
import { askFor, confirm, toastError, toastSuccess, wait } from "@/lib/feedback";
import { Button } from "@/components/ui/button";

export { canSeeSupplierOrders, canActSupplierOrders } from "./permissions";

export const SUPPLY_STATES = {
  new: { label: "New", cls: "bg-amber-500 text-black hover:bg-amber-500" },
  accepted: { label: "Accepted", cls: "bg-sky-600 text-white hover:bg-sky-600" },
  sent: { label: "Sent", cls: "bg-indigo-600 text-white hover:bg-indigo-600" },
  delivered: { label: "Delivered", cls: "bg-green-600 text-white hover:bg-green-600" },
  declined: { label: "Declined", cls: "bg-red-600 text-white hover:bg-red-600" },
  cancelled: { label: "Cancelled", cls: "bg-gray-500 text-white hover:bg-gray-500" },
};

export const STATE_TABS = [
  ["new", "New"],
  ["accepted", "Accepted"],
  ["sent", "Sent"],
  ["delivered", "Delivered"],
  ["declined", "Declined"],
  ["cancelled", "Cancelled"],
  ["", "All"],
];

export const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
export const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
export const day = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

/** "2 ctn + 3 pcs" (or the pieces when there are no cartons) */
export function qtyOf(item) {
  const parts = [];
  if (item.cartons) parts.push(`${item.cartons} ctn`);
  if (item.loose) parts.push(`${item.loose} pcs`);
  return parts.join(" + ") || `${item.pieces || 0} pcs`;
}

export const OWED_FAILED = "What the supplier is owed wasn't recorded — contact BADE support.";

/** The actions open to an order in its state. */
export function actionsFor(order) {
  if (!order) return [];
  switch (order.state) {
    case "new":
      return ["accept", "sent", "decline", "cancel"];
    case "accepted":
      return ["sent", "decline", "cancel"];
    case "sent":
      return ["delivered"];
    case "declined":
    case "cancelled":
      return order.reassignedTo ? [] : ["reassign"];
    default:
      return [];
  }
}

const LABELS = {
  accept: ["Accept", Check],
  sent: ["Mark sent", Truck],
  delivered: ["Mark delivered", PackageCheck],
  decline: ["Decline", XCircle],
  cancel: ["Cancel", Ban],
  reassign: ["Give to another supplier", ArrowRightLeft],
};

async function vendors() {
  const r = await api.get("/api/Vendors");
  if (!r.ok || !Array.isArray(r.data)) throw new Error(r.data?.error || r.error || "Couldn't load the suppliers.");
  return r.data.filter((v) => v && v._id && !v.block_vendor).sort((a, b) => String(a.Name || "").localeCompare(String(b.Name || "")));
}

/**
 * Asks what is needed for the action (a reason, the carrier, a supplier), sends it, and says
 * how it went. Resolves true when the order changed.
 */
export async function runSupplierAction(order, action) {
  const ref = order.reference || "this supplier order";
  let body = {};
  if (action === "accept") {
    const ok = await confirm({ title: `Accept ${ref}?`, text: "The supplier will send these items to the customer.", confirmText: "Accept" });
    if (!ok) return false;
  } else if (action === "sent") {
    const v = await askFor({
      title: `Mark ${ref} sent`,
      text: "The supplier has sent it to the customer. From now on the supplier is owed its buying price.",
      confirmText: "Mark sent",
      fields: [
        { name: "carrier", label: "Carrier (optional)", maxLength: 80, placeholder: "For example: a courier company" },
        { name: "tracking", label: "Tracking number (optional)", maxLength: 120 },
      ],
    });
    if (!v) return false;
    body = { carrier: v.carrier || "", tracking: v.tracking || "" };
  } else if (action === "delivered") {
    const ok = await confirm({ title: `Mark ${ref} delivered?`, text: "The customer has received it.", confirmText: "Mark delivered" });
    if (!ok) return false;
  } else if (action === "decline") {
    const v = await askFor({
      title: `Decline ${ref}`,
      text: "Use this when the supplier can't send it. You can then give it to another supplier.",
      confirmText: "Decline",
      danger: true,
      fields: [{ name: "reason", label: "Why?", type: "textarea", maxLength: 300, required: true }],
      validate: (x) => (String(x.reason || "").trim().length < 3 ? "Say why (at least 3 letters)." : undefined),
    });
    if (!v) return false;
    body = { reason: v.reason };
  } else if (action === "cancel") {
    const v = await askFor({
      title: `Cancel ${ref}?`,
      text: "The supplier won't send it. You can then give it to another supplier.",
      confirmText: "Cancel order",
      cancelText: "Keep it",
      danger: true,
      fields: [{ name: "reason", label: "Reason (optional)", type: "textarea", maxLength: 300 }],
    });
    if (!v) return false;
    body = v.reason ? { reason: v.reason } : {};
  } else if (action === "reassign") {
    let list;
    try {
      wait("Loading suppliers…");
      list = (await vendors()).filter((x) => String(x._id) !== String(order.vendorId));
    } catch (err) {
      toastError(err);
      return false;
    }
    if (!list.length) {
      toastError("There is no other supplier. Add one under Vendors first.");
      return false;
    }
    const v = await askFor({
      title: "Give to another supplier",
      text: `A new supplier order is made for the items of ${ref}.`,
      confirmText: "Give to supplier",
      fields: [
        {
          name: "vendorId",
          label: "Supplier",
          type: "select",
          required: true,
          value: "",
          options: [{ value: "", label: "Choose a supplier" }, ...list.map((x) => ({ value: String(x._id), label: x.Name || "Unnamed supplier" }))],
        },
      ],
      validate: (x) => (!x.vendorId ? "Choose a supplier." : undefined),
    });
    if (!v) return false;
    body = { vendorId: v.vendorId };
  } else return false;

  wait("Saving…");
  const r = await api.post(`/api/supplier-orders/${encodeURIComponent(order.id)}/${action}`, body);
  if (!r.ok) {
    toastError(r.data?.error || r.error || "That didn't work. Try again.");
    return false;
  }
  toastSuccess(
    {
      accept: "Accepted.",
      sent: "Marked sent.",
      delivered: "Marked delivered.",
      decline: "Declined.",
      cancel: "Cancelled.",
      reassign: `Given to another supplier${r.data?.ref ? ` as ${r.data.ref}` : ""}.`,
    }[action],
  );
  return true;
}

/** The buttons for an order's state. `onChanged` runs after a change. */
export function SupplierOrderActions({ order, onChanged, size = "sm", className = "" }) {
  const [busy, setBusy] = useState(false);
  const actions = actionsFor(order);
  if (!actions.length) return null;
  const run = async (action) => {
    setBusy(true);
    try {
      if (await runSupplierAction(order, action)) await onChanged?.();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {actions.map((a) => {
        const [label, Icon] = LABELS[a];
        const danger = a === "decline" || a === "cancel";
        return (
          <Button
            key={a}
            type="button"
            size={size}
            variant={a === "accept" || a === "sent" || a === "delivered" ? "default" : "outline"}
            disabled={busy}
            onClick={() => run(a)}
            className={`gap-1 ${danger ? "text-destructive" : ""}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </Button>
        );
      })}
    </div>
  );
}
