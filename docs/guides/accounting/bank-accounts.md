# Bank Account
> In one sentence | This page shows each bank and cash account, its balance in BADE, and every movement in and out.

![The Bank Account page](bank-accounts.png)

## Why it matters
BADE's balance is what the business **recorded**. The bank's statement is what really **happened**. When they agree, you can trust the reports. When they don't, something is missing.

**Who can use it:** accountants, the CFO and administrators. Only the CFO and administrators can sign off a reconciliation or adjust a balance to the statement.

## What changes a balance
| Goes up | Goes down |
|---|---|
| Customer payments are posted | Vendor payments are posted |
| Owners put money in (Equity) | Expenses and salaries are paid |
| Transfers in | Transfers out |
| Paystack and POS sales | Drawings and dividends |

Nobody can type a new balance. Every change leaves a line on the account and an entry in the books.

## What you can do
**Add an account.** Click **New account**. Give its name, number and bank, then the opening balance as on the bank statement on that date. Use a minus for an overdraft. The opening balance is not income: it goes to Opening Balance Equity.

**Move money between your own accounts.** Click **Transfer**, choose from and to, the amount, date and the bank's reference. Each reference can be used once. BADE records the transfer; make the real one in your bank.

**Rename or switch off.** Click **Rename** to change the name, number or bank. Tick **Switched off** for an account you no longer use.

**See the movements.** Click an account to see its latest entries. The menu button there has a **bank statement** report to download.

## Reading an account's lines
| Column | Meaning |
|---|---|
| Desc | The reference and what it was for |
| Ref | The kind of line, see below |
| Dr | Money out |
| Cr | Money in |
| Bal. | The balance after the line |

| Code | Kind | Code | Kind |
|---|---|---|---|
| PMNT | Customer payment | TRNS | Transfer |
| VNB | Vendor payment | ADJ | Adjustment to the statement |
| EXP | Expense | RVSL | Something was reversed |
| EQT | Equity entry | CRN, DBN | Credit or debit note |

These columns follow the **bank's** way of writing, where Cr is money in. In the ledger, money into the bank is a debit. Both are right: the bank writes from its side, you write from yours.

## Checking against the bank statement
Do this at least once a month. Click **Reconcile** on the account.
1. Download the statement from your bank as **Excel or CSV**, and click **Upload a statement**. Check that the dates, money in and money out were read correctly. BADE refuses a file that doesn't add up.
2. BADE matches the lines it is sure of. Under **Left to do**, click **Match** on a suggestion, or tick lines and click **Find on BADE**.
3. Tick what only the bank has and click **Record**: bank charges, interest, a customer's payment, or unexplained. An expense, a vendor payment or a transfer is entered on its own page first; then click **Match again**.
4. Look at **Not yet at the bank**. A cheque will arrive later. Something that never arrives was entered wrongly, or twice.
5. When every line is dealt with and the difference is ₦0, the CFO clicks **Sign off**. Download the **PDF** for your auditor.

Uploading and matching never change a balance. Recording does, and **Undo** reverses it. The next statement must start where the last one ended.

**The first time,** a difference from before the statement may remain. The CFO settles it: to Opening Balance Equity if it is from before BADE, or to Suspense if nobody knows yet.

## Adjusting without a statement file
**Adjust to statement** changes the balance in one step, when you can't get a file. Type the statement balance and date, choose a reason, and explain.

| Reason | Where the difference goes |
|---|---|
| Bank charges | Bank Charges, a cost |
| Interest received | Other Income |
| Balance from before BADE or earlier records | Opening Balance Equity |
| Unexplained, to be investigated | Suspense. Find the cause and clear it |

**A large difference is not a bank charge.** It would show as a cost and make your profit wrong, so BADE refuses more than ₦1,000,000 there. Use "Unexplained" until you know.

## Example
BADE shows ₦1,250,000 and the bank ₦1,245,500. You upload the statement and ₦4,500 of charges are left. Record them as bank charges. Now both say ₦1,245,500, and ₦4,500 is a cost on the Income Statement.

## Where it shows in BADE
| Report | What changes |
|---|---|
| Balance Sheet | Bank, under current assets |
| Cash Flow Statement | Every real movement. Transfers between your own accounts are left out |
| Income Statement | Only bank charges and interest |

> Explain it to someone else | "The bank's statement is the truth and BADE is our diary. Once a month we make sure the diary matches."
