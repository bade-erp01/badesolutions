# BADE ERP (frontend)

The web app for Business Automated Dynamic Enterprise (B.A.D.E): the public site, sign-up, the ERP
and the Sales Portal. It is a Next.js app. It has no database of its own; everything comes from the
BADE backend (`https://api.badesolutions.com.ng`, a separate repository).

## Run it on your computer

Use the backend's local test data, never the live database (backend: `docs/local-testing.md`).

```bash
# in the backend folder
npm run dev -- seed     # first time only: creates the test businesses
npm run dev             # backend on http://localhost:3000

# in this folder
npm install
EXPRESS_PRIVATE_URL=http://localhost:3000 NEXT_PUBLIC_API_URL=http://localhost:3000 npx next dev -p 3001
```

The first time a page is opened it can take a minute or more to compile.

## Where things are

| Path | What it is |
|---|---|
| `src/app/[auth]/V4` | The ERP. `/<business>/V4/<app>/<app>` opens an app |
| `src/app/[auth]/V5` | The mobile-first ERP, being rebuilt page by page (`docs/v5.md`) |
| `src/app/Components` | Shared ERP components. `Wrapper.js` is the frame around every ERP page |
| `src/app/Components/mobile` | The phone header, tab bar and menu (below 768px) |
| `src/app/SalesPortal` | The field sales app |
| `src/lib/api.js`, `src/lib/serverApi.js` | Calls to the backend, from the browser and from server components |
| `src/middleware.js` | Sign-in gate, security headers and content security policy. Next only loads it from `src/` |
| `src/components/ui` | Base components (shadcn/ui) |
| `src/app/merchant`, `src/app/delivery`, `src/portals` | The merchant and delivery portals (moved in from their own apps on 15 Dec 2026), at `/merchant` and `/delivery` of this site; their own colours in `src/portals/portal-theme.css` |

## Installing BADE as an app

People can install the ERP on a phone or computer. It opens at `/open`, which goes to their dashboard, or
to the login page when they are signed out.

| Piece | Where |
|---|---|
| Name, icons, start address | `public/manifest.webmanifest`. The Sales Portal, merchant and delivery layouts name their own file in `metadata.manifest`, so each installs as its own app |
| The install link must be in `<head>` | `htmlLimitedBots` in `next.config.mjs`. Without it Next sends it in `<body>` and browsers never offer to install |
| "Install BADE" card on the dashboard | `src/app/Components/pwa/InstallCard.js`. Waits for the notifications question, tours and announcements. "Not now" hides it for 3, then 14, then 30 days. On iPhone the notifications question shows the steps instead |
| Row in Getting started | `src/app/Components/pwa/InstallRow.js` |
| Offline page | `public/sw.js` and `public/offline.html`. Only that page is kept on the device, never ERP pages or figures |
| Android icon | `public/icons/maskable-512.png`: the word must stay inside the middle 80%, Android cuts the corners |

`next dev` doesn't register the offline worker. To test installing, use `npx next build` and `npx next start`.

## Screens added in December 2026

The rules live in the backend; its `README.md` and `docs/go-live-2026-12.md` say how each works and
how it goes live.

