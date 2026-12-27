# Pay Roll
> In one sentence | Payroll works out each person's pay for the month, takes off pension and other deductions, and records the salary payment in the books.

![The Pay Roll page](payroll.png)

## Before you start
Each staff member needs a **Net salary** on their staff record. Anyone without one is left off the payroll, and BADE tells you their names.

**Who can use it:** HR managers and administrators.

## Words used here
| Word | Meaning |
|---|---|
| Split | The parts a salary is shown in, such as Basic 50%, Housing 20%, Transport 30%. They must add to 100% |
| Pension | A % taken from each salary for the person's pension |
| Other deductions | Anything else taken out: PAYE, NHF, union dues. Either a % or a fixed naira amount |
| Take-home | What the person receives |

## How to run payroll
1. Click **New payroll**. Give it a title, such as "October salaries", and the date.
2. Set how the salary is split. The total must read 100%.
3. Enter the pension %. Enter 0 if there is none.
4. Add other deductions if you need them. They apply to everyone.
5. Choose whether payslips are emailed when the payroll is paid. Click **Create payroll**. It is now **Pending**: no money has moved.
6. Open it and check **every payslip**. While it is pending you can change one person's deductions or remove a person.
7. Pay it:
   - **Pay salaries**: choose the bank account. BADE records the payment. You make the transfers in your bank.
   - **Pay through Paystack**: with the Payroll payouts app, BADE sends each person's money. Each bank account must be checked first. This can't be undone.

Once paid, payslips are locked.

## Example
A net salary of ₦200,000, pension 8%, PAYE of ₦10,000:

| | |
|---|---|
| Salary | ₦200,000 |
| Pension (8%) | − ₦16,000 |
| PAYE | − ₦10,000 |
| **Take-home** | **₦174,000** |

## What it does to the books
| Account | Side | Amount | Meaning |
|---|---|---|---|
| Salaries and Wages | Debit | ₦200,000 | The full cost to the business |
| Bank | Credit | ₦174,000 | Paid to staff |
| Pension Payable | Credit | ₦16,000 | You still owe the pension company |
| Pay Roll | Credit | ₦10,000 | You still owe the tax office |

**Money you took off a salary is not yours.** It stays as a debt until you pay it to the pension company or the tax office. BADE has no button for that payment yet: enter the payment as an expense, then ask your accountant for a journal entry that debits Pension Payable (or Pay Roll) and credits the expense account you used, so it isn't counted as a cost twice.

## Where it shows in BADE
| Report | What changes |
|---|---|
| Income Statement | Salaries, in operating expenses, for the full ₦200,000 |
| Balance Sheet | Less in the bank. Pension and other deductions under liabilities |
| Cash Flow Statement | "Payments to and for staff" |
| Bank Account | One line for the take-home total |

## Common problems
| Problem | What to do |
|---|---|
| Someone is missing | Add their Net salary to their staff record, then create the payroll again |
| It was marked paid, but the money didn't go | Click **Reverse payment**. The money goes back in BADE. Then create a new payroll |
| A Paystack transfer failed | The money goes back into the Paystack account in the books. Correct the bank account and click **Retry** |
| A payslip is wrong after payment | It is locked. Reverse the payroll, or correct it next month |

**CSV** downloads the payslips, a salary list and a pension template. **Export CSV** on the first page lists all payrolls.

> Explain it to someone else | "The cost to us is the full salary. Part goes to the person, and part we hold for pension and tax. Until we pay those over, we still owe them."
