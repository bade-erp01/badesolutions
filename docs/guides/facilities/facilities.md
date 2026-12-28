# Facilities
> In one sentence | Staff ask a store for the items they need, the storekeeper hands them over, and items that must come back are followed until they do.

## Who does what
| Person | What they can do |
|---|---|
| Any member of staff | Ask for items, cancel a request that is still waiting, confirm what they received, see what they are holding. They don't see prices |
| Storekeeper | Hand over, decline and take back, for their own store only. Never their own request: an administrator handles it |
| Administrator | Everything, in every store, with the item settings, the kits and the report |
| Accountant and CFO | The report, with values |

## For staff: ask for items
1. Open **Facilities** from the menu and tap **Request items**.
2. Choose the store, if there is more than one.
3. Say what the items are for. The class and the date you need them are optional.
4. Tap **+** beside each item, or tap a **kit** to add a whole set at once. Quantities are in pieces.
5. Tap **Send request**. The storekeeper is told.

![Left: asking for items. Right: the storekeeper hands over](phones.png)

When you have the items, open the request. Tap **Yes** if you got everything shown as given, or **Something is wrong** and say what is different.

**Items you are holding** lists what you must bring back, and by when. BADE reminds you the day before, on the day, and when it is late. Only the storekeeper can mark an item as returned, so hand it back to them.

## What the words on a request mean
| You see | Meaning |
|---|---|
| Waiting | The storekeeper hasn't handled it yet. You can still cancel |
| Part given | You got some of it. The rest is still to come |
| With you / Out with staff | Something must still come back |
| Done | Nothing is left to give or bring back |
| Declined | The storekeeper said no. The reason is on the request |
| Late | The date to bring it back has passed |

## For the storekeeper: hand over
1. Open **To hand over** and tap the request.
2. Set how many of each item you are giving. BADE never lets you give more than the store holds.
3. Check **Used up** or **Must come back** for each item, and the date to bring it back.
4. Tap **Hand over** when you are giving everything.
5. When you are giving less, choose **Hand over, rest later** to keep the request open, or **Hand over, no more to follow** to finish it.

To refuse a request, tap **Decline** and give the reason.

> When does stock go down? | Only when you hand over. A request that is waiting doesn't change the stock.

## For the storekeeper: take items back
1. Open **Out** and tap the request.
2. Enter how many came back **Good**, **Damaged** or **Lost**.
3. Tap **Record what came back**.

Good items go back into stock. Damaged and lost items don't, and their cost becomes a loss. Used-up items that come back unused can go into stock again too.

> Check first | A return can't be undone on this page. Count the items before you record them.

## For administrators: set it up once
1. **Choose the storekeeper.** Open the store, go to its settings and pick the store keeper. Without one, requests go to the administrators.
2. **Give every item a buying price**, on the product's page. Items without one move in stock, but nothing goes into the accounts.
3. **Mark what must come back.** In Facilities, open **Items** and tap an item. Every item starts as used up.
4. On the same form you can set the days to bring it back, the most pieces one person can ask for in a month, and hide items staff shouldn't ask for.
5. **Make kits** for things often asked for together, such as a science practical set.

## The report
![The report, as an administrator sees it](report.png)

Choose the dates and the store, then **Show by** item, person, department, class or place, who handled it, or month. **Excel (CSV)** downloads every movement. **Print** gives a clean page you can also save as a PDF. Storekeepers see their own store, in pieces only.

**Out with staff now** is always today's position, whatever dates you choose.

## What it does in the accounts
BADE posts these by itself, at buying price:

| What happens | Debit | Credit |
|---|---|---|
| A used-up item is handed over | Supplies Used | Purchase |
| An item that must come back is handed over | Items with Staff | Purchase |
| It comes back good | Purchase | Items with Staff |
| It is damaged or lost | Lost and Damaged Items | Items with Staff |

**Example.** A teacher gets 8 markers at ₦500 each and 6 beakers at ₦1,500 each. The markers are used up: ₦4,000 goes to Supplies Used. The beakers must come back: ₦9,000 goes to Items with Staff. Later 3 beakers come back good, 1 is damaged and 1 is lost. ₦4,500 returns to stock, ₦3,000 becomes a loss, and ₦1,500 is still with the teacher.

> Why it matters | Without these entries, chalk used in class would look like chalk that was sold. The income statement would show a cost of goods sold that is too high.

A business with inventory costing switched on sees **Inventory Adjustment** where this table says Purchase.

## Where it shows in BADE
| Report | What changes |
|---|---|
| Income Statement | Supplies Used, and Lost and Damaged Items, under operating expenses |
| Balance Sheet | Items with Staff, under current assets |
| Trial Balance and Chart of Accounts | All three accounts |
| Cash Flow Statement | No money moves. The money left when the items were bought |

## If something is wrong
| Problem | What to do |
|---|---|
| An item isn't in the list | It isn't in that store, or it is hidden. Ask an administrator |
| "The limit is … a month" | You have reached the monthly limit for that item. An administrator can change it |
| The storekeeper can't handle a request | It is their own request, or it is for another store. An administrator can do it |
| The report says some hand-overs had no buying price | Add the price on the product. It counts from the next hand-over, not for past ones |

> Explain it to someone else | "Asking changes nothing. Handing over takes it out of the store. Bringing it back puts it in again."
