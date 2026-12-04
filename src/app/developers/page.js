// Public developer guide for the BADE Store SDK (@bade/store-sdk) and the Store API v1.
// Server-rendered for search; only the code blocks' Copy buttons run in the browser.
// The code samples live in ./samples.js. Keep this page in step with the SDK repo
// (bade-store-sdk: src/store.ts, src/react.tsx) and the backend (routes/storeV1.js,
// docs/store-api-v1.md).

import Link from "next/link";
import Nav1 from "../Components/Nav1";
import Footer1 from "../Components/Footer1";
import { Badge } from "@/components/ui/badge";
import CodeBlock from "./CodeBlock";
import * as S from "./samples";

const SECTIONS = [
  ["overview", "Overview"],
  ["access", "Getting access"],
  ["install", "Installation"],
  ["quick-start", "Quick start"],
  ["configuration", "Configuration"],
  ["store", "The store"],
  ["catalogue", "Products and categories"],
  ["quote", "Prices and the quote"],
  ["accounts", "Customer accounts"],
  ["google", "Sign in with Google"],
  ["cart", "The cart"],
  ["checkout", "Checkout and payment"],
  ["guest-checkout", "Guest checkout"],
  ["orders", "Orders and cancelling"],
  ["react", "React and Next.js"],
  ["events", "Events"],
  ["errors", "Errors"],
  ["typescript", "TypeScript"],
  ["limits", "Limits and security"],
  ["http-api", "HTTP API"],
  ["versions", "Versions and help"],
];

const ERRORS = [
  ["STORE_ID_REQUIRED", "No store id, or not a valid one.", "Check the id from Settings → Online store → Developers."],
  ["DEVELOPER_API_OFF", "BADE hasn't opened the store API to developers yet.", "Wait for the launch; BADE's own stores are unaffected."],
  ["ONLINE_STORE_REQUIRED", "The business doesn't have the Online store app.", "The business adds it from the BADE app store."],
  ["ORIGIN_NOT_ALLOWED", "A browser called from a web address the business hasn't allowed.", "Add the address on the Developers card."],
  ["STORE_UNAVAILABLE", "The store isn't selling online (no online-store warehouse, or the subscription ended).", "Show a 'closed' page."],
  ["STORE_CLOSED", "The business switched its store off, or it lapsed.", "Show a 'temporarily closed' page."],
  ["SIGN_IN_REQUIRED", "The call needs a signed-in customer.", "Send them to your sign-in page."],
  ["SESSION_EXPIRED", "The session ended (signed in on another device, or signed out).", "The SDK forgets it; ask them to sign in again."],
  ["UNAUTHORIZED", "Wrong email or password, or a bad guest or Google token.", "Show the message; offer a password reset."],
  ["BAD_REQUEST", "Something sent is missing or invalid; the message says what.", "Show the message."],
  ["NOT_FOUND", "No such product, order or endpoint.", "Show a not-found page."],
  ["ALREADY_IN_CART", "The product is in the cart already.", "Change that line's quantity instead."],
  ["CART_EMPTY", "Checkout with nothing in the cart.", "Send them back to the shop."],
  ["COUPON_INVALID", "The coupon can't be used; the message says why.", "Show the message; the quote shows it before checkout."],
  ["OUT_OF_STOCK", "Not enough in stock, or no longer sold online.", "Show the message; lower the quantity."],
  ["NOT_CANCELLABLE", "The order can't be cancelled, or a request is already open.", "Hide the cancel button (see canCancel)."],
  ["FORBIDDEN", "Not allowed, e.g. a blocked account.", "Show the message."],
  ["RATE_LIMITED", "Too many requests; err.retryAfter says how long to wait.", "Wait and try again."],
  ["SERVER_ERROR", "Something went wrong on BADE's side.", "Try again; contact BADE if it lasts."],
  ["NETWORK_ERROR", "The request never got an answer (offline, DNS, blocked).", "Ask them to check their connection."],
  ["GUEST_NOT_VERIFIED", "A guest call before the email code was confirmed.", "Run guest.sendCode and guest.verify first."],
];

