"use client";

// "How to use this page" on every accounting screen: opens that screen's PDF guide (what it is for, how to
// use it, a worked example, where it shows in the reports). The guides are written in
// docs/guides/accounting/*.md and built by scripts/build-accounting-guides.mjs.

import { usePathname } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

// a part of the address → its guide. The LAST part that matches wins, so a single vendor payment or
// payslip has its page's guide.
const GUIDES = {
  accounting: "overview",
  Equity: "equity",
  Receivables: "accounts-receivable",
  Payables: "accounts-payable",
  vendorsPayment: "vendor-payment",
  BalanceSheet: "balance-sheet",
  "P&L": "income-statement",
  "cash-flow-statement": "cash-flow-statement",
  "Chart-Of-Accounts": "chart-of-accounts",
  "Journal-Entries": "journal-entries",
  "Bank-Accounts": "bank-accounts",
  "Books-Cutover": "books-cutover",
  PayRoll: "payroll",
  Payroll: "payroll", // the HR app's Payroll
  "Tax-Report": "tax-report",
  "Credit-Risk": "credit-risk",
  "Inventory-Costing": "inventory-costing",
  "credit-note": "customer-credit-notes",
  "debit-note": "customer-debit-notes",
  "Vendor-CreditNote": "vendor-credit-notes",
  "Vendor-DebitNote": "vendor-debit-notes",
};

const plain = (part) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

export function guideFor(pathname) {
  const part = String(pathname || "").split("/").map(plain).reverse().find((p) => Object.hasOwn(GUIDES, p));
  return part ? GUIDES[part] : null;
}

export default function PageGuide() {
  const guide = guideFor(usePathname());
  if (!guide) return null;
  return (
    <div className="flex justify-end px-3 py-2 sm:px-6 print:hidden">
      <Button asChild variant="outline" size="sm">
        <a href={`/guides/accounting/${guide}-instructions.pdf`} target="_blank" rel="noopener">
          <BookOpen className="h-4 w-4" />
          {guide === "overview" ? "How accounting works (PDF)" : "How to use this page (PDF)"}
        </a>
      </Button>
    </div>
  );
}
