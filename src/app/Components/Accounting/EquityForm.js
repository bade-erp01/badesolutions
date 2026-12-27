"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import {
  ErrorMessage,
  SuccessToast,
} from "../../../../Functions/Mics";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Label } from "@/components/ui/label";

// what can be entered, and where each may come from (backend lib/accounting/equityJournal.js)
export const ENTRY_TYPES = [
  { value: "ownersCapital", label: "Owner's capital (sole trader, partnership)", from: ["bank", "opening"] },
  { value: "shareCapital", label: "Share capital (limited company)", from: ["bank", "opening"] },
  { value: "additionalCapital", label: "Additional capital (share premium)", from: ["bank", "opening"] },
  { value: "retainedEarnings", label: "Retained earnings from before BADE", from: ["opening"] },
  { value: "accumulatedLoss", label: "Accumulated loss from before BADE", from: ["opening"], note: "Enter the loss as a positive amount. It lowers retained earnings. No bank account changes." },
  { value: "OtherIncome", label: "Other income", from: ["bank", "supplier"] },
  { value: "drawings", label: "Drawings (sole trader, partnership)", from: ["bank"], out: true },
  { value: "dividends", label: "Dividends paid (limited company)", from: ["bank"], out: true },
];
const FROM = {
  bank: { label: "Paid into a bank account" },
  opening: { label: "Already in the opening balances", note: "Moves the amount out of Opening Balance Equity. No bank account changes." },
  supplier: { label: "Rebate or credit from a supplier", note: "This lowers what you owe the supplier. No bank account changes." },
};

const DIVIDEND_TAX = "10"; // %, the usual withholding tax on dividends
const naira = (n) => `₦${n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function EquityForm({
  EXPRESS_PRIVATE_URL,
  user,
  Accounts,
  VendorsList,
}) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState(""); // what the backend says about the entry just added

  const [formData, setFormData] = useState({
    amount: "",
    date: "",
    description: "",
    accountType: "",
    bank: "",
    vendor: "",
    receivedAs: "",
    whtRate: DIVIDEND_TAX,
  });

  const type = ENTRY_TYPES.find((t) => t.value === formData.accountType);
  // one possible source: nothing to choose
  const receivedAs = type?.from.length === 1 ? type.from[0] : formData.receivedAs;
  const needsBank = receivedAs === "bank";
  const needsVendor = receivedAs === "supplier";
  const isDividend = formData.accountType === "dividends";
  const withheld = Math.round(Number(formData.amount || 0) * Number(formData.whtRate || 0)) / 100;
  const note = type?.note || FROM[receivedAs]?.note;

  const handleSubmit = async () => {
    try {
      const {
        amount,
        date,
        description,
        accountType,
        bank,
        vendor,
      } = formData;

      if (
        !amount ||
        !date ||
        !description ||
        !accountType ||
        !receivedAs ||
        (needsBank && !bank) ||
        (needsVendor && !vendor) ||
        (isDividend && formData.whtRate === "")
      ) {
        return ErrorMessage("All fields are required");
      }

      setLoading(true);

      const response = await api.post("/api/Equity/journal", {
        accountType,
        amount: Number(amount),
        date,
        description,
        raisedBy: `${user.firstName} ${user.lastName}`,
        bank: needsBank ? bank : null,
        vendor: needsVendor ? vendor : null,
        receivedAs,
        ...(isDividend ? { whtRate: Number(formData.whtRate) } : {}),
      });

      const data = response.data || {};

      if (!response.ok) {
        throw new Error(
          data.error || response.error || "Failed to create entry"
        );
      }

      SuccessToast(data.message);
      setWarning(data.note || "");

      if (!data.note) setOpen(false);

      setFormData({
        amount: "",
        date: "",
        description: "",
        accountType: "",
        bank: "",
        vendor: "",
        receivedAs: "",
        whtRate: DIVIDEND_TAX,
      });

      router.refresh();
    } catch (error) {
      ErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setWarning(""); }}>
      <DialogTrigger asChild>
        <Button
          variant="default"
          className="
            flex items-center gap-3
            p-3 rounded-md
            transition
            text-xs
            w-full
          "
        >
          Register  Entry
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>
            New Entry
          </DialogTitle>
        </DialogHeader>

        {warning && (
          <p role="alert" className="rounded-md border border-amber-500 p-3 text-sm">The entry was added. {warning}</p>
        )}

        <div className="grid gap-4 py-4">
          <div>
            <Label>Amount</Label>
            <Input
              type="number"
              min="1"
              value={formData.amount}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  amount: e.target.value,
                }))
              }
              placeholder="Amount (₦)"
            />
          </div>

          <div>
            <Label>Date</Label>
            <Input
              type="date"
              value={formData.date}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  date: e.target.value,
                }))
              }
            />
          </div>

          <div>
            <Label>Description</Label>
            <Input
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Description"
            />
          </div>

          <div>
            <Label>Account Type</Label>

            <Select
              value={formData.accountType}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  accountType: value,
                  receivedAs: "",
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose account type" />
              </SelectTrigger>

              <SelectContent>
                {ENTRY_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {type?.from.length > 1 && (
          <div>
            <Label>{formData.accountType === "OtherIncome" ? "How was it received?" : "Where does it come from?"}</Label>

            <Select
              value={formData.receivedAs}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  receivedAs: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose one" />
              </SelectTrigger>

              <SelectContent>
                {type.from.map((from) => (
                  <SelectItem key={from} value={from}>
                    {FROM[from].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          )}

          {note && <p className="text-xs text-muted-foreground">{note}</p>}

          {isDividend && (
          <div>
            <Label htmlFor="whtRate">Withholding tax (%)</Label>
            <Input
              id="whtRate"
              type="number"
              min="0"
              max="99"
              value={formData.whtRate}
              onChange={(e) => setFormData((prev) => ({ ...prev, whtRate: e.target.value }))}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Enter the full dividend as the amount. {naira(withheld)} is kept back for the tax office and {naira(Number(formData.amount || 0) - withheld)} leaves the bank.
            </p>
          </div>
          )}

          {needsBank && (
          <div>
            <Label>{type?.out ? "Bank account it was paid from" : "Bank Account"}</Label>

            <Select
              value={formData.bank}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  bank: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose Bank" />
              </SelectTrigger>

              <SelectContent>
                {Accounts.map((account) => (
                  <SelectItem
                    key={account._id}
                    value={account._id}
                  >
                    {account.NAME}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          )}

          {needsVendor && (
          <div>
            <Label>Supplier</Label>

            <Select
              value={formData.vendor}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  vendor: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose supplier" />
              </SelectTrigger>

              <SelectContent>
                {VendorsList.map((vendor) => (
                  <SelectItem
                    key={vendor._id}
                    value={vendor._id}
                  >
                    {vendor.Name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => { setOpen(false); setWarning(""); }}
            disabled={loading}
          >
            Cancel
          </Button>

          <Button
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading
              ? "Creating Entry..."
              : "Create Entry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}