"use client";

// The invoice page on phones (below 768px), in the Sales Portal's bill-view style: a header card,
// one card per line, a totals card, the invoice's panels, a fixed action bar and a "More actions"
// sheet. page.js keeps every handler, permission check and API call; this file only lays them out.
// Tablets and desktops never render it (page.js picks one layout with useIsPhone).

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeftRight,
  ChevronRight,
  Lock,
  Mail,
  MoreHorizontal,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Truck,
  Undo2,
  XCircle,
} from "lucide-react";
import { Alert, Badge, BottomBar, Button, Card, CardTitle, Input, Sheet, StatusBadge, When } from "@/app/SalesPortal/_ui/ui";
import { day, money2, toNumber } from "@/app/SalesPortal/_ui/format";
import DeliveryModal from "@/app/Components/Delivery";
import DeliveryPanel from "@/app/Components/DeliveryPanel";
import InvoiceDownloads from "@/app/Components/InvoiceDownloads";
import SupplierOrdersPanel from "@/app/Components/SupplierOrdersPanel";
import SendPayLink from "@/app/Components/SendPayLink";
import InvoicePayments from "@/app/Components/InvoicePayments";
import BillComments from "@/app/Components/BillComments";
import PaystackPayLinkNotice from "@/app/Components/PaystackPayLinkNotice";
import StockCheckNotice from "@/app/Components/StockCheckNotice";
import { safeUrl } from "@/lib/security/safeUrl";
import { pricelistSetter, totalInWords } from "../../../../../../../Functions/Functions";
import CustomerCancelBanner from "./CustomerCancelBanner";
import ReturnRequestsBanner from "./ReturnRequestsBanner";
import CourierPanel from "./CourierPanel";
import LoyaltyBanner from "./LoyaltyBanner";
import { businessCurrency } from "@/lib/currency";

const KIND_LABEL = { toOrder: "To order", digital: "Digital" };

// The ERP's phone tab bar (MobileShell) is fixed at the bottom, 4rem tall: the action bar sits on
// top of it, and the floating invoice menu (Notch) moves above the action bar (BottomBar aboveTabs).

// SendPayLink and DeliveryModal draw their own buttons; stretch them to the bar's 48px touch size.
const FIT_BUTTON = "flex min-w-0 empty:hidden flex-1 [&>button]:h-12 [&>button]:w-full [&>button]:justify-center [&>button]:mr-0 [&>span]:w-full [&>span]:justify-center";

