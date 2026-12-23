// Small building blocks shared by the pages.

export function Button({ variant = "primary", size = "md", className = "", ...props }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-ink";
  const sizes = { md: "h-12 px-5 text-[15px]", sm: "h-9 px-3 text-sm" };
  const variants = {
    primary: "bg-p-ink text-white hover:bg-black",
    success: "bg-p-accent text-white hover:brightness-95",
    outline: "border border-p-line bg-p-surface text-p-ink hover:bg-p-bg",
    danger: "border border-p-bad/30 bg-p-bad-soft text-p-bad hover:brightness-95",
    ghost: "text-p-ink hover:bg-p-bg",
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />;
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-p-ink">{label}</span>
      {children}
      {error ? <span className="block text-sm text-p-bad">{error}</span> : hint ? <span className="block text-xs text-p-muted">{hint}</span> : null}
    </label>
  );
}

export function Input(props) {
  return (
    <input
      className="h-12 w-full rounded-xl border border-p-line bg-p-surface px-4 text-[15px] text-p-ink outline-none placeholder:text-p-muted focus:border-p-ink focus:ring-2 focus:ring-p-ink/10"
      {...props}
    />
  );
}

export function Card({ className = "", ...props }) {
  return <div className={`rounded-2xl border border-p-line bg-p-surface ${className}`} {...props} />;
}

export function Alert({ kind = "bad", children }) {
  const styles = { bad: "bg-p-bad-soft text-p-bad", ok: "bg-p-accent-soft text-p-accent", warn: "bg-p-warn-soft text-p-warn", info: "bg-p-info-soft text-p-info" };
  return <div role={kind === "bad" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${styles[kind]}`}>{children}</div>;
}

const STATUS = {
  not_assigned: ["Awaiting delivery", "bg-p-bg text-p-muted ring-1 ring-p-line"],
  assigned: ["Assigned", "bg-p-info-soft text-p-info"],
  out: ["Out for delivery", "bg-p-warn-soft text-p-warn"],
  delivered: ["Delivered", "bg-p-accent-soft text-p-accent"],
  failed: ["Not delivered", "bg-p-bad-soft text-p-bad"],
};

const LEVEL = {
  ok: ["In stock", "bg-p-accent-soft text-p-accent"],
  low: ["Running low", "bg-p-warn-soft text-p-warn"],
  critical: ["Very low", "bg-p-bad-soft text-p-bad"],
  out: ["Out of stock", "bg-p-bad text-white"],
};

export function LevelBadge({ level }) {
  const [label, cls] = LEVEL[level] || LEVEL.ok;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

export function day(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

export function StatusBadge({ status }) {
  const [label, cls] = STATUS[status] || [status, "bg-p-bg text-p-muted"];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

export function qtyText({ cartons = 0, pieces = 0 }) {
  const parts = [];
  if (cartons) parts.push(`${cartons} ctn`);
  if (pieces) parts.push(`${pieces} pcs`);
  return parts.join(" + ") || "0";
}

export function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

const ORDER_STATE = {
  awaiting_merchant: ["Waiting for you", "bg-p-warn-soft text-p-warn"],
  awaiting_business: ["Waiting for the business", "bg-p-info-soft text-p-info"],
  accepted: ["Accepted", "bg-p-accent-soft text-p-accent"],
  declined: ["Declined", "bg-p-bad-soft text-p-bad"],
  withdrawn: ["Withdrawn", "bg-p-bg text-p-muted ring-1 ring-p-line"],
};

export function OrderStateBadge({ state }) {
  const [label, cls] = ORDER_STATE[state] || [state, "bg-p-bg text-p-muted"];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

// orders to send (products supplied to order): new → accepted → sent → delivered; declined / cancelled
const SUPPLY_STATE = {
  new: ["New", "bg-p-warn-soft text-p-warn"],
  accepted: ["Accepted", "bg-p-info-soft text-p-info"],
  sent: ["Sent", "bg-p-info-soft text-p-info"],
  delivered: ["Delivered", "bg-p-accent-soft text-p-accent"],
  declined: ["Declined", "bg-p-bad-soft text-p-bad"],
  cancelled: ["Cancelled", "bg-p-bg text-p-muted ring-1 ring-p-line"],
};

export function SupplyStateBadge({ state }) {
  const [label, cls] = SUPPLY_STATE[state] || [state, "bg-p-bg text-p-muted"];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

export function naira(n) {
  return `₦${(Number(n) || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}