const OPTIONS = [
  ["storeId", "string", "required", "The business's store id (ERP → Settings → Online store → Developers)."],
  ["storage", '"local" | "memory" | adapter', "local in a browser, memory elsewhere", "Where the customer's session is kept between page loads."],
  ["onSessionChange", "(signedIn) => void", "none", "Called on sign-in, sign-out and when a session ends."],
  ["baseUrl", "string", S.API_BASE, "The Store API address (change only for testing)."],
  ["accountsUrl", "string", "https://accounts.badesolutions.com.ng", "BADE's sign-in and bot-check address."],
  ["fetch", "typeof fetch", "the global fetch", "Your own fetch (tests, proxies, old runtimes)."],
];

const PRODUCT_QUERY = [
  ["q", "string", "Search in product names."],
  ["category", "string", "One category name, from store.categories()."],
  ["sort", '"newest" | "price-asc" | "price-desc" | "name"', "Default newest."],
  ["page", "number", "From 1."],
  ["limit", "number", "1 to 100, default 24."],
];

const METHODS = [
  ["cod", "Cash on delivery", "Signed-in customers only. The order goes to the business at once."],
  ["transfer", "Bank transfer", "Upload the receipt with receipts.upload(), then send receiptUrl. The business checks it."],
  ["paystack", "Card, bank or USSD through Paystack", "Send the shopper to payUrl; they come back to returnUrl. The order reaches the business once paid."],
];

const ENDPOINTS = [
  ["GET", "/", "The store", "store.info()"],
  ["GET", "/products", "Products, paged", "store.products.list()"],
  ["GET", "/products/:id", "One product", "store.products.get(id)"],
  ["GET", "/categories", "Categories", "store.categories()"],
  ["POST", "/quote", "Price an order", "store.quote()"],
  ["GET", "/delivery-options", "Delivery choices", "store.deliveryOptions()"],
  ["GET", "/payment-options", "Payment choices", "store.paymentOptions()"],
  ["GET", "/cancellation-reasons", "Reasons list", "store.cancellationReasons()"],
  ["POST", "/auth/register", "New customer", "store.auth.register()"],
  ["POST", "/auth/login", "Sign in", "store.auth.login()"],
  ["POST", "/auth/google", "Sign in with Google", "store.auth.google()"],
  ["POST", "/auth/google/handoff", "Exchange BADE's one-time Google code", "store.auth.completeGoogleSignIn()"],
  ["POST", "/auth/logout", "Sign out", "store.auth.logout()"],
  ["POST", "/auth/password/forgot", "Reset email", "store.auth.forgotPassword()"],
  ["GET · PATCH · DELETE", "/me", "The customer", "store.me.get() · update() · delete()"],
  ["GET", "/cart", "The cart", "store.cart.get()"],
  ["POST", "/cart/items", "Add to cart", "store.cart.add()"],
  ["PATCH · DELETE", "/cart/items/:itemId", "Change or remove a line", "store.cart.update() · remove()"],
  ["POST", "/receipts", "Upload a transfer receipt", "store.receipts.upload()"],
  ["POST", "/checkout", "Place the order", "store.checkout()"],
  ["POST", "/guest/code · /guest/verify", "Guest email code", "store.guest.sendCode() · verify()"],
  ["POST", "/guest/receipts", "Guest receipt", "store.guest.receipts.upload()"],
  ["POST", "/guest/checkout", "Guest order", "store.guest.checkout()"],
  ["GET", "/orders · /orders/:id", "The customer's orders", "store.orders.list() · get()"],
  ["POST", "/orders/:id/cancel", "Cancel or ask to cancel", "store.orders.cancel()"],
  ["GET · POST", "/guest/orders/:orderToken (/cancel)", "A guest's order", "store.guest.orders.get() · cancel()"],
];

/* ---------- small pieces ---------- */

function Section({ id, title, lead, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-zinc-200 py-12 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {lead && <p className="mt-3 max-w-3xl text-base text-zinc-600">{lead}</p>}
      <div className="mt-6 space-y-4 text-[15px] leading-7 text-zinc-700">{children}</div>
    </section>
  );
}

function H3({ id, children }) {
  return (
    <h3 id={id} className="scroll-mt-24 pt-4 text-lg font-semibold text-zinc-900">
      {children}
    </h3>
  );
}

function C({ children }) {
  return <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px] text-zinc-900">{children}</code>;
}