export default function InvoicePhone({
  bill,
  setBill,
  userInfo,
  auth,
  can,
  nrsStatus,
  nrsSubmitting,
  cancellationReason,
  getInventoryValue,
  actions,
}) {
  const [more, setMore] = useState(false);
  const business = userInfo.business || {};
  const user = userInfo.user || {};
  const currency = businessCurrency(business).Symbol;
  const status = String(bill.billStatus || "");
  const STATUS = status.toUpperCase();
  const isCancelled = STATUS === "CANCELLED";
  const showPayments = !["DRAFT", "REQUISITION"].includes(STATUS);
  const paid = toNumber(bill.paymentMethod);
  const balance = toNumber(bill.grandTotal) - paid;
  const customer = bill.customer || {};

  // close the sheet first: the confirm / ops-code pop-ups open on their own layer
  const run = (fn) => () => {
    setMore(false);
    fn();
  };

  // Everything the desktop page offers, in its order. The first ones that fit go on the bar.
  const items = [
    can.approve && { key: "approve", label: "Approve adjustment", icon: ThumbsUp, onClick: actions.approve, tone: "success" },
    can.decline && { key: "decline", label: "Decline updates", icon: ThumbsDown, onClick: actions.decline, tone: "danger" },
    can.lock && { key: "lock", label: "Lock updates", icon: Lock, onClick: actions.lock },
    can.revertToDraft && { key: "revert", label: "Revert to draft", icon: Undo2, onClick: actions.revertToDraft },
    can.rebill && { key: "rebill", label: "Recycle (bill again)", icon: RotateCcw, onClick: actions.rebill },
    can.print && { key: "print", label: `Print ${status.toLowerCase()}`, icon: Printer, onClick: actions.print },
    can.waybill && { key: "waybill", label: `Print waybill${bill.WayBillNo ? ` ${bill.WayBillNo}` : ""}`, icon: Truck, onClick: actions.printWaybill },
    can.reportNrs && { key: "nrs", label: nrsSubmitting ? "Reporting to NRS…" : "Report to NRS", icon: ShieldCheck, onClick: actions.reportNrs, disabled: nrsSubmitting },
    can.partialReturn && { key: "partial", label: "Generate CN / return items", icon: ArrowLeftRight, onClick: actions.partialReturn },
    can.cancel && { key: "cancel", label: `Cancel ${status.toLowerCase()} and return stock`, icon: XCircle, onClick: actions.cancel, tone: "danger" },
  ].filter(Boolean);

  // The bar: the state's main step first (component buttons), then one or two of our own.
  const own = items.filter((i) => ["approve", "decline", "lock", "revert", "rebill"].includes(i.key));
  const barOwn = [...own, ...items.filter((i) => i.key === "print")].slice(
    0,
    Math.max(0, 2 - (can.generateInvoice ? 1 : 0) - (can.payLink ? 1 : 0)),
  );
  const rest = items.filter((i) => !barOwn.includes(i));

  return (
    <div className="sales-app erp-sp space-y-4 bg-sp-bg pb-28 text-sp-ink">

      {/* ========== HEADER ========== */}
      <Card className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-lg font-bold leading-tight ${isCancelled ? "text-sp-bad" : ""}`}>
              {STATUS.slice(0, 3)} #{bill.billReferenceNo}
            </p>
            <p className="text-xs text-sp-muted">
              {status}
              {bill.invoicelocation ? ` · ${bill.invoicelocation}` : ""}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="space-y-1.5 text-sm">
          <p className="font-semibold">{customer.Username || bill.customerName}</p>
          {customer.billingAddress && <p className="text-sp-muted">{customer.billingAddress}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1.5 text-sp-info">
                <Phone className="h-4 w-4" /> {customer.phone}
              </a>
            )}
            {customer.Email && (
              <a href={`mailto:${customer.Email}`} className="inline-flex min-w-0 items-center gap-1.5 text-sp-info">
                <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{customer.Email}</span>
              </a>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-sp-line pt-3 text-sm">
          <Info label="Created" value={<When iso={bill.createdAt} />} />
          {bill.startDate && <Info label="Order date" value={day(bill.startDate) || bill.startDate} />}
          {bill.DELIVERYDATE && <Info label="Invoice date" value={day(bill.DELIVERYDATE)} />}
          {bill.WayBillNo && <Info label="Waybill" value={bill.WayBillNo} />}
          {bill.whId?.WHName && <Info label="Store" value={bill.whId.WHName} />}
          <Info label="Price list" value={pricelistSetter(bill.priceList, business)} />
          {bill.RaiseBy && <Info label="Raised by" value={bill.RaiseBy} />}
        </dl>
      </Card>

      {isCancelled && cancellationReason && (
        <Alert kind="bad">
          <p className="font-semibold">Cancellation reason</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{cancellationReason}</p>
        </Alert>
      )}

      {/* the same notices the desktop page shows (they hide themselves when they don't apply) */}
      <CustomerCancelBanner bill={bill} onChange={setBill} />
      <ReturnRequestsBanner bill={bill} />
      <LoyaltyBanner bill={bill} />
      <PaystackPayLinkNotice business={business} user={user} auth={auth} bill={bill} />
      <StockCheckNotice bill={bill} />

      {/* NRS e-invoicing state (the report button is on the bar or in More) */}
      {can.nrsState && ["submitted", "submitting", "failed"].includes(nrsStatus) && (
        <Alert kind={nrsStatus === "submitted" ? "ok" : nrsStatus === "failed" ? "bad" : "info"}>
          {nrsStatus === "submitted"
            ? `Reported to NRS${bill.nrsFiscalization?.irn ? ` · ${bill.nrsFiscalization.irn}` : ""}`
            : nrsStatus === "submitting"
              ? "NRS submission in progress"
              : "NRS submission failed; contact an admin to retry"}
        </Alert>
      )}

      {/* ========== LINES ========== */}
      <Card>
        <CardTitle>Items ({bill.orders?.length || 0})</CardTitle>
        {(bill.orders || []).length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-sp-muted">No items.</p>
        ) : (
          <ul className="divide-y divide-sp-line">
            {bill.orders.map((line) => (
              <LineCard
                key={line._id}
                line={line}
                currency={currency}
                isRequisition={status === "Requisition"}
                stockText={status === "Requisition" ? getInventoryValue(line.storeProductId) : ""}
                editReturns={can.editReturns}
                allowPcs={Boolean(business.allowSkuSplitting)}
                onReturn={(value, field) => actions.returnQty(line, value, field)}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* ========== TOTALS ========== */}
      <Card className="divide-y divide-sp-line">
        <Line label="Subtotal" value={money2(bill.subTotal, currency)} />
        {toNumber(bill.discount) > 0 && <Line label="Discount" value={money2(bill.discount, currency)} />}
        <Line label="VAT" value={money2(bill.taxRate, currency)} />
        <Line label="Delivery" value={money2(bill.shippingFee, currency)} />
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <span className="font-semibold">Total</span>
          <span className="text-xl font-bold tabular-nums">{money2(bill.grandTotal, currency)}</span>
        </div>
        {showPayments && (
          <>
            <Line label="Paid" value={money2(paid, currency)} />
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
              <span className="font-semibold">Balance</span>
              <span className={`font-semibold tabular-nums ${balance > 0 ? "text-sp-bad" : "text-sp-accent"}`}>{money2(balance, currency)}</span>
            </div>
          </>
        )}
        <p className="px-4 py-3 text-sm italic text-sp-muted">{totalInWords(bill.grandTotal, businessCurrency(business))}</p>
      </Card>

      {/* ========== DELIVERY DETAILS (online orders) ========== */}
      {bill.deliveryOption && (
        <Card className="divide-y divide-sp-line">
          <CardTitle>Delivery</CardTitle>
          <Line
            label="Method"
            value={bill.deliveryOption.shippingMethod === "pickup" ? "Store pickup" : bill.deliveryOption.shippingMethod || "—"}
          />
          <Line label="Delivery fee" value={toNumber(bill.deliveryOption.shippingFee) > 0 ? money2(bill.deliveryOption.shippingFee, currency) : "Free"} />
          {bill.deliveryOption.paymentMethod && (
            <Line
              label="Payment"
              value={
                bill.deliveryOption.paymentMethod === "cod"
                  ? "Cash on delivery"
                  : bill.deliveryOption.paymentMethod === "transfer"
                    ? "Bank transfer"
                    : bill.deliveryOption.paymentMethod
              }
            />
          )}
          {bill.deliveryOption.address && (
            <div className="px-4 py-3 text-[15px]">
              <p className="text-sp-muted">Address</p>
              <p className="mt-1 break-words">{bill.deliveryOption.address}</p>
            </div>
          )}
          {bill.deliveryOption.receipt && (
            <Link
              href={safeUrl(bill.deliveryOption.receipt)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3 text-[15px] font-medium text-sp-info"
            >
              View payment receipt <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </Card>
      )}

      {/* ========== PANELS (shared with the desktop page, each already fits a phone) ========== */}
      <div className="space-y-4 [&>section]:mb-0 [&>div]:mb-0">
        <CourierPanel
          bill={bill}
          enabled={business.features?.courierDelivery === true}
          canBook={Boolean(user.raiseInvoice || user.isAdmin)}
        />
        <DeliveryPanel billId={bill._id} billStatus={bill.billStatus} canAssign={Boolean(user.raiseInvoice || user.isAdmin)} />
        {can.downloads && <InvoiceDownloads billId={bill._id} canChange={can.changeDownloads} />}
        {can.supplierOrders && (
          <SupplierOrdersPanel
            billId={bill._id}
            billStatus={bill.billStatus}
            problems={bill.supplierOrders?.problems || []}
            canAct={can.actSupplierOrders}
          />
        )}
        {showPayments && <InvoicePayments billId={bill._id} currency={currency} />}
        <BillComments billId={bill._id} />
      </div>

      {business.invoicePolicy && (
        <Card className="p-4 text-sm">
          <p className="mb-1 font-semibold">Terms &amp; conditions</p>
          <p className="whitespace-pre-line text-sp-muted">{business.invoicePolicy}</p>
        </Card>
      )}

      {/* ========== ACTION BAR ========== */}
      <div>
        <BottomBar aboveTabs>
          {can.generateInvoice && (
            <div className={FIT_BUTTON}>
              <DeliveryModal id={bill._id} user={user} business={business} />
            </div>
          )}
          {can.payLink && (
            <div className={FIT_BUTTON}>
              <SendPayLink bill={bill} />
            </div>
          )}
          {barOwn.map((i) => (
            <Button
              key={i.key}
              variant={i.tone || "outline"}
              className="min-w-0 flex-1"
              onClick={i.onClick}
              disabled={i.disabled}
            >
              <i.icon className="h-5 w-5 shrink-0" /> <span className="truncate">{i.label}</span>
            </Button>
          ))}
          {rest.length > 0 && (
            <Button variant="outline" size="icon" onClick={() => setMore(true)} aria-label="More actions">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          )}
        </BottomBar>
      </div>

      <Sheet open={more} onClose={() => setMore(false)} title="More actions">
        <ul className="-mx-5 divide-y divide-sp-line border-y border-sp-line">
          {rest.map((i) => (
            <li key={i.key}>
              <button
                type="button"
                onClick={run(i.onClick)}
                disabled={i.disabled}
                className={`flex w-full items-center gap-3 px-5 py-4 text-left text-[15px] font-medium hover:bg-sp-bg disabled:opacity-50 ${i.tone === "danger" ? "text-sp-bad" : ""}`}
              >
                <i.icon className="h-5 w-5 shrink-0" />
                <span className="flex-1">{i.label}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-sp-muted" />
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-sp-muted">To email or WhatsApp this invoice, or see its activity and returns, use the round menu button.</p>
      </Sheet>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-sp-muted">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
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

function LineCard({ line, currency, isRequisition, stockText, editReturns, allowPcs, onReturn }) {
  const item = line.item || {};
  const kind = KIND_LABEL[line.kind];
  const trace = line.returnId === "WH/IN" ? "Returned" : line.returnId === "WH/OUT" ? "Issued out" : "";
  const vat = line.vat > 0 && item.VAT ? toNumber(item.VAT) : 0;
  const save = (field) => (e) => {
    const val = e.target.value;
    if (val < 0) return;
    onReturn(val, field);
  };

  return (
    <li className="space-y-3 px-4 py-3">
      <div className="flex items-start gap-3">
        <Image
          src={item.image || item.QrCode || "/preview.png"}
          width={44}
          height={44}
          alt=""
          className="h-11 w-11 shrink-0 rounded-xl border border-sp-line object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-tight">{item.Name}</p>
          <p className="mt-0.5 text-xs text-sp-muted">
            {item.ADCcode || item.ACDcode}
            {` · ${money2(line.priceListPrice, currency)} per case`}
            {toNumber(line.promotionData) > 0 && ` · promo ${money2(line.promotionData, currency)}`}
            {vat > 0 && ` · VAT ${vat}`}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {kind && <Badge tone="info">{kind}</Badge>}
            {line.service === true && <Badge tone="muted">Service</Badge>}
            {isRequisition && stockText && <Badge tone="muted">In stock {stockText}</Badge>}
            {!isRequisition && trace && <Badge tone={trace === "Returned" ? "warn" : "ok"}>{trace}</Badge>}
          </div>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{money2(line.total, currency)}</span>
      </div>

      <p className="text-sm text-sp-muted">
        {toNumber(line.Qty)} case{toNumber(line.Qty) === 1 ? "" : "s"}
        {toNumber(line.pcsReq) > 0 && ` + ${toNumber(line.pcsReq)} pcs`}
        {!editReturns && (toNumber(line.RCRT) > 0 || toNumber(line.RPCS) > 0) &&
          ` · returned ${toNumber(line.RCRT)} case${toNumber(line.RCRT) === 1 ? "" : "s"}${toNumber(line.RPCS) > 0 ? ` + ${toNumber(line.RPCS)} pcs` : ""}`}
      </p>

      {editReturns && (
        <div className="flex gap-2">
          <label className="flex-1 space-y-1">
            <span className="text-xs font-medium text-sp-muted">Returned cases</span>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={line.Qty || 0}
              defaultValue={line.RCRT || 0}
              onBlur={save("Qty")}
              className="text-center"
            />
          </label>
          {allowPcs && (
            <label className="flex-1 space-y-1">
              <span className="text-xs font-medium text-sp-muted">Returned pieces</span>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={line.pcsReq || 0}
                defaultValue={line.RPCS || 0}
                onBlur={save("pcs")}
                className="text-center"
              />
            </label>
          )}
        </div>
      )}
    </li>
  );
}
