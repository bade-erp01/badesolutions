# Accounting in BADE: start here
> In one sentence | Accounting shows what the business owns, what it owes, and whether it is making a profit. BADE writes most of it for you while people sell, buy and pay.

![The Accounting menu](overview.png)

## How it works
Every time something happens to money or goods, BADE writes it in the books by itself. You don't type these entries:

| When this happens in BADE | The books record |
|---|---|
| An invoice or POS sale is posted | A sale, the VAT on it, and money the customer owes (or cash received) |
| A customer payment is posted | More money in the bank, less owed by the customer |
| Goods from a vendor are received | A purchase, and money you owe the vendor |
| A vendor payment is posted | Less money in the bank, less owed to the vendor |
| An expense is paid | A cost, and less money in the bank |
| A payroll is paid | Salaries as a cost, and less money in the bank |
| A customer returns goods | The sale and its VAT are taken back |

The Accounting pages let you **read** the result, **check** it, and **enter** the few things BADE can't know by itself, such as money the owner puts in.

## The idea behind every entry: two sides
Every entry has two equal sides, called **debit** and **credit**. One side says where the value went, the other where it came from. If you pay ₦50,000 for fuel from the bank, fuel cost goes up by ₦50,000 (debit) and the bank goes down by ₦50,000 (credit). Because the two sides are always equal, the books can be checked: total debits must equal total credits.

You don't need to choose debits and credits anywhere except on the Journal Entries page.

| Kind of account | What it is | A debit makes it | A credit makes it |
|---|---|---|---|
| Asset | What the business owns: bank, stock, money customers owe | Bigger | Smaller |
| Liability | What the business owes: vendors, tax, salaries not paid | Smaller | Bigger |
| Equity | The owners' share | Smaller | Bigger |
| Revenue | What it earns | Smaller | Bigger |
| Expense | What it spends to run | Bigger | Smaller |

## Which page answers my question?
| Question | Page |
|---|---|
| Did we make a profit last month? | Income Statement |
| What do we own and owe today? | Balance Sheet |
| We made a profit, so where is the money? | Cash Flow Statement |
| Who owes us? | Accounts Receivable, Credit Risk |
| Whom do we owe? | Accounts Payable |
| How much is in each bank account? | Bank Account |
| How much VAT do we pay this month? | Tax Report |
| What did the owners put in or take out? | Equity |
| What makes up this figure? | Charts of Account |
| How do I correct the books? | Journal Entries |

## Who sees what
| Pages | Who can open them |
|---|---|
| Equity, Balance Sheet, Income Statement, Cash Flow Statement, Charts of Account | The CFO and administrators |
| Receivable, Payable, Bank Account, Journal Entries, Books Cut-over, Tax Report, Credit Risk | Accountants, the CFO and administrators |
| Pay Roll | HR managers and administrators |
| Inventory Costing | Accountants, the CFO and administrators, if the business has the add-on |

If a page is missing from the menu, the person doesn't have the role. An administrator can change roles in Settings, under Users & permissions.

## The month in BADE
From December 2026, an accounting month runs from the **2nd to the 1st of the next month**. (December 2026 itself starts on the 1st, so no day is missed.) VAT reports stay on calendar months.

Early on the **2nd**, BADE closes the month by itself: it charges depreciation, counts the stock, works out the income statement, locks the month, and saves the balance sheet.

**Locked** means nothing more can be dated in that month. If you find a mistake in a closed month, correct it with an entry dated today.

## A simple routine
1. **Every day:** post customer payments, vendor payments and expenses. Waiting entries change nothing until they are posted.
2. **Every week:** compare each bank account with the bank's own statement. Look at Accounts Receivable and Credit Risk.
3. **Before the 2nd:** finish receiving goods, posting returns and entering expenses. Look at Journal Entries, tab "Couldn't be posted", and clear it.
4. **On the 2nd or after:** read the Income Statement and Balance Sheet, check the Trial balance agrees, and file VAT.

> Explain it to someone else | "BADE does the bookkeeping as we work. These pages are the reports. If the report looks wrong, something was not entered, was entered twice, or is still waiting to be posted."
