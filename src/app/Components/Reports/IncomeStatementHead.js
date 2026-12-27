"use client";

// The heads of the income statement (P&L), each with a tooltip saying what it is and how its
// value is worked out. The wording follows the backend's month-end close
// (lib/accounting/monthEndClose.js computeIncomeStatement): change both together.

import { useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { formatAmount } from "./IncomeStatementPdf";

const n = (v) => Number(v) || 0;

/**
 * { what, how, sum } per head for one month's statement. `sum` is the calculation with the
 * month's own figures (only where the figures on the statement make it up).
 * `method`: how the month's cost of goods sold was worked out (snapshot.meta).
 */
export function incomeStatementHelp({ totals = {}, meta = {}, currency = "₦", salesExVat, profitBeforeTax, hasExpenseLines = false }) {
  const t = totals;
  const m = (v) => formatAmount(v, currency);
  const live = meta?.method === "perpetual-fifo"; // live inventory costing
  const baseline = Boolean(meta?.baseline); // first month: no opening stock was saved before it
  const deferred = n(t.revenueDeferred);
  const provision = n(t.incomeTaxProvision);
  // income tax posted by hand is taken out before "profit before tax" is saved; only the
  // provision comes after it (statements saved before the provision existed have neither)
  const postedTax = t.profitBeforeTax !== undefined ? Math.round((n(t.taxes) - provision) * 100) / 100 : 0;

  return {
    sales: {
      what: "Everything invoiced in the month at the full price, before promos, discounts and returns, and without VAT. Invoices posted before promos and discounts had their own lines count at the price charged.",
      how: "Sales posted to the sales accounts, less the VAT charged on them.",
      sum: t.grossSales !== undefined ? `${m(t.grossSales)} − ${m(t.vatOnSales)} VAT` : null,
    },
    promotions: {
      what: "Price-list promos and online-store promotions given on the month's invoices.",
      how: "Posted to Sales Promotions, less the share on goods returned.",
    },
    discounts: {
      what: "Discounts given on the month's invoices.",
      how: "Posted to Sales Discounts, less the share on goods returned.",
    },
    returns: {
      what: "The value of goods customers brought back in the month.",
      how: "Full and partial returns posted in the month, without their VAT.",
    },
    deferred: {
      what: "Orders invoiced but not yet with the customer when the month ended.",
      how: "Orders out for delivery and not confirmed delivered by the last day, without VAT. They count as revenue once they are delivered.",
    },
    revenue: {
      what: "What the business earned from sales in the month.",
      how: `Sales (excluding VAT)${n(t.salesPromotions) ? " − promotions" : ""}${n(t.salesDiscounts) ? " − discounts" : ""} − returns${deferred > 0 ? " − orders not yet delivered" : ""}.`,
      sum: `${m(salesExVat)}${n(t.salesPromotions) ? ` − ${m(t.salesPromotions)}` : ""}${n(t.salesDiscounts) ? ` − ${m(t.salesDiscounts)}` : ""} − ${m(t.salesReturns)}${deferred > 0 ? ` − ${m(deferred)}` : ""}`,
    },
    cogs: {
      what: "What the goods you sold in the month cost you. Click the amount to see how it is made up.",
      how: live
        ? "The cost of each item as it left stock (oldest stock first), plus differences between vendor bills and stock cost, less the cost of orders not yet delivered."
        : baseline
          ? "This is the first month closed, so there was no opening stock to start from. It is the buying cost of the goods on the month's invoices."
          : "Opening inventory + net purchases − closing inventory.",
      sum: live || baseline ? null : `${m(t.OpeningInvntry)} + ${m(t.netPurchase)} − ${m(t.closingInvntry)}`,
    },
    opening: {
      what: "The value of the stock you had when the month started.",
      how: baseline
        ? "Worked back for the first month closed: closing inventory + cost of goods sold − net purchases."
        : "The closing inventory saved for the month before.",
    },
    purchases: {
      what: "Goods bought for sale in the month.",
      how: "Purchases posted to the Purchase account, less any reversed or sent back to vendors.",
    },
    available: {
      what: "All the goods you could have sold in the month.",
      how: "Opening inventory + net purchases.",
      sum: `${m(t.OpeningInvntry)} + ${m(t.netPurchase)}`,
    },
    closing: {
      what: "The value of the stock left when the month ended.",
      how: live
        ? "The cost of the stock on hand on the last day (oldest stock sold first), plus goods still awaiting delivery."
        : "The stock counted at the month end × each product's buying price, plus goods still awaiting delivery.",
    },
    undelivered: {
      what: "Goods sold but not yet with the customer at the month end.",
      how: "Their cost. They stay in closing inventory until they are delivered.",
    },
    transit: {
      what: "Goods ordered from vendors that have not been received.",
      how: "The total of pending purchase orders expected in the month. For information only: it is not part of the cost of goods sold.",
    },
    gross: {
      what: "What is left from sales after paying for the goods sold.",
      how: "Revenue (A) − cost of goods sold (B).",
      sum: `${m(t.revenue)} − ${m(t.COGS)}`,
    },
    opex: {
      what: `The cost of running the business, such as salaries, rent, transport and depreciation.${hasExpenseLines ? " Click the amount to see each account and its share of the total." : ""}`,
      how: "Everything posted to the expense accounts in the month, less reversals. Purchases, finance costs, income tax and VAT are left out.",
    },
    ebit: {
      what: "The profit from normal trading, before other income, finance costs and tax.",
      how: "Gross profit (C) − operating expenses (D).",
      sum: `${m(t.grossProfit)} − ${m(t.operatingExpenses)}`,
    },
    otherIncome: {
      what: "Money earned outside normal sales, such as interest received or a gain on selling an asset.",
      how: "Everything posted to the other income accounts in the month.",
    },
    finance: {
      what: "The cost of borrowing.",
      how: "Loan interest, bank interest and finance charges posted in the month.",
    },
    pbt: {
      what: "The profit before income tax is taken out.",
      how: `Operating profit (E) + other income (F) − finance costs (G)${postedTax ? ", less income tax already posted in the month" : ""}.`,
      sum: `${m(t.ebit)} + ${m(t.otherIncome)} − ${m(t.interest)}${postedTax ? ` − ${m(postedTax)} tax posted` : ""}`,
    },
    tax: {
      what: "The tax on the business's profit for the month.",
      how: "Income tax posted in the month, plus the month-end provision: your income tax rate × the year's profit before tax so far, less what earlier months already provided. A rate of 0% means no provision.",
      sum: provision && postedTax ? `${m(postedTax)} posted + ${m(provision)} provision` : null,
    },
    net: {
      what: "What the business made in the month after every cost and tax. It is added to retained earnings. A minus means a loss.",
      how: postedTax
        ? "Profit before tax − the month-end tax provision. The tax posted in the month is already out of profit before tax."
        : "Profit before tax − income tax (H).",
      sum: `${m(profitBeforeTax)} − ${m(postedTax ? provision : t.taxes)}`,
    },
  };
}

/**
 * A head with its explanation on hover, keyboard focus or (on phones) a tap. `tap={false}`: a press does what
 * is around it instead (a table row that opens). help.sumLabel names the figures ("This month").
 */
export function Head({ help, children, className, tap = true }) {
  const [open, setOpen] = useState(false);
  if (!help) return children;
  // Radix closes a tooltip on press; here a press shows it, so phones can read it too
  const show = (e) => {
    e.preventDefault();
    setOpen(tap);
  };
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        onPointerDown={(e) => e.preventDefault()}
        onClick={show}
        className={cn("cursor-help whitespace-normal text-left underline sm:whitespace-nowrap decoration-dotted decoration-muted-foreground/60 underline-offset-4", className)}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top" align="start" sideOffset={6} collisionPadding={12} className="max-w-xs space-y-1.5 text-left text-wrap sm:max-w-sm">
        <p>{help.what}</p>
        <p>
          <span className="font-semibold">How it&apos;s worked out: </span>
          {help.how}
        </p>
        {help.sum && <p className="tabular-nums">{help.sumLabel || "This month"}: {help.sum}</p>}
      </TooltipContent>
    </Tooltip>
  );
}
