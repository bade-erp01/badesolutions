# Bank Account
> In one sentence | This page shows each bank and cash account, its balance in BADE, and every movement in and out.

![The Bank Account page](bank-accounts.png)

## Why it matters
BADE's balance is what the business **recorded**. The bank's statement is what really **happened**. When they agree, you can trust the reports. When they don't, something is missing.

**Who can use it:** accountants, the CFO and administrators. Only the CFO and administrators can adjust a balance to the statement.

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
Do this at least once a month, and every week if you can.
1. Get the bank's statement up to a date.
2. Compare the closing balance with BADE. If equal, you are done.
3. If not, tick off each line on both sides. Look for: payments still **pending** in BADE, bank charges never entered, customer transfers never recorded, and anything entered twice.
4. Record or post what is missing.
5. Only for what is left, click **Adjust to statement**. Type the statement balance and date, choose a reason, and explain.

| Reason | Where the difference goes |
|---|---|
| Bank charges | Bank Charges, a cost |
| Interest received | Other Income |
| Balance from before BADE or earlier records | Opening Balance Equity |
| Unexplained, to be investigated | Suspense. Find the cause and clear it |

**Don't put a large unknown difference in Bank charges.** It would show as a cost and make your profit wrong. Use "Unexplained" until you know.

## Example
BADE shows ₦1,250,000 and the bank ₦1,245,500. You find ₦4,500 of charges never entered. Adjust with the reason "Bank charges". Now both say ₦1,245,500, and ₦4,500 is a cost on the Income Statement.

## Where it shows in BADE
| Report | What changes |
|---|---|
| Balance Sheet | Bank, under current assets |
| Cash Flow Statement | Every real movement. Transfers between your own accounts are left out |
| Income Statement | Only bank charges and interest |

> Explain it to someone else | "The bank's statement is the truth and BADE is our diary. Once a month we make sure the diary matches."
