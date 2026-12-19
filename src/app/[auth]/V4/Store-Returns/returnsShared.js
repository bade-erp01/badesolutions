// Shared by the return request pages (list and one request).

export const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "");

export const STATUS = {
  requested: { label: "New", variant: "destructive" },
  approved: { label: "Approved: waiting for the items", variant: "default" },
  collecting: { label: "Being collected", variant: "default" },
  collected: { label: "Collected: to check", variant: "default" },
  received: { label: "Received", variant: "secondary" },
  declined: { label: "Declined", variant: "outline" },
  rejected: { label: "Not accepted", variant: "outline" },
  cancelled: { label: "Withdrawn", variant: "outline" },
};
export const REFUND = {
  due: "Refund due",
  requesting: "Refund being sent",
  sent: "Refund sent: books pending",
  refunded: "Refunded",
  "due-by-hand": "Refund due by hand",
  failed: "Refund failed",
  unknown: "Refund not confirmed",
  none: "No refund (credited)",
};

