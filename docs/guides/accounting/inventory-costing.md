# Inventory Costing
> In one sentence | This add-on works out what each item in stock really cost, batch by batch, so profit doesn't depend on one month-end count.

## Why it matters
You may buy the same item at ₦1,000 in March and ₦1,200 in May. When you sell one in June, which cost do you use? BADE uses **first in, first out (FIFO)**: the oldest goods are counted as sold first. So the first sale costs ₦1,000.

Without this add-on, BADE values stock at the buying price on the product and works out cost at month end. With it, every movement has its own cost.

**Who can use it:** accountants, the CFO and administrators can look. An administrator or the CFO switches it on. An **accountant or the CFO** approves going live.

## The stages
| Stage | What happens | Are your books affected? |
|---|---|---|
| Off | Nothing | No |
| Shadow mode | Costs are worked out and checked every night | **No**. It is a trial run |
| Live | Costs are posted to the accounts every night | **Yes** |

Stay in shadow mode until the daily check has agreed for some weeks.

## Switching it on
1. Make sure every product has a correct **buying price**. Today's stock starts at that price.
2. Click **Preview the opening stock values**. Nothing is changed.
3. Look at "Without a buying price" and "Below zero". Fix those products first.
4. If a table of products to correct appears, follow the "How to fix it" column.
5. Tick the box and click **Switch on**. It starts in shadow mode.

## Reading the page
| You see | Meaning |
|---|---|
| Stock value (FIFO) | What your stock cost, batch by batch |
| Costed up to | The last movement worked out. The newest take a few minutes |
| Daily check: Agrees | The costing and your stock hold the same quantities |
| Daily check: Needs attention | Some items differ. Open **Daily check** to see them |
| Batches | Each delivery of a product still in stock, with its cost |

Quantities are in **pieces**.

## Going live
Open **Going live** and click **Check readiness**. Everything on the list must pass. The accountant or CFO checks the opening values, writes a note, and approves. BADE posts one **true-up**: the difference between the stock value in your books and the FIFO value.

It can be rolled back only while no live month has been closed.

## Example
| Batch | Pieces | Cost each |
|---|---|---|
| March | 100 | ₦1,000 |
| May | 100 | ₦1,200 |

You sell 150 at ₦1,500 each, for ₦225,000. The cost is 100 × ₦1,000 plus 50 × ₦1,200 = ₦160,000. Gross profit is ₦65,000. The 50 left are worth ₦60,000.

## Where it shows in BADE
In shadow mode, nowhere but here. When live:

| Report | What changes |
|---|---|
| Income Statement | Cost of goods sold uses the real cost of each item |
| Balance Sheet | Inventory is the FIFO value |
| Equity | The one-time true-up |

## Common problems
| Problem | What to do |
|---|---|
| "No cost known" on a batch | The product had no buying price. Correct the price for future stock and tell your accountant |
| "Sold below zero" | More was sold than BADE had in stock. Receive the missing goods or correct the stock |
| Transfers waiting | A transfer arrived before its departure was costed. It normally clears by itself |

> Explain it to someone else | "It remembers what we paid for each delivery, and assumes we sell the oldest first. So we know the true profit on each sale."
