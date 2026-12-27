# Accounts Payable
> In one sentence | This page shows what you owe your vendors (suppliers), and every entry that changed it.

![The Accounts Payable page](accounts-payable.png)

## Why it matters
When you receive goods and haven't paid, you owe the vendor. That is called a **payable**. Knowing the total helps you plan payments and keep good terms.

**Who can use it:** accountants, the CFO and administrators.

## Reading the page
| You see | Meaning |
|---|---|
| Current Payable | All vendor balances added together |
| Vendor Count | How many vendors you have |
| The strip of names | Each vendor's balance |
| Transactions | Purchases, payments and notes, with who entered them |
| Status: Pending | Entered, but nothing has moved yet |
| Status: Posted | In the books |
| Status: Reversed | It was undone |

## What the sign of a vendor's balance means
| Balance | Meaning |
|---|---|
| Positive, such as ₦500,000 | **You owe the vendor** ₦500,000 |
| Zero | Nobody owes anything |
| Negative, such as −₦100,000 | **The vendor owes you** ₦100,000 in goods or money |

A negative balance usually has one of these causes:
- You paid a deposit before the goods came. This is normal and clears when the goods are received in BADE.
- The goods came, but nobody received them in BADE. Receive the purchase order.
- A payment was posted twice. Reverse one.
- You returned goods, or got a rebate, after paying in full. Use it against the next purchase or ask for a refund.
- The opening balance was never entered, so payments for old debts look like overpayments. An administrator or the CFO can correct it on the vendor's page with **Change balance** and a reason.

"Current Payable" adds negatives too. If one vendor is +₦500,000 and another −₦100,000, it shows ₦400,000, although you still have ₦500,000 to pay.

## What raises and lowers what you owe
| Goes up | Goes down |
|---|---|
| Goods on a purchase order are received | A vendor payment is **posted** |
| A vendor debit note is approved | A vendor credit note is approved |
| | A rebate is posted on the Equity page |

## How to pay a vendor
1. Open the vendor's page and choose **Register Payment**.
2. Enter the reference, the bank account, the amount and the date.
3. The payment opens as **Pending**. Nothing has moved yet.
4. An accountant or administrator checks it and clicks **Post payment**.

## The transactions report
Open the menu button at the bottom right and choose **Generate Payable Transactions**. Filter by date, supplier or kind, then download it to Excel. **CR** is what raised your debt to the vendor, **DR** is what lowered it, and **BAL.** is the balance after the entry. Send it to a vendor when you need to agree balances.

## Where it shows in BADE
| Report | What changes |
|---|---|
| Balance Sheet | "Accounts Payable", under current liabilities |
| Income Statement | The goods bought, as part of cost of goods sold. **Paying** the vendor changes nothing here |
| Cash Flow Statement | "Payments to suppliers", when paid |
| Tax Report | VAT the vendor charged, if the order has VAT |

## Example
You receive goods for ₦500,000, then pay ₦600,000 because you want to order more.

| Step | Vendor balance | Bank |
|---|---|---|
| Goods received | ₦500,000 (you owe) | no change |
| Payment posted | −₦100,000 (they owe you) | − ₦600,000 |
| ₦100,000 more goods received | ₦0 | no change |

> Explain it to someone else | "A plus means we owe them. A minus means they are holding our money. Paying a supplier is not a new cost: the cost was counted when the goods came."
