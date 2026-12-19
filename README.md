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

## Screens added in December 2026

The rules live in the backend; its `README.md` and `docs/go-live-2026-12.md` say how each works and
how it goes live.

| Screen | Who | File |
|---|---|---|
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

## Store ads

A business can advertise its online products in other businesses' stores, and a business that shows
those ads earns from them. How it works, the API and the payout rules are in the backend's
`docs/store-ads.md`. The screens in this app:

| Screen | Who | File |
|---|---|---|
| Settings → Online store → Advertise in BADE stores | Business admin: choose 1 to 5 products and 1 to 7 days, pay once approved | `V4/Settings/OnlineStore.js` |
| Settings → Online store → BADE ads | Business admin: apply to host ads, switch them on or off, see earnings | `V4/Settings/StorefrontSettings.js` |
| Settings → Business account → Renew Subscription | Business admin: use ad earnings towards the renewal | `Components/Renew.js` |
| `/<business>/V4/Bade-Ads` | BADE staff: approve or reject hosts and campaigns | `V4/Bade-Ads/page.js` |

The ads themselves are shown by the storefront app (`ecom/my-app`), not by this one.

To see it all working with made-up shops and pretend payments, run this in the backend folder and open
http://localhost:3010:

```bash
node scripts/staging/ads-demo.js          # fresh data
node scripts/staging/ads-demo.js --keep   # keep the data from last time
```

It starts the backend, this app and the storefront app. `scripts/staging` is not in git, so it only
exists on machines where it was set up.
