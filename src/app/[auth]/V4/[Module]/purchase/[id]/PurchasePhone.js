"use client";

// The purchase order page on phones: the Sales Portal's phone design, as on the sales draft page
// (cards, quantity steppers, a product sheet, a bottom bar above the ERP tab bar and a "More" sheet).
// Larger screens keep the page's own layout. Every action calls the page's own handlers, so the
// checks, confirmations, API calls and permissions are the same as on a computer. Lines save in the
// background (a spinner on the line); while anything is saving, every action is off.

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Copy,
  History,
  KeyRound,
  Loader2,
  Mail,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Printer,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  Alert,
  BottomBar,
  Button,
  Card,
  CardTitle,
  Input,
  Row,
  Sheet,
  StatusBadge,
  Textarea,
  When,
} from "@/app/SalesPortal/_ui/ui";
import BillComments from "@/app/Components/BillComments";
import { currencyOf, money2 } from "@/app/SalesPortal/_ui/format";
import { safeUrl } from "@/lib/security/safeUrl";
import {
  ActivitySheet,
  AddingRows,
  BusyRow,
  LineCard,
  PhoneRoot,
  ProductPicker,
  ReadOnly,
  Stepper,
  TotalLine,
  WAIT,
} from "@/components/erp/phone/DocPhoneParts";

