# Tax Report (VAT)
> In one sentence | This page shows the VAT you charged customers, less VAT on returns and on your purchases, so you know what to pay the tax office each month.

![The Tax Report page](tax-report.png)

## Why it matters
VAT is not your money. You collect it from customers **for the government**. When you buy goods and the vendor charges you VAT, you can set that against it. You pay the difference.

**Who can use it:** accountants, the CFO and administrators.

This page covers VAT only. Tax on profit is on the Income Statement, and PAYE is in Pay Roll.

## Reading the figures
| Figure | Meaning |
|---|---|
| Sales excl. VAT | The value of your sales, without VAT |
| VAT on sales | VAT on every invoice and POS sale, whether or not the customer has paid |
| VAT reversed (returns) | VAT given back when goods were returned or invoices cancelled |
| Net VAT | VAT on sales, less VAT reversed |
| VAT on purchases | VAT your vendors charged you |
| **VAT to pay after purchases** | Net VAT less VAT on purchases. The figure to look at |

## How to use it each month
1. Choose the months under **From** and **To**, then click **Run**. Months here are calendar months.
2. Read the "thing(s) to check" box, if there is one.
3. Open **By month** for each month's figures, **By customer** for each customer and their TIN, and **Transactions** for each invoice.
4. Click **Excel** and send the file to your tax adviser.
5. File and pay on the tax office's own system. **BADE doesn't file or pay for you here.**
6. Come back, find the month under **Monthly filing**, and click **Mark filed**. Add the filing reference.

## Monthly filing
Each closed month is copied by BADE on the 2nd. This copy is called **captured**.

| Status | Meaning |
|---|---|
| Open month | Not finished yet |
| Not captured | Click **Capture** to save its figures |
| Captured | Saved. **Re-capture** updates it if something changed |
| Filed | You marked it as filed. It can't be overwritten |

If you see "+₦… since captured", something changed in that month after the copy was made. If the month was already filed, tell your tax adviser: the difference may need to go in the next return.

## Example
| | |
|---|---|
| Sales excluding VAT | ₦4,000,000 |
| VAT on sales at 7.5% | ₦300,000 |
| VAT on goods returned | − ₦15,000 |
| **Net VAT** | **₦285,000** |
| VAT on purchases | − ₦120,000 |
| **VAT to pay** | **₦165,000** |

## Where it shows in BADE
| Report | What changes |
|---|---|
| Balance Sheet | VAT collected is "Tax Payable", a liability. VAT on purchases is "Input VAT", an asset |
| Income Statement | Nothing. VAT is not income and not a cost |
| Cash Flow Statement | VAT collected is inside receipts from customers. VAT paid over is under taxes |

## Common problems
| You see | What to do |
|---|---|
| "Not in ledger" beside an invoice | The VAT is on the invoice but not in the books. Often an old invoice. Show your accountant |
| "Adjustment" lines | Entries made to Tax Payable outside sales and returns. Your accountant should know what each one is |
| You have paid the VAT and want it in the books | BADE has no button for this yet. Enter the payment as an expense, then ask your accountant to move it with a journal entry (debit Tax Payable, credit the expense account used). It will show here as an "adjustment", which lowers Net VAT in that month, so don't read it as less VAT on sales |
| VAT on purchases is missing | The VAT % was not entered on the purchase order, so there is nothing to claim |
| VAT is zero on a sale | The invoice was raised without VAT |

Which goods carry VAT, the rate, and the filing date are set by law and can change. Confirm them with your tax adviser.

> Explain it to someone else | "We collect VAT for the government like a tax collector. We hand over what we collected, less what we already paid our suppliers."