| Screen | Who | File |
|---|---|---|
| Staff chat: one-to-one chats and groups between the active users of a business, the same in the ERP and the Sales Portal. Chat icon beside the bell: a side panel on computers, the whole screen on phones, and a page (`/V4/Chat`, `/SalesPortal/Chat`). Only the people in a chat can read it, administrators included. Groups are created by administrators and managers. Each person is shown the icon once, "Chat is here" (`ChatIntro.js`). **BADE Support** is at the top: a private chat with BADE. BADE staff see a support inbox instead, with every business's support chats and no others | All staff; BADE staff: support chats only | `Components/chat/` (backend: `docs/staff-chat.md`) |
| Facilities (only businesses with the app): staff ask a store for items on their phone, see what they hold and when it is due back; the storekeeper hands over, declines and takes back; administrators set items and kits; a report with CSV and print. In everyone's menu when the business has it. **How to use this page (PDF)** opens its guide: edit `docs/guides/facilities/facilities.md`, then `node scripts/build-accounting-guides.mjs facilities` | All staff; report: storekeepers (pieces), accountants, CFO, admins (values) | `V4/Facilities` (backend `lib/facilities`, `docs/facilities.md`) |
| Comments box on sales bills (invoice, draft, requisition; computer, phone and Sales Portal) and vendor bills (ERP only). Only staff see it: never printed, emailed or shown to the customer or vendor. Typing @ lists colleagues; the one picked gets the bell, a pop-up and a phone push. In the Sales Portal a rep sees it on bills they raised, their own customers' bills and where they were mentioned; their notification opens the bill in the portal | Staff who work on bills; sales reps | `Components/useBillComments.js`, `Components/BillComments.js`, `SalesPortal/_ui/BillComments.js`, `NotificationBell.js`, `WebSocketProvider.js` |
| PDF guides on the accounting pages: **How to use this page (PDF)** at the top of every accounting page and the HR app's Payroll opens a plain-language guide for that page (what it is for, how to use it, a worked example, where it shows in the reports, common problems). To change one, edit `docs/guides/accounting/<page>.md` and run `node scripts/build-accounting-guides.mjs <page>` (needs Google Chrome), then commit the text and the PDF; change the guide whenever its page changes. A new accounting page needs a guide and a line in `PageGuide.js` | Everyone who can open the page | `src/app/Components/Accounting/PageGuide.js`, `V4/[Module]/accounting/layout.js`, `public/guides/accounting/` |
| Equity (Accounting → Equity): statement of changes in equity for the year, and capital, retained earnings, other income, drawings, dividends (with withholding tax) and past-loss entries (pending → posted by someone other than who raised it → reversed) | Admins, the CFO | `V4/[Module]/accounting/[id]/Equity/page.js`, `Components/Accounting/EquityForm.js` (backend `/api/Equity*`) |
| Journal entries (Accounting → Journal Entries, page finder): write an adjusting entry (date, what it is for, debit / credit lines that must balance; bank, customer and equity accounts are greyed out), posted only when the CFO approves it (an administrator where there is no CFO); reject / withdraw, reverse. Second tab: accounting entries that couldn't be posted, with **Post now** and **Dismiss** | Admins, accountants, the CFO | `V4/[Module]/accounting/[id]/Journal-Entries/page.js` (backend `/api/accounting/journal-entries*`, `/api/accounting/failed-journals*`) |
| Purchase order: **VAT charged by vendor (%)** box next to the discount on a draft; the VAT is worked out on the goods after the discount and added to the total, shown on the page, the phone page and the PDF. The books keep it apart from the cost (Input VAT) | Staff who raise purchase orders | `V4/[Module]/purchase/[id]/page.js`, `PurchasePhone.js` |
| Vendor page: **Change balance** beside the balance, with the new amount and a reason; the difference goes on the vendor's ledger and into the accounts | The CFO, admins | `V4/[Module]/vendor/[id]/page.js` (backend `PATCH /api/vendor/:id/balance`) |
| Income statement: hover a head (tap on a phone) to read what it is and how its value is worked out, with the month's own figures. Operating expenses open to show each account and its share of the total (also in the PDF); the accounts come from the month-end statement. The wording follows the backend's `lib/accounting/monthEndClose.js`: change both together | As the income statement | `V4/[Module]/accounting/[id]/P&L/page.js`, `src/app/Components/Reports/IncomeStatementHead.js` |
| Chart of accounts, trial balance, balance sheet and cash flow statement: hover any name, heading or total (tap on a phone) to read what it is and how it is worked out, with its own figures where they add up. In the chart of accounts a tap opens the account, and the panel says it. The wording follows the backend's `lib/accounting/` and the default accounts in `middleware/helpers.js`: change both together | The CFO, admins | `src/app/Components/Accounting/statementHelp.js`, `V4/[Module]/accounting/[id]/Chart-Of-Accounts/`, `BalanceSheet/page.js`, `cash-flow-statement/page.js` |
| Staff profile → Role Based Access: hover an access or an app (tap on a phone) to read what it lets the person do and its limits. The words are in `src/lib/accessHelp.js` and follow the backend's checks: change both together | Admins | `Components/AccessLabel.js`, `Components/Access.js` |
| Staff profile of someone who switched to another business: opens from this business's own copy with a note saying where they are working, view only (no saving, photo, permissions or suspension until they switch back; the backend refuses too). A profile that can't open says why | Admins, HR managers | `V4/[Module]/users/[id]/` (backend `lib/staffHome.js`) |
| Settings → Users & permissions: a new member of staff shows in the list straight away (staff and stores are read fresh on every visit; only the customer list is kept for 10 minutes). Every field of Add New User is marked and required, telephone and date of birth included, as the server refuses without them | Admins, HR managers | `V4/Settings/layout.js`, `V4/Settings/page.js` |
| Purchase orders, invoices, transfers, goods in transit, part returns, dashboards, P&L, reports, amounts in words and the account page: the business's own currency shows whichever way it was saved (`src/lib/currency.js`; use `businessCurrency(business)` for any new page) | Everyone | `src/lib/currency.js` and the pages that use it |
| Receivables: days since the last payment and bad debt (over 180 days) read every way the date is saved (`src/lib/payDate.js`); a customer with no payment date shows "—" and is not bad debt | Accounts staff | `V4/[Module]/accounting/[id]/Receivables/page.js` |
| Tax report: **VAT on purchases** and **VAT to pay after purchases**, in the totals, per month and in the export | As the tax report | `V4/[Module]/accounting/[id]/Tax-Report/page.js` |
| Customer page (ERP, phone, Sales Portal): the statement tick now reads **Send monthly statement** (it was "quarterly"); only ticked customers get the monthly statement. Settings → Daily Business Report says an in-app notification goes to admin users (no email shown) | Staff who edit customers; admins | `crm/[id]/page.js`, `PhoneCustomer.js`, `SalesPortal/Customers/[id]/page.js`, `V4/Settings/page.js`, `account/[id]/page.js` |
| Changing a customer's balance by hand asks for a reason; the difference goes on the statement and into the accounts | Admins | `V4/[Module]/crm/[id]/page.js` |
| Draft page saves in the background: a change to cases, pieces or price shows at once and is saved ~0.4 s after the last change (quick changes to a line go in one request), with a spinner on that line instead of a blocking pop-up; an added product shows as "Adding …" until its line arrives. Saves and adds go one after another. While anything is saving, Checkout, Delete, Duplicate, Print Quotation, line remove and discount are off ("Saving changes…"); a refused change puts the box back and says why; leaving the page with unsaved changes asks first | Staff who raise invoices | `V4/[Module]/Sales/Draft/[id]/page.js` (backend `PATCH /api/Invoice/Cart/Line`, `PUT /api/Draft/add/order/:id?fast=1`) |
| Purchase order, transfer and purchase request pages save the same way as the draft page (`src/lib/useLineSaver.js`): cases / pieces / batch / expiry show at once and save in the background with a spinner on the line, quick changes to a line go in one request, an added product shows as "Adding …" with no pop-up and no page reload, saves go one after another, a refused value puts the box back. While anything is saving the action buttons (lock, approve, delete, duplicate, print, remove a line) are off ("Saving changes…"). The transfer's shipping fee and remark save without reloading the page | Staff who raise purchase orders / transfers / requests | `V4/[Module]/purchase/[id]/page.js`, `transfer/[id]/page.js`, `Transit/[transit]/page.js` (backend `PATCH /api/PurchaseOrder/Line`, `/api/Transfer/Line`, `/api/Transit/Line`; adds with `?fast=1`) |
| Purchase order, transfer and purchase request pages on phones: the Sales Portal's phone design, as on the draft page — header card (status, reference, vendor or source → destination, dates), item cards with − / + for cases (and pieces / batch / expiry where the computer page allows them), a product search sheet, totals, a bottom bar above the tab bar with the main action for the status (lock, approve, update inventory, convert) and Add product, and a "More actions" sheet (print, upload attachment, duplicate, reverse, decline, set to draft, delete, activity). Lines save in the background with a spinner; every action is off while saving. Larger screens unchanged; the same handlers, checks and permissions | Staff who raise / approve purchase orders, transfers and requests | `V4/[Module]/purchase/[id]/PurchasePhone.js`, `transfer/[id]/TransferPhone.js`, `Transit/[transit]/TransitPhone.js`, `src/components/erp/phone/DocPhoneParts.js` |
| Draft (requisition) page on phones: the Sales Portal's phone design — item cards with +/- cases and pieces, a product search sheet, totals, a bottom bar (Checkout, Add product, More) and a "More actions" sheet (print, duplicate, activity, delete). Larger screens unchanged; same checks and API calls | Staff who raise invoices | `V4/[Module]/Sales/Draft/[id]/DraftPhone.js`, `src/lib/useIsPhone.js` |
| Invoice / order page on phones: the Sales Portal's phone design — header card, item cards (To order / Digital badges, returned quantities), totals with paid and balance, the delivery, courier, downloads, supplied-to-order and payments panels, a bottom bar above the tab bar (Generate invoice / payment link / print, or approve-decline, lock, revert, recycle) and a "More actions" sheet with every other action. Larger screens unchanged; same checks and API calls | Staff who open invoices | `V4/[Module]/Sales/[id]/InvoicePhone.js` |
| Return requests (menu, page finder) and one request: approve, decline, received and checked, refund again, refunded by hand | Admins, staff who can return invoices; refunds by hand: accountants, CFO, admins | `V4/Store-Returns/` (V5 uses the V4 pages) |
| Settings → Store returns | Admins | `V4/Settings/StoreReturns.js` |
| Invoice page: the order's return requests | Staff | `V4/[Module]/Sales/[id]/ReturnRequestsBanner.js` |
| Product page: "Can be returned"; "Reviews and ratings" (shoppers' reviews, hide one; the reps' reviews) | Product editors | `V4/[Module]/product/[id]/page.js`, `Components/StoreReviewsPanel.js` |
| Payroll: other deductions when creating one; a payslip's deductions changed one by one | HR, admins | `V4/[Module]/accounting/[id]/PayRoll/page.js`, `…/[payslip]/SplitPayslips.js` |
| My money | Admins, accountants, CFO | `V4/My-Money/page.js` |
| Settings → Online payments → BADE collects (bank account, held changes, owed to BADE) | Admins | `V4/Settings/BadeCollect.js` |
| BADE collects (businesses, approve, stop, own Paystack keys, top-up details) | BADE staff | `V4/Bade-Collects/` |
| Sign-up page: the optional bank step; home page reminder | New businesses, admins | `SetUp/[token]/SetupBank.js`, `Components/AddBankNotice.js` |
| Payroll and expense payouts: is the Paystack balance enough, top-up details | Payers | `Components/FundPaystack.js` |
| Vendor form: "a vendor with this phone or email already exists" | Staff | the vendor form and page |
| Product form and page: "How is it supplied?" (stock, supplied to order, digital; only with `business.features.productKinds`); "Returns go to" for products supplied to order | Product editors | `V4/Forms/product/page.js`, `V4/[Module]/product/[id]/page.js` |
| Product page: a digital product's files (upload with progress, new version and email buyers, download, remove, space used) | Product editors, admins | `Components/DigitalFiles.js` |
| Invoice page: Downloads (open/closed, used and left per file, allow more, close, open again, email the link) | Staff; changes: admins, staff who cancel invoices | `Components/InvoiceDownloads.js` |
| Invoice page: Supplied to order (its supplier orders and their actions, "Send to suppliers now") | See: admins, purchase-order and invoice raisers, accountants, CFO; act: admins, purchase-order raisers | `Components/SupplierOrdersPanel.js` |
| Supplier orders (tabs by state, supplier filter, accept / sent / delivered / decline / cancel / give to another supplier) | Same | `V4/[Module]/supplier-orders/page.js`, `Components/SupplierOrders/` |
| Supplier orders → Profit per supplier (sales, cost on the supplier order, profit, margin, by product; Excel) | Admins, CFO, accountants | `Components/SupplierOrders/SupplierProfitReport.js` |
| Products page → Digital products sold (Excel) | Admins, product editors, CFO, accountants | `Components/Reports/DigitalSalesReport.js` |
| Settings → Online store → Refunds of digital products | Admins | `V4/Settings/StorefrontSettings.js` |
| Supplier order → Courier (from the supplier's pickup address, on the business's Terminal Africa account: check the customer's address, prices, how it's collected, book, track, label, cancel, check again; what the shopper paid for that part) | See: as supplier orders; book and cancel: admins, purchase-order raisers | `Components/SupplierOrders/SupplierCourier.js` (in the supplier order dialog, from the Supplier orders page and the invoice's Supplied to order panel) |
| Vendor page → Pickup address (for couriers) | See: as supplier orders; change: admins, purchase-order raisers; only with `business.features.productKinds` | `Components/SupplierOrders/PickupAddressCard.js`, `V4/[Module]/vendor/[id]/page.js` |
| Merchant portal → Orders to send (accept, decline, mark sent with carrier and tracking, delivered; the supplier's own pickup address at the top) | Suppliers | `merchant/orders-to-send/`, `portals/merchant/components/PickupAddress.js` |
| Pop-ups and messages: `src/lib/feedback.js` (toasts and dialogs; SweetAlert and browser alert/confirm are no longer used) | Everyone | `src/lib/feedback.js` |
| Customer page → Read summary: plays the briefing in Jenny's voice (Microsoft Azure Speech, from the backend) or, if that isn't set up, the browser's voice (Ezinne in Edge, else the nearest woman's English voice); press again to stop. Reads the customer's briefing from the backend (what they buy, how often, what they owe and how overdue, credit used, stage, visit days, tickets, returns, birthday, advice) | Staff, Sales Portal reps | `Components/TextToSpeech.js` (CRM `[Module]/crm/[id]`, `SalesPortal/Customers/[id]`) |
| Product page → Monitor (per warehouse): minimum level and replenish quantity; at the level the backend makes a draft purchase order for the replenish quantity (0 = alert only) | Admins, warehouse managers, purchase officers | `Components/AutoreplenishReminder.js` |
| Getting started (top bar, replaces "Take a Tour"): checklist of the person's first jobs by role and apps, ticked from real activity (backend `/onboarding`); "Show me" opens the job's page with `?tour=<id>` and runs its task tour; a screen tour on the first visit (any device: progress is on the account); admins see team progress. Tours point at `data-tour="…"` attributes: keep them when editing those pages | Everyone (team progress: admins) | `Components/onboarding/` (GettingStarted.js, tours.js, runTour.js) |
| Starter view (administrators of a new business, first 14 days; backend `starter` in `/onboarding`): home page with one next step (`Components/onboarding/StarterHome.js`), short desktop and phone menus, "Show everything" and back (`useOnboarding.js`). No change for anyone else | Administrators of a new business | `[auth]/V4/page.js`, `Components/Wrapper.js`, `Components/mobile/MobileShell.js` |
| Settings → Online payments → Verify your business: KYC before collecting with BADE's Paystack (owner's BVN/NIN, CAC number, TIN, CAC certificate and proof of address uploads, status and reasons); only while the backend has KYC on | Admins | `V4/Settings/VerifyBusiness.js` |
| BADE collects → KYC: the queue, identity and company details, automatic check results, documents (10-minute links), approve / ask for more / refuse, history | BADE staff | `V4/Bade-Collects/KycReview.js` |
| Sign-in pages unlock after 15 s if the bot check hangs | Everyone | `components/Turnstile.js` |
| Single customer page on phones (below 768px): the Sales Portal's phone design (balance, call / WhatsApp / directions, action tiles, sections as cards, bottom bar with Create invoice + More; every desktop action is in a tile, a section or More). Larger screens unchanged. Uses the Sales Portal's `_ui` pieces (BottomBar's `aboveTabs` sits it above the ERP tab bar; `.erp-sp` follows the ERP's dark mode) | Staff with CRM access | `V4/[Module]/crm/[id]/PhoneCustomer.js`, `lib/useIsPhone.js` |

