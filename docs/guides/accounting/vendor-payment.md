# Vendor payment
> In one sentence | This page shows one payment to a vendor, and lets an accountant or administrator post, delete or reverse it.

![A vendor payment](vendor-payment.png)

## Why there are two steps
Registering a payment is a **request**: "we plan to pay this vendor". Posting is the **confirmation**: "the money has gone". Between the two, somebody checks it. This protects the bank account from mistakes.

**Who can use it:** staff allowed to pay vendors, accountants and administrators can register. Only **accountants and administrators** can post, delete or reverse.

## Reading the page
| You see | Meaning |
|---|---|
| Pending: not posted yet | Only a request. The bank and the vendor's balance haven't changed |
| Posted | The money is out and the vendor is owed less |
| Reversed | It was posted, then undone |
| Deleted | It was removed before posting. The record is kept |
| Paid from | The bank account |
| Vendor balance after this payment | What you still owed right after it. A minus means the vendor then owed you |
| History | Who did what, and when |

## How to post a payment
1. Check the vendor, the amount, the bank account and the date.
2. Make the transfer in your bank, or confirm it was made. **BADE doesn't send the money.**
3. Click **Post payment** and read the message. Confirm.

## If something is wrong
| Situation | Do this |
|---|---|
| Not posted yet | Click **Delete** and give a reason |
| Posted, but wrong amount, vendor or bank | Click **Reverse payment**, give a reason, then register the right one |

Reversing puts the money back into the bank account in BADE, and the vendor is owed the amount again.

## What posting does
For a payment of ₦200,000:

| Account | Side | Meaning |
|---|---|---|
| Accounts Payable | Debit ₦200,000 | You owe the vendor less |
| Bank | Credit ₦200,000 | You have less money |

## Where it shows in BADE
| Report | What changes |
|---|---|
| Bank Account | A line marked VNB |
| Accounts Payable | The vendor's balance and the transactions list |
| Balance Sheet | Less cash and less owed, by the same amount |
| Cash Flow Statement | "Payments to suppliers" |
| Income Statement | Nothing. The cost was counted when the goods were received |

> Explain it to someone else | "Registering is asking. Posting is saying it has really been paid. If it isn't posted, it hasn't happened in the books."