export default function PurchasePhone({
  auth,
  user,
  Business,
  vendor,
  Whouse,
  Singlebill,
  products,
  totalWords,
  isDraft,
  isPending,
  isApproved,
  isPosted,
  isReversed,
  canDuplicate,
  savingLines = new Set(),
  adding = [],
  removingId = null,
  busy = false,
  onAddProduct,
  onLineChange,
  onRemoveLine,
  onDiscount,
  onShipping,
  onVat,
  vatRate = 0,
  shownSubTotal,
  shownVat,
  shownTotal,
  onRemarks,
  onLock,
  onUpload,
  onDelete,
  onSetDraft,
  onApprove,
  onPost,
  onReverse,
  onDuplicate,
  onPrint,
  onBack,
}) {
  const currency = currencyOf(Business);
  const orders = Singlebill?.orders || [];
  const cust = vendor || {};
  const standard = Business.subscriptionplan === "Standard";
  const attachments = (Singlebill.Attachment || []).filter(Boolean);

  // the same rules as the buttons on the computer layout
  const canLock = Boolean(user.raiseLpo) && isDraft;
  const canUpload = Boolean(user.raiseLpo) && isDraft;
  const canDelete = Boolean(user.raiseLpo) && isDraft;
  const canSetDraft = Boolean(user.allowInternalTransfers) && isPending;
  const canApprove = Boolean(user.allowInternalTransfers) && isPending;
  const canPost = Boolean(user.allowInternalTransfers) && isApproved;
  const canReverse = Boolean(user.isAdmin) && isPosted;
  const canDup = canDuplicate && isReversed;
  const canPrint = !isDraft;
  const canAdd = isDraft;
  const canRemove = Boolean(user.raiseInvoice) && isDraft;

  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const [activity, setActivity] = useState(false);

  // closes the sheet first, so the page's "please wait" box is not hidden behind it
  const fromMore = (fn) => () => {
    setMore(false);
    fn();
  };

  // the main action for the status and the user's rights
  const main = canLock
    ? { label: "Lock Request", icon: KeyRound, run: onLock, variant: "primary" }
    : canApprove
      ? { label: "Approve", icon: BadgeCheck, run: onApprove, variant: "success" }
      : canPost
        ? { label: "Update Inventory", icon: ArrowUpRight, run: onPost, variant: "success" }
        : canDup
          ? { label: "Duplicate", icon: Copy, run: onDuplicate, variant: "primary" }
          : canPrint
            ? { label: "Print", icon: Printer, run: onPrint, variant: "outline" }
            : null;

  return (
    <PhoneRoot>
      {/* Header */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={Singlebill.status} />
          <span className="text-xs text-sp-muted">Purchase order</span>
        </div>
        {isReversed && (
          <Alert kind="bad">
            This purchase was reversed
            {Singlebill.reversedAt ? (
              <>
                {" "}
                on <When iso={Singlebill.reversedAt} />
              </>
            ) : (
              ""
            )}
            .{Singlebill.reversalReason ? ` Reason: ${Singlebill.reversalReason}` : ""}
          </Alert>
        )}
        <div className="space-y-1.5 text-sm">
          <p className="break-words text-base font-semibold">{cust.Name?.toUpperCase() || "—"}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {cust.vendor_tel && (
              <a href={`tel:${cust.vendor_tel}`} className="inline-flex items-center gap-1.5 text-sp-info">
                <Phone className="h-4 w-4" /> {cust.vendor_tel}
              </a>
            )}
            {cust.email && (
              <a href={`mailto:${cust.email}`} className="inline-flex min-w-0 items-center gap-1.5 text-sp-info">
                <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{cust.email}</span>
              </a>
            )}
          </div>
        </div>
        <div className="space-y-1 border-t border-sp-line pt-3 text-sm">
          <p className="break-all font-semibold">
            {Singlebill.status} / {Singlebill.billReferenceNo}
          </p>
          <p className="text-sp-muted">Deliver to: {Whouse?.WHName || "—"}</p>
          <p className="text-sp-muted">
            Date: <When iso={Singlebill.recievedDate} dateOnly />
          </p>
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
            <p className="text-sm text-sp-muted">No products yet.</p>
            {canAdd && (
              <Button className="mt-3" onClick={() => setPicker(true)}>
                <Plus className="h-5 w-5" /> Add a product
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-sp-line">
            {orders.map((line) => {
              const removing = removingId === line._id;
              const item = line.item || {};
              return (
                <LineCard
                  key={line._id}
                  image={item.image || item.QrCode}
                  name={item.productName}
                  href={`/${auth}/V4/inventory/inventory/${item._id}`}
                  meta={item.ADCcode || item.ACDcode}
                  price={line.buyingPrice}
                  total={line.total}
                  currency={currency}
                  saving={removing || savingLines.has(String(line._id))}
                  removing={removing}
                  canRemove={canRemove}
                  busy={busy}
                  onRemove={() => onRemoveLine(line._id)}
                >
                  <div className="flex items-end gap-2">
                    {isDraft ? (
                      <Stepper
                        label="Cases"
                        ariaName="cases"
                        value={line.Qty}
                        disabled={removing}
                        onSave={(v) => onLineChange(v, line._id, "Qty")}
                      />
                    ) : (
                      <ReadOnly label="Cases" value={line.Qty || 0} />
                    )}
                    {standard && isDraft ? (
                      <Stepper
                        label="Pieces"
                        ariaName="pieces"
                        value={line.pcs}
                        disabled={removing}
                        onSave={(v) => onLineChange(v, line._id, "Pcs")}
                      />
                    ) : (
                      <ReadOnly label="Pieces" value={standard ? line.pcs || 0 : 0} />
                    )}
                  </div>
                  {isDraft ? (
                    <div className="flex items-end gap-2">
                      <label className="min-w-0 flex-1 space-y-1">
                        <span className="text-xs font-medium text-sp-muted">Batch no.</span>
                        <Input
                          key={`batch-${line.BatchNo ?? ""}`}
                          type="text"
                          defaultValue={line.BatchNo}
                          disabled={removing}
                          onBlur={(e) => onLineChange(e.target.value.trim(), line._id, "BatchNo")}
                          className="!h-10"
                        />
                      </label>
                      <label className="min-w-0 flex-1 space-y-1">
                        <span className="text-xs font-medium text-sp-muted">Expiry</span>
                        <Input
                          key={`exp-${line.ExpDate ?? ""}`}
                          type="date"
                          defaultValue={line.ExpDate}
                          disabled={removing}
                          onBlur={(e) => onLineChange(e.target.value, line._id, "ExpDate")}
                          className="!h-10 !px-2"
                        />
                      </label>
                    </div>
                  ) : (
                    (line.BatchNo || line.ExpDate) && (
                      <div className="flex items-end gap-2">
                        <ReadOnly label="Batch no." value={line.BatchNo || "—"} />
                        <ReadOnly label="Expiry" value={line.ExpDate || "—"} />
                      </div>
                    )
                  )}
                </LineCard>
              );
            })}
            <AddingRows adding={adding} />
          </ul>
        )}
      </Card>

      {/* Totals */}
      <Card className="divide-y divide-sp-line">
        <TotalLine
          label="Subtotal"
          value={money2(shownSubTotal ?? Singlebill.subTotal, currency)}
        />
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Discount received</span>
          {isDraft ? (
            <Input
              key={`discount-${Singlebill.discount || 0}`}
              type="number"
              inputMode="decimal"
              min={0}
              defaultValue={Singlebill.discount || 0}
              disabled={busy}
              onBlur={(e) => onDiscount(e.target.value)}
              className="!h-10 w-32 text-right"
              aria-label="Discount received"
            />
          ) : (
            <span className="tabular-nums">{money2(Singlebill.discount, currency)}</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">
            VAT charged by vendor{isDraft ? " (%)" : vatRate ? ` (${vatRate}%)` : ""}
            {isDraft && <span className="block text-xs tabular-nums">{money2(shownVat, currency)}</span>}
          </span>
          {isDraft ? (
            <Input
              key={`vat-${Singlebill.vatRate || 0}`}
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              defaultValue={Singlebill.vatRate || 0}
              disabled={busy}
              onBlur={(e) => onVat && onVat(e.target.value)}
              className="!h-10 w-32 text-right"
              aria-label="VAT percent charged by the vendor"
            />
          ) : (
            <span className="tabular-nums">{money2(shownVat, currency)}</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Shipping &amp; offloading</span>
          {isDraft ? (
            <Input
              key={`shipping-${Singlebill.shippingFee || 0}`}
              type="number"
              inputMode="decimal"
              min={0}
              defaultValue={Singlebill.shippingFee || 0}
              disabled={busy}
              onBlur={(e) => onShipping(e.target.value)}
              className="!h-10 w-32 text-right"
              aria-label="Shipping and offloading"
            />
          ) : (
            <span className="tabular-nums">{money2(Singlebill.shippingFee, currency)}</span>
          )}
        </div>
        <div className="space-y-1.5 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Remark</span>
          {isDraft ? (
            <Textarea
              defaultValue={Singlebill.Remarks || ""}
              disabled={busy}
              onBlur={(e) => onRemarks(e.target.value)}
              aria-label="Remark"
            />
          ) : (
            <p className="text-sm">{Singlebill.Remarks || "—"}</p>
          )}
        </div>
        <TotalLine label="Grand total" value={money2(shownTotal ?? Singlebill.grandTotal, currency)} strong />
        <p className="px-4 py-3 text-sm italic text-sp-muted">{totalWords}</p>
      </Card>

      {/* Attachments */}
      <Card>
        <CardTitle
          action={
            canUpload && (
              <Button size="sm" variant="outline" onClick={onUpload} disabled={busy}>
                <Paperclip className="h-4 w-4" /> Upload
              </Button>
            )
          }
        >
          Attachments ({attachments.length})
        </CardTitle>
        {attachments.length === 0 ? (
          <p className="px-4 py-3 text-sm text-sp-muted">
            No attachments yet. Please attach all documents before finalizing the purchase request.
          </p>
        ) : (
          <div className="divide-y divide-sp-line">
            {attachments.map((file, i) => (
              <Link
                key={i}
                href={safeUrl(file)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 text-sp-info"
              >
                <Paperclip className="h-4 w-4 shrink-0" /> Attachment {i + 1}
              </Link>
            ))}
          </div>
        )}
      </Card>

      <BillComments billId={Singlebill._id} vendor />

      <BottomBar aboveTabs>
        {main && (
          <Button variant={main.variant} className="flex-1" onClick={main.run} disabled={busy}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <main.icon className="h-5 w-5" />}{" "}
            {busy ? "Saving…" : main.label}
          </Button>
        )}
        {canAdd && (
          <Button
            variant={main ? "outline" : "primary"}
            className={main ? "" : "flex-1"}
            onClick={() => setPicker(true)}
            aria-label="Add a product"
          >
            <Plus className="h-5 w-5" /> {main ? "" : "Add product"}
          </Button>
        )}
        <Button
          variant="outline"
          className={!main && !canAdd ? "flex-1" : ""}
          onClick={() => setMore(true)}
          aria-label="More actions"
        >
          <MoreHorizontal className="h-5 w-5" /> {!main && !canAdd ? "More" : ""}
        </Button>
      </BottomBar>

      <ProductPicker
        open={picker}
        onClose={() => setPicker(false)}
        items={(products || []).map((p) => ({
          key: p.storeId || p.item?._id,
          code: p.item?.ACDcode || p.item?.ADCcode,
          name: p.item?.Name,
        }))}
        onPick={(code) => {
          setPicker(false);
          onAddProduct(code);
        }}
      />

      <Sheet open={more} onClose={() => setMore(false)} title="More actions">
        <Card className="divide-y divide-sp-line overflow-hidden">
          {canAdd && (
            <Row
              onClick={fromMore(() => setPicker(true))}
              leading={<Plus className="h-5 w-5 text-sp-muted" />}
              title="Add a product"
            />
          )}
          {canLock && <BusyRow busy={busy} onClick={fromMore(onLock)} icon={KeyRound} title="Lock Request" meta="Send it for approval" />}
          {canUpload && <BusyRow busy={busy} onClick={fromMore(onUpload)} icon={Paperclip} title="Upload attachment" meta="Images up to 1 MB" />}
          {canApprove && <BusyRow busy={busy} onClick={fromMore(onApprove)} icon={BadgeCheck} title="Approve" />}
          {canSetDraft && <BusyRow busy={busy} onClick={fromMore(onSetDraft)} icon={Pencil} title="Set to Draft" />}
          {canPost && <BusyRow busy={busy} onClick={fromMore(onPost)} icon={ArrowUpRight} title="Update Inventory" />}
          {canDup && (
            <BusyRow
              busy={busy}
              onClick={fromMore(onDuplicate)}
              icon={Copy}
              title="Duplicate"
              meta="A new draft with the same vendor and products"
            />
          )}
          {canPrint && <BusyRow busy={busy} onClick={fromMore(onPrint)} icon={Printer} title="Print" meta="Purchase order PDF" />}
          <Row
            onClick={fromMore(() => setActivity(true))}
            leading={<History className="h-5 w-5 text-sp-muted" />}
            title="Activity"
          />
          <Row onClick={fromMore(onBack)} leading={<ArrowLeft className="h-5 w-5 text-sp-muted" />} title="Go back" />
        </Card>
        {canReverse && (
          <Button variant="danger" className="w-full" onClick={fromMore(onReverse)} disabled={busy}>
            <Undo2 className="h-5 w-5" /> Reverse Purchase
          </Button>
        )}
        {canDelete && (
          <Button variant="danger" className="w-full" onClick={fromMore(onDelete)} disabled={busy}>
            <Trash2 className="h-5 w-5" /> Delete this draft
          </Button>
        )}
        {busy && (canReverse || canDelete) && <p className="text-center text-xs text-sp-muted">{WAIT}</p>}
      </Sheet>

      <ActivitySheet open={activity} onClose={() => setActivity(false)} logs={Singlebill.ActivityLog} />
    </PhoneRoot>
  );
}
