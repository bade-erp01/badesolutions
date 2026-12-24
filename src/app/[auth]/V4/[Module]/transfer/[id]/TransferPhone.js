"use client";

// The transfer page on phones: the Sales Portal's phone design, as on the sales draft page (cards,
// a cases stepper, a product sheet, a bottom bar above the ERP tab bar and a "More" sheet). Larger
// screens keep the page's own layout. Every action calls the page's own handlers, so the checks,
// confirmations, API calls and permissions are the same as on a computer. Cases save in the
// background (a spinner on the line); while anything is saving, every action is off.

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  History,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  Trash2,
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

export default function TransferPhone({
  auth,
  user,
  Business,
  Singlebill,
  products,
  totalWords,
  savingLines = new Set(),
  adding = [],
  busy = false,
  onAddProduct,
  onLineChange,
  onRemoveLine,
  onLock,
  onSetDraft,
  onApprove,
  onPost,
  onDecline,
  onDelete,
  onPrint,
  onBack,
}) {
  const currency = currencyOf(Business);
  const orders = Singlebill?.orders || [];
  const status = String(Singlebill?.status || "").toLowerCase();
  const isDraft = status === "draft";
  const standard = Business.subscriptionplan === "Standard";
  // the shipping fee and remark boxes check the exact word, as on the computer layout
  const editTotals = Singlebill.status === "Draft";

  // the same rules as the buttons on the computer layout
  const canLock = Boolean(user.raiseLpo) && isDraft;
  const canDelete = Boolean(user.raiseLpo) && isDraft;
  const canSetDraft = Boolean(user.allowInternalTransfers) && status === "pending";
  const canApprove = Boolean(user.allowInternalTransfers) && status === "pending";
  const canPost = Boolean(user.allowInternalTransfers) && status === "approved";
  const canDecline = canPost;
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
    : canApprove
      ? { label: "1st Approval", icon: BadgeCheck, run: onApprove, variant: "success" }
      : canPost
        ? { label: "Update Inventory", icon: ArrowUpRight, run: onPost, variant: "success" }
        : canPrint
          ? { label: "Print", icon: Printer, run: onPrint, variant: "outline" }
          : null;

  return (
    <PhoneRoot>
      {/* Header */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={Singlebill.status} />
          <span className="text-xs text-sp-muted">Transfer</span>
        </div>
        <p className="break-all text-base font-semibold">{Singlebill.billReferenceNo}</p>
        <div className="flex items-center gap-2 text-sm">
          <div className="min-w-0 flex-1 rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">Source</p>
            <p className="break-words font-medium">{Singlebill.from?.WHName || "—"}</p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-sp-muted" />
          <div className="min-w-0 flex-1 rounded-xl bg-sp-bg px-3 py-2">
            <p className="text-xs text-sp-muted">Destination</p>
            <p className="break-words font-medium">{Singlebill.to?.WHName?.toUpperCase() || "—"}</p>
          </div>
        </div>
        <p className="border-t border-sp-line pt-3 text-sm text-sp-muted">
          Date: <When iso={Singlebill.transferedDate} dateOnly />
        </p>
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
              const item = line.item || {};
              const meta = [item.ADCcode || item.ACDcode, line.Status && `trace ${line.Status}`].filter(Boolean).join(" · ");
              return (
                <LineCard
                  key={line._id}
                  image={item.image || item.QrCode}
                  name={item.Name}
                  href={`/${auth}/V4/product/product/${item._id}`}
                  meta={meta}
                  price={line.buyingPrice}
                  total={line.total}
                  currency={currency}
                  saving={savingLines.has(String(line._id))}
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
                        emptyIgnored
                        onSave={(v) => onLineChange(v, line._id, "Qty")}
                      />
                    ) : (
                      <ReadOnly label="Cases" value={line.Qty || 0} />
                    )}
                    <ReadOnly label="Pieces" value={standard ? line.pcs || 0 : 0} />
                  </div>
                  <div className="flex items-end gap-2">
                    <ReadOnly label="Batch no." value={line.BatchNo || "N/A"} />
                    <ReadOnly label="Expiry" value={line.ExpDate || "N/A"} />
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
        <TotalLine label="Subtotal" value={money2(Singlebill.subTotal, currency)} />
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Shipping &amp; offloading</span>
          {editTotals ? (
            <Input
              key={`ship-${Singlebill.shippingFee || 0}`}
              type="number"
              inputMode="decimal"
              min={0}
              defaultValue={Singlebill.shippingFee || 0}
              onBlur={(e) => {
                const val = parseFloat(e.target.value);
                onLineChange(isNaN(val) || val < 0 ? 0 : val, "", "ShipingFee");
              }}
              className="!h-10 w-32 text-right"
              aria-label="Shipping and offloading"
            />
          ) : (
            <span className="tabular-nums">{money2(Singlebill.shippingFee, currency)}</span>
          )}
        </div>
        <div className="space-y-1.5 px-4 py-3 text-[15px]">
          <span className="text-sp-muted">Remark</span>
          {editTotals ? (
            <Textarea
              key={`remarks-${Singlebill.Remarks || ""}`}
              defaultValue={Singlebill.Remarks || ""}
              onBlur={(e) => onLineChange(e.target.value.trim(), "", "Remarks")}
              aria-label="Remark"
            />
          ) : (
            <p className="text-sm">{Singlebill.Remarks || "—"}</p>
          )}
        </div>
        <TotalLine label="Grand total" value={money2(Singlebill.grandTotal, currency)} strong />
        <p className="px-4 py-3 text-sm italic text-sp-muted">{totalWords}</p>
      </Card>

      <Alert kind="bad">
        <AlertTriangle className="mr-1.5 inline h-4 w-4" /> Please verify all entries. Once this transfer is
        processed, it is irreversible.
      </Alert>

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
          name: p.productName || p.Name,
          meta: `C: ${p.currentQty ?? 0}, P: ${p.pcs ?? 0}`,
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
          {canLock && <BusyRow busy={busy} onClick={fromMore(onLock)} icon={KeyRound} title="Lock Request" meta="Process this draft to order" />}
          {canApprove && <BusyRow busy={busy} onClick={fromMore(onApprove)} icon={BadgeCheck} title="1st Approval" />}
          {canSetDraft && <BusyRow busy={busy} onClick={fromMore(onSetDraft)} icon={Pencil} title="Set to Draft" />}
          {canPost && <BusyRow busy={busy} onClick={fromMore(onPost)} icon={ArrowUpRight} title="Update Inventory" />}
          {canPrint && <BusyRow busy={busy} onClick={fromMore(onPrint)} icon={Printer} title="Print" meta="Transfer PDF" />}
          <Row
            onClick={fromMore(() => setActivity(true))}
            leading={<History className="h-5 w-5 text-sp-muted" />}
            title="Activity"
          />
          <Row onClick={fromMore(onBack)} leading={<ArrowLeft className="h-5 w-5 text-sp-muted" />} title="Go back" />
        </Card>
        {canDecline && (
          <Button variant="danger" className="w-full" onClick={fromMore(onDecline)} disabled={busy}>
            <Ban className="h-5 w-5" /> Decline Transfer
          </Button>
        )}
        {canDelete && (
          <Button variant="danger" className="w-full" onClick={fromMore(onDelete)} disabled={busy}>
            <Trash2 className="h-5 w-5" /> Delete this draft
          </Button>
        )}
        {busy && (canDecline || canDelete) && <p className="text-center text-xs text-sp-muted">{WAIT}</p>}
      </Sheet>

      <ActivitySheet open={activity} onClose={() => setActivity(false)} logs={Singlebill.ActivityLog} />
    </PhoneRoot>
  );
}