function Note({ tone = "amber", children }) {
  const cls = tone === "blue" ? "border-sky-200 bg-sky-50 text-sky-900" : tone === "green" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900";
  return <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

function Table({ head, rows, mono = [0] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {rows.map((r) => (
            <tr key={r.join("|")}>
              {r.map((cell, i) => (
                <td key={i} className={`px-4 py-2 align-top ${mono.includes(i) ? "whitespace-nowrap font-mono text-[13px] text-zinc-900" : "text-zinc-600"}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Steps({ items }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([t, d], i) => (
        <li key={t} className="rounded-lg border border-zinc-200 p-4">
          <p className="text-xs font-semibold text-zinc-400">STEP {i + 1}</p>
          <p className="mt-1 font-medium text-zinc-900">{t}</p>
          <p className="mt-2 text-sm text-zinc-600">{d}</p>
        </li>
      ))}
    </ol>
  );
}

/* ---------- page ---------- */

export default function DevelopersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-900">
      <Nav1 />

      <main className="flex-1">
        {/* HERO */}
        <section className="border-b border-zinc-200 bg-zinc-50">
          <div className="w-full px-4 py-14 sm:px-8 sm:py-20 lg:px-12">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Developers</Badge>
              <Badge variant="outline">@bade/store-sdk 1.0</Badge>
              <Badge variant="outline">Opening soon</Badge>
            </div>
            <h1 className="mt-5 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Build your own store on BADE</h1>
            <p className="mt-5 max-w-2xl text-base text-zinc-600 sm:text-lg">
              The BADE Store SDK lets you build a website, a mobile app or any custom shopping experience on a BADE business&apos;s real
              products, prices, promotions and stock. Customers, orders and payments land in the business&apos;s ERP, exactly like orders
              from its BADE Store.
            </p>
            <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
              <CodeBlock code={S.INSTALL.npm} title="npm" />
              <CodeBlock code={S.INSTALL.yarn} title="yarn" />
              <CodeBlock code={S.INSTALL.pnpm} title="pnpm" />
            </div>
            <p className="mt-2 text-sm text-zinc-500">
              Free with the Online store app · TypeScript types included · no dependencies · React hooks in{" "}
              <span className="font-mono">@bade/store-sdk/react</span>
            </p>
          </div>
        </section>

        <div className="grid w-full gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:px-12">
          {/* CONTENTS */}
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">On this page</p>
              <ul className="space-y-2 text-sm">
                {SECTIONS.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="text-zinc-600 hover:text-zinc-900">{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <article className="min-w-0 max-w-5xl">
            <Note>
              The SDK is ready and opens to developers soon. Until BADE opens it, calls answer <C>DEVELOPER_API_OFF</C> and the
              Developers card doesn&apos;t show in the ERP yet. Everything on this page describes version 1.0 as it will ship.
            </Note>

            <div className="mt-10">
              {/* OVERVIEW */}
              <Section id="overview" title="Overview" lead="Your own storefront, BADE's engine underneath.">
                <p>
                  A BADE business keeps its products, price lists, promotions, stock, customers and orders in BADE. The SDK gives your
                  code safe access to the parts a shop needs, so you design the shopping experience and BADE does the rest:
                </p>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Real prices", "The store's price list, automatic promotions, coupons, buy-X-get-Y and delivery fees, calculated by BADE."],
                    ["Real stock", "Only products for sale online, in stock; low stock shown when 10 or fewer are left."],
                    ["Customers", "Accounts with email and password or Google; guest checkout with an emailed code."],
                    ["Payments", "Cash on delivery, bank transfer with a receipt, or Paystack into the business's own account."],
                    ["Orders", "Every order appears in the ERP to confirm, invoice and deliver; customers can track and cancel."],
                    ["Anywhere", "Browsers, Next.js (server and client), Node 18+, Cloudflare Workers and React Native."],
                  ].map(([t, d]) => (
                    <li key={t} className="rounded-lg border border-zinc-200 p-4">
                      <p className="font-medium text-zinc-900">{t}</p>
                      <p className="mt-1 text-sm text-zinc-600">{d}</p>
                    </li>
                  ))}
                </ul>
                <p>
                  Your code never sees cost prices, trade price lists, suppliers or exact stock levels, and every price is calculated
                  on BADE&apos;s side, so a shopper can&apos;t change what they pay.
                </p>
                <p>
                  Don&apos;t want to build anything? Every business with the Online store app already gets a ready-made BADE Store at{" "}
                  <C>yourname.badesolutions.com.ng</C> or on its own domain.
                </p>
              </Section>

              {/* ACCESS */}
              <Section id="access" title="Getting access" lead="Three things to set up in BADE before you write code.">
                <Steps
                  items={[
                    ["The Online store app", "The business adds the Online store from the BADE app store. The SDK comes with it at no extra cost."],
                    ["Copy the store id", "In BADE: Settings → Online store → Developers. The store id is public: it only says which store to use."],
                    ["Allow your web address", "On the same card, add the address your site runs on (https), and http://localhost:5173 or similar while you build. Up to 10."],
                    ["Install and build", "Install the SDK, create a store with the id, and start listing products."],
                  ]}
                />
                <Note tone="blue">
                  Phone apps and servers don&apos;t need their address listed: the list only stops other websites using the store from a
                  browser. Google sign-in, guest checkout and the way back after paying all work on the addresses you list there.
                </Note>
              </Section>

              {/* INSTALL */}
              <Section id="install" title="Installation">
                <p>With a bundler (Vite, Next.js, Webpack, Expo…):</p>
                <CodeBlock code={S.INSTALL.npm} title="Terminal" />
                <p>Without a build step, straight in the browser:</p>
                <CodeBlock code={S.CDN} title="HTML" />
                <p>
                  The package ships ES modules and CommonJS (<C>import</C> and <C>require</C> both work) with TypeScript types. It needs
                  a global <C>fetch</C>: every browser, Node 18 or newer, Cloudflare Workers, Deno, Bun and React Native have one.
                </p>
              </Section>

              {/* QUICK START */}
              <Section id="quick-start" title="Quick start" lead="From products to a paid order in about 20 lines.">
                <CodeBlock code={S.QUICK_START} />
                <p>
                  Every method returns a promise. Money is in naira as plain numbers (up to 2 decimals); quantities are in pieces. When
                  something goes wrong the promise rejects with a <C>BadeStoreError</C> (see <a href="#errors" className="underline underline-offset-2">Errors</a>).
                </p>
              </Section>

              {/* CONFIGURATION */}
              <Section id="configuration" title="Configuration">
                <CodeBlock code={S.CREATE_OPTIONS} />
                <Table head={["option", "type", "default", "what it does"]} rows={OPTIONS} mono={[0, 1]} />
                <H3 id="storage">Where the session is kept</H3>
                <p>
                  In a browser the signed-in customer&apos;s session is kept in <C>localStorage</C>, so they stay signed in across visits.
                  Use <C>&quot;memory&quot;</C> on shared computers and servers, or give your own storage, for example in a phone app:
                </p>
                <CodeBlock code={S.STORAGE_RN} title="React Native" />
                <H3 id="server">On a server</H3>
                <CodeBlock code={S.STORAGE_SERVER} title="Next.js server component" />
                <Note>Never share a signed-in store object between visitors on a server: create one per request.</Note>
              </Section>

              {/* STORE */}
              <Section id="store" title="The store" lead="Name, contact, look and the choices the business offers.">
                <CodeBlock code={S.STORE_INFO} />
                <p>
                  <C>storefront</C> carries what the business set up for its BADE Store: brand colour, tagline, banners, its About,
                  Contact, Shipping, Returns and Terms pages, bank details for transfers, social links and SEO text. Use them so your site
                  matches the business&apos;s settings without asking it twice.
                </p>
                <CodeBlock code={S.STORE_OPTIONS} title="Delivery, payment and cancellation choices" />
              </Section>

              {/* CATALOGUE */}
              <Section id="catalogue" title="Products and categories" lead="Only products the business sells online, with a price on its store price list.">
                <CodeBlock code={S.PRODUCTS_LIST} />
                <Table head={["query", "type", "meaning"]} rows={PRODUCT_QUERY} mono={[0, 1]} />
                <H3 id="product-shape">A product</H3>
                <CodeBlock code={S.PRODUCT_SHAPE} title="Product" />
                <ul className="list-disc space-y-2 pl-5">
                  <li><C>price.unit</C> is one piece at full price; <C>price.now</C> is what a piece costs today with the best automatic promotion.</li>
                  <li><C>offer</C> describes a &quot;buy X, get Y free&quot; promotion: the free pieces are added when the order is placed.</li>
                  <li><C>stockLeft</C> is only given when stock is low; otherwise <C>inStock</C> says whether there&apos;s enough.</li>
                </ul>
                <H3 id="product-card">Showing products</H3>
                <CodeBlock code={S.PRODUCT_CARD} title="A product card" />
                <CodeBlock code={S.PRODUCTS_PAGING} title="Paging and search" />
                <CodeBlock code={S.PRODUCT_PAGE} title="A product page and a category menu" />
              </Section>

              {/* QUOTE */}
              <Section id="quote" title="Prices and the quote" lead="Ask BADE what an order costs before the shopper orders.">
                <p>
                  Coupons, minimum-order and minimum-quantity promotions, buy-X-get-Y and free delivery depend on the whole order, so a
                  product&apos;s <C>price.now</C> alone isn&apos;t enough for a cart total. The quote calculates the order exactly as
                  checkout will charge it, for signed-in customers and guests alike.
                </p>
                <CodeBlock code={S.QUOTE} />
                <CodeBlock code={S.QUOTE_SHAPE} title="Quote" />
                <p>A bad coupon never makes the quote fail: <C>coupon.ok</C> is false and <C>coupon.error</C> says why.</p>
                <CodeBlock code={S.QUOTE_COUPON} title="A live coupon box" />
              </Section>

              {/* ACCOUNTS */}
              <Section id="accounts" title="Customer accounts" lead="Customers belong to the business: they're its customers in the ERP.">
                <H3 id="register">Creating an account</H3>
                <CodeBlock code={S.REGISTER} />
                <H3 id="login">Signing in and out</H3>
                <CodeBlock code={S.LOGIN} />
                <H3 id="profile">The customer&apos;s details</H3>
                <CodeBlock code={S.PROFILE} />
                <H3 id="sessions">Sessions</H3>
                <CodeBlock code={S.SESSION_EVENTS} />
              </Section>

              {/* GOOGLE */}
              <Section id="google" title="Sign in with Google" lead="One tap for the shopper; no Google setup for you.">
                <p>
                  Google only accepts sign-ins from addresses registered with it, so BADE runs the Google button on its own sign-in page
                  and hands the result back to your site with a one-time code (valid for 2 minutes, once, for your address only). It works
                  on every address listed on the store&apos;s Developers card.
                </p>
                <CodeBlock code={S.GOOGLE_REDIRECT} title="With BADE's sign-in page (recommended)" />
                <p>
                  A shopper new to the store first gets <C>needsDetails: true</C> with their name and email from Google: ask for a phone
                  number and delivery address, then call <C>auth.google</C> again with the same credential.
                </p>
                <CodeBlock code={S.GOOGLE_OWN_BUTTON} title="Your own Google button (only on addresses BADE registered)" />
              </Section>

              {/* CART */}
              <Section id="cart" title="The cart" lead="Signed-in customers have a cart kept by BADE, so it follows them across devices.">
                <CodeBlock code={S.CART} />
                <CodeBlock code={S.CART_ADD} title="Adding to the cart, the robust way" />
                <Note tone="blue">
                  Guests don&apos;t have a server cart: keep their items in your app (for example in <C>localStorage</C>) and price them
                  with <C>store.quote()</C>.
                </Note>
              </Section>

              {/* CHECKOUT */}
              <Section id="checkout" title="Checkout and payment" lead="Three ways to pay; the business chooses which it offers.">
                <Table head={["paymentMethod", "what it is", "how it works"]} rows={METHODS} mono={[0]} />
                <p>Offer only what <C>store.paymentOptions()</C> lists. Online payments go to the business&apos;s own Paystack account.</p>
                <H3 id="paystack">Paystack</H3>
                <CodeBlock code={S.CHECKOUT_PAYSTACK} />
                <p>
                  <C>returnUrl</C> must be a page on one of the store&apos;s web addresses. It&apos;s signed into the payment link, so it
                  can&apos;t be changed. After paying, the shopper lands on it with <C>?bade_order=…&amp;bade_payment=…</C>:
                </p>
                <CodeBlock code={S.THANKS} title="Your thank-you page" />
                <p>
                  <C>bade_payment</C> is <C>posted</C>, <C>already</C> or <C>received</C> when the money arrived; anything else means it
                  didn&apos;t, and <C>order.payUrl</C> lets them try again. Without a <C>returnUrl</C> the shopper ends on BADE&apos;s pay page.
                </p>
                <H3 id="transfer">Bank transfer</H3>
                <CodeBlock code={S.CHECKOUT_TRANSFER} />
                <H3 id="cod">Cash on delivery</H3>
                <CodeBlock code={S.CHECKOUT_COD} />
                <H3 id="checkout-errors">When checkout fails</H3>
                <CodeBlock code={S.CHECKOUT_ERRORS} />
              </Section>

              {/* GUEST */}
              <Section id="guest-checkout" title="Guest checkout" lead="Buying without an account, safely.">
                <Steps
                  items={[
                    ["Bot check", "BADE's Cloudflare check runs in a small frame on your page and hands you a token."],
                    ["Email code", "guest.sendCode emails a 6-digit code to the shopper."],
                    ["Confirm", "guest.verify confirms it; the SDK keeps the guest token for this checkout."],
                    ["Order", "guest.checkout places the order; keep the orderToken to open it later."],
                  ]}
                />
                <CodeBlock code={S.GUEST_FULL} title="The whole flow" />
                <CodeBlock code={S.GUEST_ORDER} title="Afterwards" />
                <p>
                  The bot-check frame is <C>{"https://accounts.badesolutions.com.ng/connect/check?origin=…&store=…"}</C> (about 300×70). It
                  only hands its token to the store&apos;s own addresses. <C>guest.mountCaptcha</C> creates it for you, and{" "}
                  <C>guest.captchaUrl()</C> with <C>guest.onCaptcha()</C> let you place it yourself.
                </p>
              </Section>

              {/* ORDERS */}
              <Section id="orders" title="Orders and cancelling">
                <CodeBlock code={S.ORDERS} />
                <CodeBlock code={S.ORDER_SHAPE} title="Order" />
                <Table
                  head={["status", "meaning"]}
                  rows={[
                    ["awaiting_payment", "Placed with Paystack and not paid yet; the business doesn't see it until it is."],
                    ["received", "The business has it and hasn't confirmed it yet."],
                    ["confirmed", "The business accepted it."],
                    ["invoiced", "Invoiced: on its way, or delivered."],
                    ["cancelled", "Cancelled by the customer or the business."],
                  ]}
                />
                <H3 id="cancel">Cancelling</H3>
                <ul className="list-disc space-y-2 pl-5">
                  <li><C>canCancel: &quot;cancel&quot;</C>: not confirmed yet, so it&apos;s cancelled at once.</li>
                  <li><C>canCancel: &quot;request&quot;</C>: confirmed, so cancelling asks the business, which approves or declines; the customer is emailed either way.</li>
                  <li><C>canCancel: null</C>: no cancelling (already cancelled, a request is open, or one was declined).</li>
                  <li>If they had paid, <C>cancellation.refundDue</C> is true and the business refunds them.</li>
                </ul>
                <CodeBlock code={S.CANCEL} />
              </Section>

              {/* REACT */}
              <Section id="react" title="React and Next.js" lead="A provider and hooks that load, cache and refresh for you.">
                <Table
                  head={["hook", "gives you"]}
                  rows={[
                    ["useStore()", "The store object, for any method."],
                    ["useSignedIn()", "true / false, updated on sign-in, sign-out and ended sessions."],
                    ["useCustomer()", "{ data: Customer, signedIn, loading, error, refresh }"],
                    ["useProducts(query)", "{ data: Product[], page, pages, total, loading, error, refresh }, re-loaded when the query changes."],
                    ["useProduct(id)", "{ data: Product, loading, error }"],
                    ["useCategories()", "{ data: Category[], loading, error }"],
                    ["useQuote(request)", "{ data: Quote, loading, error }, re-quoted 300 ms after the request stops changing."],
                    ["useCart()", "{ cart, count, add, update, remove, refresh, loading, error }: one cart shared by every component."],
                  ]}
                />
                <CodeBlock code={S.REACT_SETUP} title="Setup" />
                <CodeBlock code={S.REACT_PRODUCTS} title="A shop page" />
                <CodeBlock code={S.REACT_CART} title="Cart badge, add button and a live total" />
                <CodeBlock code={S.REACT_ACCOUNT} title="Account menu" />
                <H3 id="nextjs">Next.js: render products on the server</H3>
                <p>
                  Product and category pages render best on the server (fast, and search engines see them). Use a fresh store object
                  with <C>storage: &quot;memory&quot;</C> there, and the hooks in client components for the cart and the customer.
                </p>
                <CodeBlock code={S.NEXT_SERVER} title="app/product/[id]/page.jsx" />
                <Note tone="green">
                  A complete Next.js shop (catalogue, product pages, cart, Google sign-in, Paystack checkout, guest checkout, orders) and a
                  single-file HTML shop come with the SDK in its <C>examples</C> folder.
                </Note>
              </Section>

              {/* EVENTS */}
              <Section id="events" title="Events">
                <p>Listen for sign-in changes and cart changes from anywhere, without a framework:</p>
                <CodeBlock code={S.EVENTS} />
              </Section>

              {/* ERRORS */}
              <Section id="errors" title="Errors" lead="One error type, stable codes, messages you can show.">
                <CodeBlock code={S.ERRORS_JS} />
                <Table head={["code", "when", "what to do"]} rows={ERRORS} />
                <CodeBlock code={S.ERRORS_GLOBAL} title="One place for friendly messages" />
              </Section>

              {/* TYPESCRIPT */}
              <Section id="typescript" title="TypeScript">
                <p>Every shape on this page is exported as a type:</p>
                <CodeBlock code={S.TYPES} title="TypeScript" />
              </Section>

              {/* LIMITS */}
              <Section id="limits" title="Limits and security">
                <ul className="list-disc space-y-2 pl-5">
                  <li>Each visitor can make 1,500 requests per store every 15 minutes; each store 30,000 in total.</li>
                  <li>
                    Sign-in: 10 tries per visitor every 15 minutes, and after 5 wrong passwords an account pauses for 15 minutes.
                    Registration: 5 an hour per visitor. Checkout: 20 an hour per visitor. Guest codes: 5 an hour per email and per visitor.
                  </li>
                  <li>Over a limit, calls fail with <C>RATE_LIMITED</C> and <C>err.retryAfter</C> says how long to wait.</li>
                  <li>
                    Browsers can only call a store from the web addresses its business lists (up to 10). The store id isn&apos;t a secret;
                    that list is what stops other sites using the store.
                  </li>
                  <li>Each store only ever sees its own products, customers and orders.</li>
                  <li>Prices, discounts and totals are always calculated by BADE: nothing a browser sends can change what a shopper pays.</li>
                  <li>Sessions are personal: never log them or send them anywhere but BADE. On shared computers, use <C>storage: &quot;memory&quot;</C>.</li>
                </ul>
              </Section>

              {/* HTTP */}
              <Section id="http-api" title="HTTP API" lead="The SDK is a thin layer over the Store API, which any language can call.">
                <ul className="list-disc space-y-2 pl-5">
                  <li>Base address: <C>{S.API_BASE}</C></li>
                  <li>Every request sends <C>X-Store-Id: YOUR_STORE_ID</C>.</li>
                  <li>Signed-in calls send <C>Authorization: Bearer SESSION</C> (from <C>/auth/login</C> or <C>/auth/google</C>).</li>
                  <li>Guest calls send <C>X-Guest-Token</C> (from <C>/guest/verify</C>).</li>
                  <li>JSON in and out. Errors are <C>{'{ "error": { "code", "message" } }'}</C>. Lists are <C>{"{ data, page, limit, total, pages }"}</C>.</li>
                  <li>Every answer carries <C>X-Store-Api-Version: 1</C>.</li>
                </ul>
                <CodeBlock code={S.CURL} title="Shell" />
                <Table head={["method", "path", "what", "SDK"]} rows={ENDPOINTS} mono={[0, 1, 3]} />
              </Section>

              {/* VERSIONS */}
              <Section id="versions" title="Versions and help">
                <p>
                  The SDK follows semantic versioning and the API carries a version. Within 1.x we only add things: new fields, new
                  methods, new error codes. Anything that would break your code comes as SDK 2.0 with a new API version, and 1.x keeps
                  working alongside it.
                </p>
                <p>
                  Questions, or need help with a build?{" "}
                  <Link href="/About_Us" className="underline underline-offset-2">Contact BADE</Link>.
                </p>
              </Section>
            </div>
          </article>
        </div>
      </main>

      <Footer1 />
    </div>
  );
}
