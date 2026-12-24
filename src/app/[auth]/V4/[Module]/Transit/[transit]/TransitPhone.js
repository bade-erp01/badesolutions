"use client";

// The purchase request page on phones: the Sales Portal's phone design, as on the sales draft page
// (cards, quantity steppers, a product sheet, a bottom bar above the ERP tab bar and a "More" sheet).
// Larger screens keep the page's own layout. The merchant panel is the page's own. Every action
// calls the page's own handlers, so the checks, confirmations, API calls and permissions are the
// same as on a computer. Lines save in the background (a spinner on the line); while anything is
// saving, every action is off.

import { useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  History,
  KeyRound,
  Loader2,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import {
  BottomBar,
  Button,
  Card,
  CardTitle,
  Row,
  Sheet,
  StatusBadge,
  Textarea,
  When,
} from "@/app/SalesPortal/_ui/ui";
import { currencyOf, money2 } from "@/app/SalesPortal/_ui/format";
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

export default function TransitPhone({
  auth,
  user,
  Business,
  Singlebill,
  products,
  totalWords,
  merchantPanel,
  savingLines = new Set(),
  adding = [],
  saving = null,
  rev = 0,
  busy = false,
  onAddProduct,
  onLineChange,
  onRemoveLine,
  onLock,
  onDelete,
  onSetDraft,
  onConvert,
  onPrint,
  onBack,
}) {
  const currency = currencyOf(Business);
  const orders = Singlebill?.orders || [];
  const status = String(Singlebill.status || "").toLowerCase();
  const isDraft = status === "draft";
  const isPending = status === "pending";
  const isDeclined = status === "declined";
  const isConverted = status === "converted";
  const standard = Business.subscriptionplan === "Standard";
  const vendor = Singlebill.Vendor || {};
  const lineSum = orders.reduce((s, l) => s + (Number(l.total) || 0), 0);

  // the same rules as the buttons on the computer layout
  const canLock = Boolean(user.raiseLpo) && isDraft;
  const canDelete = Boolean(user.raiseLpo || user.isAdmin) && isDraft && Singlebill.merchantRequest?.origin !== "merchant";
  const canSetDraft = Boolean(user.allowInternalTransfers) && (isPending || isDeclined);
  const canConvert =
    Boolean(user.allowInternalTransfers) && isPending && Singlebill.merchantRequest?.state !== "awaiting_merchant";
  const canPrint = !isDraft;
  const canAdd = isDraft;
  const canRemove = Boolean(user.raiseInvoice) && isDraft;

  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const [activity, setActivity] = useState(false);

  const fromMore = (fn) => () => {
    setMore(false);
    fn();
  };

  const main = canLock
    ? { label: "Lock Request", icon: KeyRound, run: onLock, variant: "primary" }
    : canConvert
      ? { label: "Convert to Purchase", icon: ClipboardList, run: onConvert, variant: "success" }
      : canPrint
        ? { label: "Print", icon: Printer, run: onPrint, variant: "outline" }
        : null;

  return (
    <PhoneRoot>
      {/* Header */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={Singlebill.status} />
          <span className="text-xs text-sp-muted">Purchase request</span>
        </div>
        <div className="space-y-1.5 text-sm">
          <p className="break-words text-base font-semibold">{vendor.Name?.toUpperCase() || "—"}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {vendor.vendor_tel && (
              <a href={`tel:${vendor.vendor_tel}`} className="inline-flex items-center gap-1.5 text-sp-info">
                <Phone className="h-4 w-4" /> {vendor.vendor_tel}
              </a>
            )}
            {vendor.email && (
              <a href={`mailto:${vendor.email}`} className="inline-flex min-w-0 items-center gap-1.5 text-sp-info">
                <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{vendor.email}</span>
              </a>
            )}
          </div>
        </div>
        <div className="space-y-1 border-t border-sp-line pt-3 text-sm">
          <p className="break-all font-semibold">
            {Singlebill.status} / {Singlebill.billReferenceNo}
          </p>
          <p className="text-sp-muted">Deliver to: {Singlebill.WHID?.WHName?.toUpperCase() || "—"}</p>
          <p className="text-sp-muted">
            Date: {Singlebill.RequestDate ? <When iso={Singlebill.RequestDate} dateOnly /> : "—"}
          </p>
        </div>
      </Card>

      {merchantPanel}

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
            <p className="text-sm text-sp-muted">{isDraft ? "No products yet." : "No products on this request."}</p>
            {canAdd && (
              <Button className="mt-3" onClick={() => setPicker(true)}>
                <Plus className="h-5 w-5" /> Add a product
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-sp-line">
            {orders.map((line) => {
              const removing = saving === line._id;
              const item = line.item || {};
              return (
                <LineCard
                  key={line._id}
                  image={item.image}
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
                        key={`q-${rev}`}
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
                        key={`p-${rev}`}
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
                </LineCard>
              );
            })}
            <AddingRows adding={adding} />
          </ul>
        )}
      </Card>

      {/* Totals */}
      <Card className="divide-y divide-sp-line">
        <TotalLine label="Subtotal" value={money2(Singlebill.subTotal || lineSum, currency)} />
        <div className="space-y-1.5 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Remark</span>
          {isDraft ? (
            <Textarea
              key={`remarks:${Singlebill.Remarks || ""}:${rev}`}
              defaultValue={Singlebill.Remarks || ""}
              disabled={saving === "Remarks"}
              onBlur={(e) => onLineChange(e.target.value.trim(), "", "Remarks")}
              aria-label="Remark"
            />
          ) : (
            <p className="text-sm">{Singlebill.Remarks || "—"}</p>
          )}
        </div>
        <TotalLine label="Grand total" value={money2(Singlebill.grandTotal, currency)} strong />
        {isConverted && <p className="px-4 py-3 text-sm text-sp-muted">Converted to a purchase order.</p>}
        <p className="px-4 py-3 text-sm italic text-sp-muted">{totalWords}</p>
      </Card>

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
          key: p._id,
          code: p.ACDcode || p.ADCcode,
          name: p.productName,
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
          {canLock && <BusyRow busy={busy} onClick={fromMore(onLock)} icon={KeyRound} title="Lock Request" />}
          {canConvert && <BusyRow busy={busy} onClick={fromMore(onConvert)} icon={ClipboardList} title="Convert to Purchase" />}
          {canSetDraft && <BusyRow busy={busy} onClick={fromMore(onSetDraft)} icon={Pencil} title="Set to Draft" />}
          {canPrint && <BusyRow busy={busy} onClick={fromMore(onPrint)} icon={Printer} title="Print" meta="Goods in transit PDF" />}
          <Row
            onClick={fromMore(() => setActivity(true))}
            leading={<History className="h-5 w-5 text-sp-muted" />}
            title="Activity"
          />
          <Row onClick={fromMore(onBack)} leading={<ArrowLeft className="h-5 w-5 text-sp-muted" />} title="Go back" />
        </Card>
        {canDelete && (
          <Button variant="danger" className="w-full" onClick={fromMore(onDelete)} disabled={busy}>
            {saving === "delete" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />} Delete
            this draft
          </Button>
        )}
        {busy && canDelete && <p className="text-center text-xs text-sp-muted">{WAIT}</p>}
      </Sheet>

      <ActivitySheet open={activity} onClose={() => setActivity(false)} logs={Singlebill.ActivityLog} />
    </PhoneRoot>
  );
}