## Home page video

The video on badesolutions.com.ng plays from YouTube (@BadeERP). To change it, put the new video's id and
title in `<YouTubeVideo>` in `src/app/LandingPage.js`. It must be a landscape (16:9) video with embedding
allowed; the cover picture comes from YouTube. Change the id before deleting an old video.

The Sales Portal's page (`/SalesPortal`) plays its own, tall (9:16) video: `PORTAL_VIDEO` in
`src/app/SalesPortal/page.js` (empty hides it), with our cover `public/sales-portal-video-poster.jpg`. That page is public: the location
check of the reps' screens (`Components/GpsTracker.js`) skips it.

## Store ads

A business can advertise its online products in other businesses' stores, and a business that shows
those ads earns from them. How it works, the API and the payout rules are in the backend's
`docs/store-ads.md`. The screens in this app:

| Screen | Who | File |
|---|---|---|
| Settings → Online store → Advertise in BADE stores | Business admin: choose 1 to 5 products and 1 to 7 days, pay once approved | `V4/Settings/OnlineStore.js` |
| Settings → Online store → BADE ads | Business admin: apply to host ads, switch them on or off, see earnings | `V4/Settings/StorefrontSettings.js` |
| Settings → Business account → Renew Subscription | Business admin: use ad earnings towards the renewal | `Components/Renew.js` |
| `/<business>/V4/Bade-Ads` | BADE staff: approve or reject hosts and campaigns ("Ad requests" in the profile menu) | `V4/Bade-Ads/page.js` |

The ads themselves are shown by the storefront app (`ecom/my-app`), not by this one.

To see it all working with made-up shops and pretend payments, run this in the backend folder and open
http://localhost:3010:

```bash
node scripts/staging/ads-demo.js          # fresh data
node scripts/staging/ads-demo.js --keep   # keep the data from last time
```

It starts the backend, this app and the storefront app. `scripts/staging` is not in git, so it only
exists on machines where it was set up.
