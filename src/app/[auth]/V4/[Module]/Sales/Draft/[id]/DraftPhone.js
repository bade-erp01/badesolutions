"use client";

// The draft (requisition) page on phones: the Sales Portal's phone design (cards, quantity
// steppers, a product sheet, a fixed bottom bar and a "More" sheet). Larger screens keep the
// page's own layout. Every action calls the page's own handlers, so the checks, API calls and
// permissions are the same as on a computer. Changes save in the background (a spinner on the line);
// while anything is saving, checkout, print, duplicate, delete, remove and discount are off.

import BillComments from "@/app/Components/BillComments";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import moment from "moment";
import {
  ArrowLeft,
  Clock,
  Copy,
  Loader2,
  History,
  ListChecks,
  Mail,
  Minus,
  MoreHorizontal,
  Phone,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import {
  Alert,
  Badge,
  BottomBar,
  Button,
  Card,
  CardTitle,
  Empty,
  Input,
  Row,
  Sheet,
  StatusBadge,
  When,
} from "@/app/SalesPortal/_ui/ui";
import { currencyOf, money2 } from "@/app/SalesPortal/_ui/format";

export default function DraftPhone({
  auth,
  Business,
  user,
  Singlebill,
  products,
  isDraft,
  isCancelled,
  isOlderThan24Hours,
  priceListName,
  totalWords,
  kindLabel,
  getInventoryValue,
  onAddProduct,
  savingLines = new Set(),
  adding = [],
  busy = false,
  onQtyChange,
  onRemoveLine,
  onDiscount,
  onCheckout,
  onDelete,
  onDuplicate,
  onPrint,
  onBack,
}) {
  const currency = currencyOf(Business);
  const status = String(Singlebill?.billStatus || "");
  const orders = Singlebill?.orders || [];
  const isInvoicer = user._id === Singlebill.invoicerId;
  const restricted = Boolean(Business.InvoiceRestriction);

  // the same rules as the buttons on the computer layout
  const canAdd = isInvoicer && isDraft;
  const canRemove = isInvoicer && user.raiseInvoice && isDraft;
  const canCheckout =
    isInvoicer && user.raiseInvoice && isDraft && (!restricted || isOlderThan24Hours) && orders.length > 0;
  const canDelete = isInvoicer && user.raiseInvoice && isDraft;
  const canDuplicate =
    user.raiseInvoice &&
    isDraft &&
    (!restricted || isOlderThan24Hours) &&
    ["Erp", "Sales-app"].includes(Singlebill.means || "Erp");
  const canCases = (Singlebill.means ?? "") !== "Ecomm" && isInvoicer && isDraft;
  const canPcs = Boolean(Business.allowSkuSplitting) && isInvoicer && isDraft;
  const canPrice = isInvoicer && Boolean(Business.allowPriceChangeOnInvoice) && isDraft;
  const canDiscount = isInvoicer && isDraft;

  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const [activity, setActivity] = useState(false);

  const subTotal = (Number(Singlebill?.subTotal) || 0) - (Number(Singlebill?.taxRate) || 0);
  const refLine = `${status.toUpperCase()} / ${Singlebill.billReferenceNo ?? ""} / ${Singlebill.invoicelocation ?? ""}`;

  // closes the sheet first, so the page's "please wait" box is not hidden behind it
  const fromMore = (fn) => () => {
    setMore(false);
    fn();
  };

  return (
    <div className="erp-sp sales-app -mx-3 -mt-3 space-y-4 bg-sp-bg px-3 pb-28 pt-3 sm:-mx-4 sm:-mt-4 sm:px-4 sm:pt-4 text-sp-ink">
      {/* Header */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={status} />
          <span className="text-xs text-sp-muted">
            Created <When iso={Singlebill.createdAt} />
          </span>
        </div>
        {restricted && isDraft && <Countdown createdAt={Singlebill.createdAt} />}
        <div className="space-y-1.5 text-sm">
          <p className="text-base font-semibold">{Singlebill.customerName}</p>
          {Singlebill.customer?.billingAddress && (
            <p className="text-sp-muted">{Singlebill.customer.billingAddress}</p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {Singlebill.customer?.phone && (
              <a href={`tel:${Singlebill.customer.phone}`} className="inline-flex items-center gap-1.5 text-sp-info">
                <Phone className="h-4 w-4" /> {Singlebill.customer.phone}
              </a>
            )}
            {Singlebill.customer?.Email && (
              <a
                href={`mailto:${Singlebill.customer.Email}`}
                className="inline-flex min-w-0 items-center gap-1.5 text-sp-info"
              >
                <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{Singlebill.customer.Email}</span>
              </a>
            )}
          </div>
        </div>
        <div className="space-y-1 border-t border-sp-line pt-3 text-sm">
          <p className={`font-semibold ${isCancelled ? "text-sp-bad" : ""}`}>{refLine}</p>
          {Singlebill.WayBillNo && <p className="font-semibold text-sp-info">{Singlebill.WayBillNo}</p>}
          <p className="text-sp-muted">Date: {moment(Singlebill.startDate).format("YYYY-MM-DD")}</p>
          <Badge tone="ok" className="normal-case">
            Price list: {priceListName}
          </Badge>
        </div>
      </Card>

      {/* Lines */}
      <Card>
        <CardTitle
          action={
            canAdd && (
              <Button size="sm" onClick={() => setPicker(true)}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            )
          }
        >
          Items ({orders.length})
        </CardTitle>
        {orders.length === 0 && adding.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-sp-muted">No items yet.</p>
            {canAdd && (
              <Button className="mt-3" onClick={() => setPicker(true)}>
                <Plus className="h-5 w-5" /> Add a product
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-sp-line">
            {orders.map((line) => (
              <OrderLine
                key={line._id}
                auth={auth}
                line={line}
                currency={currency}
                stock={getInventoryValue(line.storeProductId)}
                canCases={canCases}
                canPcs={canPcs}
                canPrice={canPrice}
                canRemove={canRemove}
                saving={savingLines.has(String(line._id))}
                busy={busy}
                onChange={(value, field) => onQtyChange(line._id, value, field, line.storeProductId)}
                onRemove={() => onRemoveLine(line._id)}
              />
            ))}
            {adding.map((a) => (
              <li key={a.key} className="flex items-center gap-2 px-4 py-3 text-sm text-sp-muted" role="status">
                <Loader2 className="h-4 w-4 animate-spin" /> Adding {a.name}…
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-sp-line px-4 py-2.5 text-center text-xs text-sp-muted">
          Check the customer&apos;s price list before you close the draft.
        </p>
      </Card>

      {/* Totals */}
      <Card className="divide-y divide-sp-line">
        <Line label="Subtotal" value={money2(subTotal, currency)} />
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Discount</span>
          {canDiscount ? (
            <Input
              key={`discount-${Singlebill.discount || 0}`}
              type="number"
              inputMode="decimal"
              min={0}
              defaultValue={Singlebill.discount || 0}
              disabled={busy}
              onBlur={(e) => {
                const val = parseFloat(e.target.value);
                if (val < 0) return;
                if ((isNaN(val) ? 0 : val) === (Number(Singlebill.discount) || 0)) return;
                onDiscount(isNaN(val) || val < 0 ? 0 : val);
              }}
              className="!h-10 w-32 text-right"
              aria-label="Discount"
            />
          ) : (
            <span className="tabular-nums">{money2(Singlebill.discount, currency)}</span>
          )}
        </div>
        <Line label="VAT" value={money2(Singlebill.taxRate, currency)} />
        <Line label="Delivery" value={money2(Singlebill.shippingFee, currency)} />
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <span className="font-semibold">Total</span>
          <span className="text-xl font-bold tabular-nums">{money2(Singlebill.grandTotal, currency)}</span>
        </div>
        <p className="px-4 py-3 text-sm italic text-sp-muted">{totalWords}</p>
      </Card>

      {(Business.invoicePolicy || Singlebill.RaiseBy) && (
        <Card className="space-y-3 p-4 text-sm">
          {Singlebill.RaiseBy && (
            <p>
              <span className="text-sp-muted">Issued by </span>
              <span className="font-medium">{Singlebill.RaiseBy}</span>
            </p>
          )}
          {Business.invoicePolicy && (
            <div>
              <p className="mb-1 font-semibold">Terms &amp; conditions</p>
              <p className="whitespace-pre-line text-sp-muted">{Business.invoicePolicy}</p>
            </div>
          )}
        </Card>
      )}

      <BillComments billId={Singlebill._id} />

      <BottomBar aboveTabs>
        {canCheckout && (
          <Button variant="success" className="flex-1" onClick={onCheckout} disabled={busy}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShoppingCart className="h-5 w-5" />} {busy ? "Saving…" : "Checkout"}
          </Button>
        )}
        {canAdd && (
          <Button
            variant={canCheckout ? "outline" : "primary"}
            className={canCheckout ? "" : "flex-1"}
            onClick={() => setPicker(true)}
            aria-label="Add a product"
          >
            <Plus className="h-5 w-5" /> {canCheckout ? "" : "Add product"}
          </Button>
        )}
        {!canAdd && !canCheckout && isDraft && (
          <Button variant="outline" className="flex-1" onClick={onPrint} disabled={busy}>
            <Printer className="h-5 w-5" /> Print quotation
          </Button>
        )}
        <Button
          variant="outline"
          className={!canAdd && !canCheckout && !isDraft ? "flex-1" : ""}
          onClick={() => setMore(true)}
          aria-label="More actions"
        >
          <MoreHorizontal className="h-5 w-5" /> {!canAdd && !canCheckout && !isDraft ? "More" : ""}
        </Button>
      </BottomBar>

      <ProductPicker
        open={picker}
        onClose={() => setPicker(false)}
        products={products}
        kindLabel={kindLabel}
        onPick={(code) => {
          setPicker(false);
          onAddProduct(code);
        }}
      />

      <Sheet open={more} onClose={() => setMore(false)} title="More actions">
        <Card className="divide-y divide-sp-line overflow-hidden">
          {canAdd && (
            <Row onClick={fromMore(() => setPicker(true))} leading={<Plus className="h-5 w-5 text-sp-muted" />} title="Add a product" />
          )}
          {isDraft && (
            <Row
              onClick={busy ? undefined : fromMore(onPrint)}
              leading={<Printer className="h-5 w-5 text-sp-muted" />}
              title="Print quotation"
              meta={busy ? "Wait until the changes are saved" : undefined}
            />
          )}
          {canDuplicate && (
            <Row
              onClick={busy ? undefined : fromMore(onDuplicate)}
              leading={<Copy className="h-5 w-5 text-sp-muted" />}
              title="Duplicate"
              meta={busy ? "Wait until the changes are saved" : "Make a copy as your own draft"}
            />
          )}
          <Row
            onClick={fromMore(() => setActivity(true))}
            leading={<History className="h-5 w-5 text-sp-muted" />}
            title="Activity"
            meta={`${orders.length} of 200 items used`}
          />
          <Row
            href={`/${auth}/V4/Sales/Sales`}
            leading={<ListChecks className="h-5 w-5 text-sp-muted" />}
            title="Sales Management"
          />
          <Row onClick={fromMore(onBack)} leading={<ArrowLeft className="h-5 w-5 text-sp-muted" />} title="Go back" />
        </Card>
        {canDelete && (
          <Button variant="danger" className="w-full" onClick={fromMore(onDelete)} disabled={busy}>
            <Trash2 className="h-5 w-5" /> Delete this draft
          </Button>
        )}
      </Sheet>

      <Sheet open={activity} onClose={() => setActivity(false)} title="Activity">
        <div className="space-y-2">
          <p className="text-sm text-sp-muted">
            {orders.length} of 200 items used · {Math.max(0, 200 - orders.length)} left
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-sp-bg ring-1 ring-sp-line">
            <div className="h-full bg-sp-warn" style={{ width: `${Math.min(100, (orders.length / 200) * 100)}%` }} />
          </div>
        </div>
        {(Singlebill?.ActivityLog || []).length === 0 ? (
          <Empty title="No activity yet" />
        ) : (
          <Card className="divide-y divide-sp-line">
            {Singlebill.ActivityLog.map((log, i) => (
              <p key={i} className="px-4 py-3 text-sm">
                {log.logMsg}
              </p>
            ))}
          </Card>
        )}
      </Sheet>
    </div>
  );
}

function Line({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
      <span className="text-sp-muted">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function Countdown({ createdAt }) {
  // ticks in the browser only (the server's clock would not match the phone's)
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const left = moment(createdAt).add(24, "hours").valueOf() - now;
  if (left <= 0) return <Alert kind="bad">This draft has expired.</Alert>;
  const d = moment.duration(left);
  return (
    <Alert kind="warn">
      <Clock className="mr-1.5 inline h-4 w-4" /> Expires in {Math.floor(d.asHours())}h {d.minutes()}m {d.seconds()}s
    </Alert>
  );
}

// A number with - and + buttons. Typing a number and leaving the box saves it too.
function Stepper({ label, value, onSave, step = 1, ariaName }) {
  const current = Number(value) || 0;
  const save = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n === current) return;
    onSave(n);
  };
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <span className="text-xs font-medium text-sp-muted">{label}</span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="!h-10 !w-10"
          disabled={current - step < 0}
          onClick={() => save(current - step)}
          aria-label={`Less ${ariaName}`}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Input
          key={current}
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={current}
          onBlur={(e) => save(e.target.value)}
          className="!h-10 min-w-0 !px-1 text-center"
          aria-label={ariaName}
        />
        <Button
          variant="outline"
          size="icon"
          className="!h-10 !w-10"
          onClick={() => save(current + step)}
          aria-label={`More ${ariaName}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function OrderLine({ auth, line, currency, stock, canCases, canPcs, canPrice, canRemove, saving, busy, onChange, onRemove }) {
  const item = line.item || {};
  const vat = line.vat > 0 && item.VAT ? item.VAT.$numberDecimal : 0;
  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex items-start gap-3">
        <Image
          src={item.image || item.QrCode || "/preview.png"}
          width={44}
          height={44}
          alt=""
          className="h-11 w-11 shrink-0 rounded-xl border border-sp-line bg-white object-cover"
        />
        <div className="min-w-0 flex-1">
          <Link href={`/${auth}/V4/product/product/${item._id}`} className="font-medium text-sp-info">
            {item.Name}
          </Link>
          <p className="text-xs text-sp-muted">
            {item.ACDcode || item.ADCcode} · stock {stock}
          </p>
          <p className="text-xs text-sp-muted">
            {money2(line.priceListPrice, currency)} per case
            {Number(line.promotionData) > 0 && ` · promo ${money2(line.promotionData, currency)}`}
            {Number(vat) > 0 && ` · VAT ${vat}`}
          </p>
        </div>
        {saving ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-sp-muted" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Saving…
          </span>
        ) : (
          <span className="shrink-0 font-semibold tabular-nums">{money2(line.total, currency)}</span>
        )}
      </div>

      {canCases || canPcs || canPrice || canRemove ? (
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            {canCases ? (
              <Stepper label="Cases" ariaName="cases" value={line.Qty} onSave={(v) => onChange(v, "Qty")} />
            ) : (
              <ReadOnly label="Cases" value={line.Qty || 0} />
            )}
            {canPcs ? (
              <Stepper label="Pieces" ariaName="pieces" value={line.pcsReq} onSave={(v) => onChange(v, "pcs")} />
            ) : (
              Number(line.pcsReq) > 0 && <ReadOnly label="Pieces" value={line.pcsReq} />
            )}
          </div>
          {(canPrice || canRemove) && (
            <div className="flex items-end gap-2">
              {canPrice && (
                <label className="min-w-0 flex-1 space-y-1">
                  <span className="text-xs font-medium text-sp-muted">Price per case</span>
                  <Input
                    key={`price-${line.priceListPrice}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    defaultValue={line.priceListPrice || 0}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v) || v < 0 || v === (Number(line.priceListPrice) || 0)) return;
                      onChange(v, "priceListPrice");
                    }}
                    className="!h-10 text-center"
                  />
                </label>
              )}
              {canRemove && (
                <Button
                  variant="danger"
                  size={canPrice ? "icon" : "sm"}
                  className={canPrice ? "!h-10 !w-10" : "ml-auto"}
                  onClick={onRemove}
                  disabled={busy}
                  aria-label={`Remove ${item.Name}`}
                >
                  <Trash2 className="h-4 w-4" /> {canPrice ? "" : "Remove"}
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-sp-muted">
          {line.Qty || 0} case{line.Qty === 1 ? "" : "s"}
          {Number(line.pcsReq) > 0 && ` + ${line.pcsReq} pcs`}
        </p>
      )}
    </li>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <span className="text-xs font-medium text-sp-muted">{label}</span>
      <p className="flex h-10 items-center justify-center rounded-xl bg-sp-bg font-medium tabular-nums">{value}</p>
    </div>
  );
}

function ProductPicker({ open, onClose, products, kindLabel, onPick }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = (products || []).filter((p) => p.item?.ACDcode || p.item?.ADCcode);
    if (!s) return all.slice(0, 60);
    return all
      .filter((p) => `${p.item?.Name || ""} ${p.item?.ACDcode || ""} ${p.item?.ADCcode || ""}`.toLowerCase().includes(s))
      .slice(0, 60);
  }, [products, q]);

  return (
    <Sheet open={open} onClose={onClose} title="Add a product">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sp-muted" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${(products || []).length} products`}
          className="pl-10"
        />
      </div>
      {list.length === 0 ? (
        <Empty title="No product found" text="Try another name or code." />
      ) : (
        <ul className="-mx-5 divide-y divide-sp-line border-y border-sp-line">
          {list.map((p) => {
            const code = p.item.ACDcode || p.item.ADCcode;
            const kind = kindLabel(p);
            return (
              <li key={p.item._id || code}>
                <button
                  type="button"
                  onClick={() => onPick(code)}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-sp-bg"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.item.Name || "Unnamed"}</p>
                    <p className="text-xs text-sp-muted">
                      {code} ·{" "}
                      {kind ? kind : `in stock: ${p.Case ?? 0} case${p.Case === 1 ? "" : "s"}, ${p.pcs ?? 0} pcs`}
                    </p>
                  </div>
                  <Plus className="h-5 w-5 shrink-0 text-sp-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
