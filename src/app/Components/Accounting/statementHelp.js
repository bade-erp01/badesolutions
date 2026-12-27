// What each account and line means on the chart of accounts, trial balance, balance sheet and cash
// flow statement, shown on hover with <Head> (Components/Reports/IncomeStatementHead.js).
// Each entry: { what, how, sum, sumLabel }. The wording follows the backend's lib/accounting
// (chartView, trialBalance, balanceSheet, cashFlow) and middleware/helpers.js DEFAULT_ACCOUNTS: change both together.

const n = (v) => Number(v) || 0;
const same = (a, b) => Math.abs(n(a) - n(b)) < 0.01;
const money = (v) => `${n(v) < 0 ? "−" : ""}₦${Math.abs(n(v)).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// name in lower case → [what it is, what moves it]
const ACCOUNTS = {
  cash: ["Money held as notes and coins.", "Up when cash comes in, down when it is paid out."],
  bank: ["Money in the business's bank accounts that don't have a ledger account of their own.", "Up when customers pay or money comes in, down when vendors, staff or expenses are paid."],
  "petty cash": ["A small amount of cash kept for minor costs.", "Up when it is topped up, down when it is spent."],
  "accounts receivable": ["What customers owe the business.", "Up when an invoice is posted, down when a customer pays or returns goods."],
  inventory: ["The value of goods held for sale, at cost.", "Set to the closing stock at each month-end close. With live inventory costing it moves every day as goods come in and go out."],
  "work in progress": ["Materials already used on goods still being made.", "Up when materials go into production, down when finished goods come out."],
  "input vat": ["VAT that vendors charged the business.", "Up with the VAT on purchases. It is taken off the VAT the business has to pay."],
  "staff advances": ["Money lent to staff (IOUs).", "Down when it is taken out of their pay."],
  "property, plant and equipment": ["Things kept for years to run the business, such as vehicles, furniture and machines, at what they cost.", "Up when an asset is added, down when it is sold or written off."],
  "accumulated depreciation": ["How much of the assets' cost has been used up so far. It is taken off their value.", "Grows with each depreciation entry. Cleared for an asset when it is sold or written off."],
  "accounts payable": ["What the business owes its vendors.", "Up when goods are received, down when a vendor is paid or goods go back."],
  "pay roll": ["Amounts kept back from salaries, such as PAYE, that the business still has to pay over.", "Up when a payroll is paid with deductions, down when the money is paid over."],
  "pension payable": ["Pension kept back from salaries and still to be paid over.", "Up when a payroll is paid, down when the pension is paid over."],
  "unpaid salaries": ["Salaries whose bank transfer failed, still owed to staff.", "Up when a salary transfer fails, down when it is sent again."],
  "tax payable": ["VAT charged to customers and owed to the tax authority.", "Up with the VAT on invoices, down with returns and when VAT is paid over."],
  "income tax payable": ["Income tax set aside on profit and not yet paid.", "Up with the month-end tax provision, down when the tax is paid."],
  "withholding tax payable": ["Tax kept back from dividends and owed to the tax authority.", "Up when a dividend is posted with withholding tax, down when it is paid over."],
  "deferred revenue": ["Money billed for something not yet delivered or earned.", "Up when it is billed ahead, down as it is delivered or each month is earned."],
  "loyalty points owed": ["The value of loyalty points customers can still spend.", "Up when points are earned, down when they are used."],
  "loyalty points given": ["The value of loyalty points given to customers. It reduces revenue.", "Grows as points are earned, falls when they are taken back."],
  suspense: ["Bank differences nobody has explained yet.", "It should go back to zero once each difference is explained."],
  "owner equity": ["Money the owners put into the business.", "Up with each owners' capital entry posted on the Equity page."],
  "share capital": ["Money received for shares in the company.", "Up with each share capital entry posted on the Equity page."],
  "additional capital": ["Extra money the owners put in after the first capital.", "Up with each additional capital entry posted on the Equity page."],
  reserves: ["Money set aside from the owners' share.", "Older entries only. New ones go to Additional Capital."],
  "retained earnings": ["Profit from before the business joined BADE, or entered by hand.", "Moved by retained earnings and past-loss entries on the Equity page. Profit made in BADE shows on its own line in the reports."],
  drawings: ["Money the owners took out for themselves. It reduces equity.", "Grows with each drawings entry posted on the Equity page."],
  dividends: ["Profit shared out to shareholders. It reduces equity.", "Grows with each dividend posted on the Equity page."],
  "opening balance equity": ["The other side of what the business already had when it joined BADE, such as stock, assets and bank balances.", "Moves only when opening figures are entered."],
  "sales revenue": ["Sales to customers, without VAT.", "Up when an invoice or till sale is posted."],
  "sales returns & allowances": ["Goods customers brought back. It reduces revenue.", "Grows when a return is posted."],
  "sales discounts": ["Discounts given on invoices. It reduces revenue.", "Grows with each discounted invoice, falls with returns."],
  "sales promotions": ["Price-list and online-store promotions given. It reduces revenue.", "Grows with each invoice that has a promotion, falls with returns."],
  "other income": ["Money earned outside normal sales.", "Up with each other income entry."],
  "operating expense": ["Day-to-day costs whose category is Direct.", "Up when a direct expense is approved."],
  "indirect expense": ["Day-to-day costs whose category is Indirect.", "Up when an indirect expense is approved."],
  "cost of goods sold": ["What the goods sold cost the business.", "Posted at each month-end close: opening stock + purchases − closing stock. With live inventory costing, posted every day."],
  purchase: ["Goods bought for sale and not yet moved to cost of goods sold.", "Up when goods are received. The month-end close clears it into Inventory and Cost of Goods Sold."],
  "depreciation expense": ["The part of the assets' cost used up in the period.", "Up with each depreciation entry."],
  "loss on disposal of assets": ["What was lost when assets were sold or written off for less than their book value.", "Up when an asset leaves at a loss."],
  "income tax expense": ["Income tax on the business's profit.", "Up with the month-end tax provision and any tax posted by hand."],
  "salaries and wages": ["Staff pay before deductions.", "Up when a payroll is paid."],
  "bank charges": ["Fees taken by banks and Paystack.", "Up with each fee recorded."],
  "delivery expense": ["What couriers charged to deliver orders.", "Up when a delivery is booked, down when it is cancelled."],
  "referral rewards": ["Rewards given to store customers for bringing in new ones.", "Up with each reward earned."],
  "inventory adjustment": ["Stock lost, damaged, expired or corrected, at cost.", "Moves with stock adjustments when live inventory costing is on."],
  "manufacturing scrap": ["Materials used in production that didn't end up in finished goods.", "Up when a production order is closed with materials left over."],
  "customer balance adjustments": ["Customer balances changed by hand.", "Moves by the difference each time someone corrects a customer's balance."],
  "vendor balance adjustments": ["Vendor balances changed by hand.", "Moves by the difference each time someone corrects a vendor's balance."],
  "customer advances (customers in credit)": ["Customers who have paid more than they owe. The business owes them goods or money.", "Added up from customers with a credit balance, and shown apart instead of lowering Accounts Receivable."],
  "retained earnings brought forward": ["Profit of earlier accounting years, in one line.", "Revenue less expenses of every year before this one."],
  "account no longer in the chart": ["Entries on an account that has been removed from the chart of accounts.", "Ask your accountant which account they belong to."],
  // balance sheet only
  "inventory — change since the last month-end close": ["How much the stock's value has changed since the last month-end close.", "The stock on hand now at cost, less the Inventory account."],
  "accounts receivable — customers in credit added back": ["Puts back what customers in credit took off Accounts Receivable, so it shows only what is owed to the business.", "The same amount shows under current liabilities as Customer advances."],
  "retained earnings (prior years)": ["Profit of earlier accounting years that stayed in the business.", "Revenue less expenses of every year before this one."],
  "profit for the year to date": ["What the business has made so far this accounting year. A minus means a loss.", "Revenue less expenses since the year began, including any change in stock since the last month-end close."],
};

const GROUPS = {
  Asset: ["What the business owns or is owed.", "Debits add to it, credits take away."],
  Liability: ["What the business owes to others.", "Credits add to it, debits take away."],
  Equity: ["The owners' share of the business.", "Credits add to it, debits take away."],
  Revenue: ["What the business earned.", "Credits add to it, debits take away."],
  Expense: ["What it cost to run the business.", "Debits add to it, credits take away."],
};

/** What an account is and what moves it: { what, how }. `a`: { name, group | type }. */
export function accountHelp(a) {
  const name = String(a?.name || "").trim().toLowerCase();
  const own = ACCOUNTS[name] || (name.startsWith("bank:") ? ["The money in this bank account.", "Up when money comes into it, down when money is paid from it."] : null);
  if (own) return { what: own[0], how: own[1] };
  const g = GROUPS[a?.group || a?.type];
  return g ? { what: `An account added for this business. ${g[0]}`, how: g[1] } : undefined;
}

export const groupTotalHelp = (g) => (GROUPS[g] ? { what: GROUPS[g][0], how: "The accounts above added up, less any marked Less." } : undefined);
export const groupHelp = (g) => (GROUPS[g] ? { what: GROUPS[g][0], how: `The accounts below added up. ${GROUPS[g][1]}` } : undefined);

/** An account's balance from its debits and credits, when they make up the balance on screen. */
function fromEntries(help, { group, debit, credit, balance }) {
  if (!help || debit === undefined || credit === undefined) return help;
  const debitSide = group === "Asset" || group === "Expense";
  if (!same(debitSide ? n(debit) - n(credit) : n(credit) - n(debit), balance)) return help;
  const [x, y, a, b] = debitSide ? [debit, credit, "debits", "credits"] : [credit, debit, "credits", "debits"];
  return { ...help, sumLabel: "Balance", sum: `${money(x)} ${a} − ${money(y)} ${b} = ${money(balance)}` };
}

/** Chart of accounts: `balance` as shown (a deduction is negative). */
export const chartHelp = (a, balance) => fromEntries(accountHelp(a), { group: a.group || a.type, debit: a.debit, credit: a.credit, balance });

const side = (v) => (same(v, 0) ? money(0) : `${money(Math.abs(n(v)))} ${n(v) > 0 ? "Dr" : "Cr"}`);
/** Trial balance row for a period (balances are debits − credits). */
export function trialHelp(x) {
  const help = accountHelp(x);
  if (!help || x.opening === undefined || !same(n(x.opening) + n(x.debit) - n(x.credit), x.closing)) return help;
  return { ...help, sumLabel: "This period", sum: `${side(x.opening)} at the start, ${money(x.debit)} debits, ${money(x.credit)} credits = ${side(x.closing)}` };
}

export const TRIAL_HEADS = {
  opening: { what: "What the account held when the period began.", how: "Every earlier entry added up. Dr is the debit side, Cr the credit side. Revenue and expenses start from zero each accounting year." },
  debits: { what: "Everything posted to the debit side in the period.", how: "Debits add to assets and expenses, and take away from liabilities, equity and revenue." },
  credits: { what: "Everything posted to the credit side in the period.", how: "Credits add to liabilities, equity and revenue, and take away from assets and expenses." },
  closingDebit: { what: "Accounts that end the period on the debit side.", how: "Opening balance + debits − credits, when the answer is on the debit side. Assets and expenses normally are." },
  closingCredit: { what: "Accounts that end the period on the credit side.", how: "Opening balance + debits − credits, when the answer is on the credit side. Liabilities, equity and revenue normally are." },
  dayDebit: { what: "Accounts on the debit side on this day.", how: "Debits less credits up to the day. Assets and expenses are normally here." },
  dayCredit: { what: "Accounts on the credit side on this day.", how: "Credits less debits up to the day. Liabilities, equity and revenue are normally here." },
  total: { what: "Every account added up.", how: "Total debits must equal total credits. If they don't, an entry has unequal sides." },
};

const SECTIONS = {
  currentAssets: ["Cash, and things that should become cash within a year.", "Bank and cash, stock, and what customers owe."],
  nonCurrentAssets: ["Things kept for years to run the business.", "What they cost, less their depreciation so far."],
  currentLiabilities: ["What has to be paid within a year.", "Vendors, taxes, amounts kept back from salaries, and customers who paid ahead."],
  nonCurrentLiabilities: ["What is paid back over more than a year.", "Loans and other long-term borrowing."],
  equity: ["The owners' share of the business.", "Capital put in + profit kept − drawings and dividends."],
};
/** Balance sheet: { sections, subtotals, totals } explanations for one position. */
export function balanceSheetHelp(bs) {
  const t = bs?.totals || {};
  const sections = Object.fromEntries(Object.entries(SECTIONS).map(([k, [what, how]]) => [k, { what, how }]));
  return {
    sections,
    subtotals: Object.fromEntries(Object.entries(SECTIONS).map(([k, [what]]) => [k, { what, how: "The lines above added up." }])),
    assets: { what: "Everything the business owns or is owed.", how: "Current assets + non-current assets.", sumLabel: "Now", sum: `${money(t.currentAssets)} + ${money(t.nonCurrentAssets)}` },
    liabilities: { what: "Everything the business owes to others.", how: "Current liabilities + non-current liabilities.", sumLabel: "Now", sum: `${money(t.currentLiabilities)} + ${money(t.nonCurrentLiabilities)}` },
    equityTotal: { what: "What would be left for the owners after every debt is paid.", how: "Capital + profit kept − drawings and dividends. When the books balance it equals assets − liabilities.", ...(same(n(t.assets) - n(t.liabilities), t.equity) ? { sumLabel: "Now", sum: `${money(t.assets)} − ${money(t.liabilities)}` } : {}) },
    both: { what: "Where the money for the assets came from.", how: "Total liabilities + equity. It must equal total assets.", sumLabel: "Now", sum: `${money(t.liabilities)} + ${money(t.equity)}` },
  };
}
/** A line of the balance sheet; `section` is where it is shown. */
export const balanceLineHelp = (r, section) => {
  const group = /Assets$/.test(section) ? "Asset" : /Liabilities$/.test(section) ? "Liability" : "Equity";
  return fromEntries(accountHelp({ name: r.name, group }), { group, debit: r.debit, credit: r.credit, balance: r.balance });
};

const CASH_LINES = {
  customers: ["Money received from customers, including the VAT they paid.", "Customer payments and cash sales, less refunds."],
  suppliers: ["Money paid to vendors for goods.", "Vendor payments and goods paid for directly. Equipment bought on credit and paid through a vendor is here too."],
  staff: ["Money paid to staff, and pension and other deductions paid over for them.", "Payrolls and other staff payments that left the bank or cash."],
  taxes: ["VAT and withholding tax paid to the tax authority.", "Payments posted to the VAT and withholding tax accounts."],
  otherOperating: ["Other everyday costs paid, less money that came back.", "Rent, transport, bank charges and every other expense that moved cash."],
  interestReceived: ["Interest the business was paid.", "Receipts posted to interest income accounts."],
  otherReceipts: ["Money earned outside normal sales.", "Receipts posted to the other income accounts."],
  interestPaid: ["Interest and finance charges paid on borrowing.", "Payments posted to interest and finance cost accounts."],
  incomeTax: ["Tax on profit actually paid.", "Payments posted to the income tax accounts. A provision isn't cash, so it isn't here."],
  assetPurchases: ["Money spent on vehicles, equipment and other things kept for years.", "Payments posted to non-current asset accounts."],
  assetSales: ["Money received for assets that were sold.", "Receipts posted to non-current asset accounts."],
  capital: ["Money the owners put in, less any given back.", "Cash posted to the capital accounts. Opening balances are left out."],
  drawings: ["Money the owners took out, and dividends paid to shareholders.", "Payments posted to Drawings and Dividends."],
  loansIn: ["Money borrowed.", "Receipts posted to loan accounts."],
  loansOut: ["Borrowed money paid back, without the interest.", "Payments posted to loan accounts."],
};
export const cashLineHelp = (key) => (CASH_LINES[key] ? { what: CASH_LINES[key][0], how: CASH_LINES[key][1] } : undefined);

const ADJUSTMENTS = {
  Depreciation: ["The assets' wear for the period. It lowers profit but no money left the business.", "The period's depreciation expense."],
  "Loss on disposal of assets": ["A loss on assets sold or written off. The money received, if any, is under investing.", "The period's loss on disposal."],
  "Other non-cash changes in non-current assets": ["Assets that changed value without cash moving, such as equipment bought on credit.", "The change in non-current assets, less depreciation, disposals and what was paid or received for assets."],
  "Accounts no longer in the chart": ["Entries on accounts that have been removed from the chart.", "Their movement in the period."],
};
export const adjustmentHelp = (label) => (ADJUSTMENTS[label] ? { what: ADJUSTMENTS[label][0], how: ADJUSTMENTS[label][1] } : undefined);

/** "Increase in Inventory" and the like. */
export function workingCapitalHelp(x) {
  const up = String(x.label).startsWith("Increase");
  const about = ACCOUNTS[String(x.account || "").trim().toLowerCase()];
  return {
    what: `${x.account} went ${up ? "up" : "down"} in the period, so cash is ${n(x.amount) < 0 ? "lower" : "higher"} than the profit shows.${about ? ` ${x.account}: ${about[0].charAt(0).toLowerCase()}${about[0].slice(1)}` : ""}`,
    how: "The account's balance at the end of the period less its balance at the start, leaving out opening balances brought in.",
  };
}

/** Cash flow statement: headings and totals. `d`: the statement from the server. */
export function cashFlowHelp(d) {
  const plus = (rows) => rows.map((v, i) => (i === 0 ? money(v) : `${n(v) < 0 ? "−" : "+"} ${money(Math.abs(n(v)))}`)).join(" ");
  const parts = [d.operating.total, d.investing.total, d.financing.total, ...(d.notFlows.openingBalances ? [d.notFlows.openingBalances] : []), ...(d.unclassified.amount ? [d.unclassified.amount] : [])];
  const adds = parts.reduce((s, v) => s + n(v), 0);
  return {
    operating: { what: "Cash from day-to-day trading.", how: "Customers, vendors, staff, taxes and other running costs. A healthy business is usually positive here." },
    investing: { what: "Cash spent on, or received for, things kept for years.", how: "Buying and selling vehicles, equipment and property. Often negative while a business grows." },
    financing: { what: "Cash between the business, its owners and its lenders.", how: "Capital, drawings, dividends and loans." },
    sectionTotal: { what: "What this part added to the business's cash. Brackets mean it took cash out.", how: "The lines above added up." },
    openingBalances: { what: "Bank and cash balances the business already had, brought into the books.", how: "Entries against Opening Balance Equity. No money moved, so it isn't an inflow." },
    unclassified: { what: "Cash that moved without BADE being able to tell what it was for.", how: "Cash entries with no matching other side. Ask your accountant." },
    netChange: { what: "How much the business's cash went up or down in the period.", how: `Operating + investing + financing${d.notFlows.openingBalances ? " + opening balances" : ""}${d.unclassified.amount ? " + not classified" : ""}.`, ...(same(adds, d.netChange) ? { sum: plus(parts) } : {}), sumLabel: "This period" },
    openingCash: { what: "Cash, petty cash and every bank account when the period began.", how: "Every earlier entry on those accounts added up." },
    closingCash: { what: "Cash, petty cash and every bank account when the period ended (today, for the current month).", how: "Cash at the start + net change in cash.", sum: plus([d.openingCash, d.netChange]), sumLabel: "This period" },
    netProfit: { what: "What the business earned in the period after its costs, whether or not the money has moved yet.", how: "Revenue less expenses posted in the period." },
    indirectTotal: { what: "The same operating cash, reached from the profit instead of from the payments.", how: "Net profit + costs that used no cash + changes in stock, debts and other everyday balances. It must equal the operating total in the statement." },
    difference: { what: "The two ways of working out operating cash don't agree.", how: "The figure above less the operating total in the statement. Usually an entry with unequal sides, or an equity or loan entry that moved no cash." },
    account: { what: "What this account held when the period began and ended.", how: "Its entries in the books added up to each date." },
  };
}
