// Public developer page for the BADE Store SDK (@bade/store-sdk) and the Store API v1.
// Server-rendered for search; only the code blocks' Copy buttons run in the browser.
//
// The API it describes: backend routes/storeV1.js, docs/store-api-v1.md. Keep the two in step:
// the SDK method names below are the 1.0 interface the package is built to.

import Link from "next/link";
import Nav1 from "../Components/Nav1";
import Footer1 from "../Components/Footer1";
import { Badge } from "@/components/ui/badge";
import CodeBlock from "./CodeBlock";

const API_BASE = "https://api.badesolutions.com.ng/v1/store";

const SECTIONS = [
  ["how-it-works", "How it works"],
  ["quick-start", "Quick start"],
  ["products", "Products"],
  ["quote", "Prices and the quote"],
  ["accounts", "Customer accounts"],
  ["cart", "Cart"],
  ["checkout", "Checkout"],
  ["guest-checkout", "Guest checkout"],
  ["orders", "Orders and cancelling"],
  ["react", "React hooks"],
  ["errors", "Errors"],
  ["limits", "Limits and security"],
  ["http-api", "HTTP API"],
  ["versions", "Versions"],
];

/* ---------- code samples ---------- */

const INSTALL = `npm install @bade/store-sdk`;

const CREATE = `import { createStore } from "@bade/store-sdk";

const store = createStore({
  storeId: "YOUR_STORE_ID", // ERP → Settings → Online store → Developers
});

const info = await store.info();
// { id, name, logo, contact, currency: "NGN", paymentMethods, googleSignIn, googleClientId }`;

const PRODUCTS = `const page = await store.products.list({
  q: "hair cream",          // search (optional)
  category: "Hair care",    // optional
  sort: "price-asc",        // newest | price-asc | price-desc | name
  page: 1,
  limit: 24,                // at most 100
});
// { data: [Product], page, limit, total, pages }

const product = await store.products.get(productId);
const categories = await store.categories(); // [{ name, products }]`;

const PRODUCT_SHAPE = `{
  "id": "6a66bb97…",
  "name": "ASTRO ANTI DANDRUFF HAIR CREAM 50ML X 48",
  "description": "…",
  "category": "Hair care",
  "image": "https://…",
  "images": ["https://…"],
  "piecesPerCarton": 48,
  "price": {
    "available": true,
    "unit": 465.47,       // one piece at full price
    "now": 418.92,        // one piece today, with the best automatic promotion
    "discount": 46.55,
    "percentOff": 10,
    "label": "December sale",
    "endsAt": "2026-12-31",
    "currency": "NGN"
  },
  "inStock": true,
  "stockLeft": null,      // only given when 10 or fewer are left
  "leadTime": null
}`;

const QUOTE = `const quote = await store.quote({
  items: [
    { productId: "6a66bb97…", quantity: 12 },
    { productId: "6a66bc01…", quantity: 3 },
  ],
  coupon: "DEC10",            // optional
  deliveryOptionId: optionId, // optional, from store.deliveryOptions()
});

quote.total;          // what checkout will charge, delivery included
quote.coupon?.ok;     // false when the code can't be used…
quote.coupon?.error;  // …and this says why. A bad coupon never fails the quote.`;

const DELIVERY = `const options = await store.deliveryOptions();
// [{ id, name, price }], cheapest first.
// A single { id: null, name: "Pickup", price: 0 } means pickup only.

const pay = await store.paymentOptions();
// { signedIn: ["cod", "transfer", "paystack"], guest: ["transfer", "paystack"] }`;

const ACCOUNTS = `// New customer: BADE emails them a link to set their password.
await store.auth.register({ name, email, phone, address });

// Sign in. The SDK keeps the session for you.
const { customer } = await store.auth.login({ email, password });

store.isSignedIn();            // true
await store.me.get();          // { id, name, email, phone, deliveryAddress, billingAddress }
await store.me.update({ phone: "0803…", deliveryAddress: "…" });

await store.auth.forgotPassword(email); // same answer whether or not the email has an account
await store.auth.logout();`;

const GOOGLE = `// credential: the ID token from Google Identity Services,
// using info.googleClientId from store.info().
const result = await store.auth.google({ credential });

if (result.needsDetails) {
  // A shopper new to this store: ask for phone and address,
  // then send them with the same credential.
  await store.auth.google({ credential, phone, address });
}`;

const STORAGE = `// In the browser the session is kept in localStorage.
// Elsewhere (React Native, a server, tests) pass your own storage:
const store = createStore({
  storeId: "YOUR_STORE_ID",
  storage: {
    get: (key) => SecureStore.getItemAsync(key),
    set: (key, value) => SecureStore.setItemAsync(key, value),
    remove: (key) => SecureStore.deleteItemAsync(key),
  },
});
// or storage: "memory" to keep nothing between page loads.`;

const CART = `let cart = await store.cart.get();
cart = await store.cart.add(productId, 12);
cart = await store.cart.update(cart.items[0].id, 24);
cart = await store.cart.remove(cart.items[0].id);

// { id, items: [{ id, productId, name, image, quantity, unitPrice,
//                 discountEach, promotion, total }],
//   subTotal, discount, total, currency, notice }
// The cart is re-priced every time it is read. notice names any item removed
// because it is no longer sold online.`;

const CHECKOUT = `const { order, payUrl } = await store.checkout({
  paymentMethod: "paystack",   // "cod" | "transfer" | "paystack"
  deliveryOptionId: optionId,
  coupon: "DEC10",
});

if (payUrl) window.location.href = payUrl; // Paystack: the order reaches the business once paid`;

const TRANSFER = `// Bank transfer: upload the receipt first (JPG or PNG, up to 5 MB).
const { url } = await store.receipts.upload(file); // a File, Blob or "data:image/…;base64,…"

await store.checkout({ paymentMethod: "transfer", receiptUrl: url, deliveryOptionId });`;

const GUEST = `// 1. Email a 6-digit code. captchaToken comes from the Cloudflare Turnstile widget.
await store.guest.sendCode({ email, captchaToken });

// 2. Confirm it. The SDK keeps the guest token for this checkout.
await store.guest.verify({ email, code });

// 3. Place the order (guests pay by transfer or Paystack).
const { order, orderToken, payUrl } = await store.guest.checkout({
  name, phone, address,
  items: [{ productId, quantity: 6 }],
  paymentMethod: "paystack",
  deliveryOptionId,
  coupon,
});

// Keep orderToken (it is also in the shopper's email): it opens the order later.
const again = await store.guest.orders.get(orderToken);`;

const ORDERS = `const { data } = await store.orders.list({ page: 1, limit: 20 });
const order = await store.orders.get(orderId);

if (order.canCancel) {
  const reasons = await store.cancellationReasons(); // the business's own list
  const r = await store.orders.cancel(orderId, reasons[0]); // or "Other: <their words>"
  r.result; // "cancelled" | "requested"
}

// Guests: store.guest.orders.cancel(orderToken, reason)`;

const ORDER_SHAPE = `{
  "id": "…", "reference": "…",
  "status": "awaiting_payment | received | confirmed | invoiced | cancelled",
  "placedAt": "2026-12-04T10:15:00.000Z",
  "items": [Line], "subTotal": 0, "discount": 0, "deliveryFee": 0,
  "total": 0,            // everything, delivery included
  "currency": "NGN",
  "delivery": { "method": "…", "address": "…" },
  "paymentMethod": "paystack", "payUrl": null,
  "canCancel": "cancel | request | null",
  "cancellation": null
}`;

const REACT = `import { createStore } from "@bade/store-sdk";
import { StoreProvider, useProducts, useCart, useQuote } from "@bade/store-sdk/react";

const store = createStore({ storeId: "YOUR_STORE_ID" });

export default function App() {
  return (
    <StoreProvider store={store}>
      <Shop />
    </StoreProvider>
  );
}

function Shop() {
  const { data, loading, error } = useProducts({ category: "Hair care", limit: 24 });
  const cart = useCart(); // { cart, add, update, remove, loading, error }

  if (loading) return <p>Loading…</p>;
  if (error) return <p>{error.message}</p>;

  return data.map((p) => (
    <button key={p.id} disabled={!p.inStock} onClick={() => cart.add(p.id, 1)}>
      {p.name}: ₦{p.price.now.toLocaleString()}
    </button>
  ));
}

function Total({ items, coupon }) {
  const { data: quote } = useQuote({ items, coupon }); // re-quotes when the items change
  return <strong>₦{quote?.total.toLocaleString()}</strong>;
}`;

const ERRORS_JS = `import { BadeStoreError } from "@bade/store-sdk";

try {
  await store.cart.add(productId, 500);
} catch (err) {
  if (err instanceof BadeStoreError && err.code === "OUT_OF_STOCK") {
    showMessage(err.message); // plain words, safe to show the shopper
  } else {
    throw err;
  }
}`;

const CURL = `curl ${API_BASE}/products?limit=5 \\
  -H "X-Store-Id: YOUR_STORE_ID"

curl -X POST ${API_BASE}/auth/login \\
  -H "X-Store-Id: YOUR_STORE_ID" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"ada@example.com","password":"…"}'
# → { "session": "…", "customer": { … } }

curl ${API_BASE}/cart \\
  -H "X-Store-Id: YOUR_STORE_ID" \\
  -H "Authorization: Bearer SESSION"`;

/* ---------- tables ---------- */

const ERRORS = [
  ["STORE_ID_REQUIRED", "No store ID, or not a valid one."],
  ["STORE_UNAVAILABLE", "The store isn't selling online right now (no online store, or its subscription has ended)."],
  ["ORIGIN_NOT_ALLOWED", "A browser called from a web address the business hasn't allowed."],
  ["SIGN_IN_REQUIRED", "The call needs a signed-in customer."],
  ["SESSION_EXPIRED", "The session has ended. Sign in again."],
  ["UNAUTHORIZED", "Wrong email or password, or a bad guest or Google token."],
  ["BAD_REQUEST", "Something sent is missing or invalid. The message says what."],
  ["NOT_FOUND", "No such product, order or endpoint."],
  ["ALREADY_IN_CART", "The product is already in the cart. Change its quantity instead."],
  ["CART_EMPTY", "Checkout with nothing in the cart."],
  ["COUPON_INVALID", "The coupon can't be used. The message says why."],
  ["OUT_OF_STOCK", "Not enough in stock, or no longer sold online."],
  ["NOT_CANCELLABLE", "The order can't be cancelled, or a request is already open."],
  ["FORBIDDEN", "Not allowed, for example a deactivated account."],
  ["RATE_LIMITED", "Too many requests. Wait and try again."],
  ["SERVER_ERROR", "Something went wrong on BADE's side."],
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
  ["POST", "/auth/logout", "Sign out", "store.auth.logout()"],
  ["POST", "/auth/password/forgot", "Reset email", "store.auth.forgotPassword()"],
  ["GET · PATCH · DELETE", "/me", "The customer", "store.me.get() · update() · delete()"],
  ["GET", "/cart", "The cart", "store.cart.get()"],
  ["POST", "/cart/items", "Add to cart", "store.cart.add()"],
  ["PATCH · DELETE", "/cart/items/:itemId", "Change or remove", "store.cart.update() · remove()"],
  ["POST", "/receipts", "Upload a transfer receipt", "store.receipts.upload()"],
  ["POST", "/checkout", "Place the order", "store.checkout()"],
  ["POST", "/guest/code · /guest/verify", "Guest email code", "store.guest.sendCode() · verify()"],
  ["POST", "/guest/receipts", "Guest receipt", "store.guest.receipts.upload()"],
  ["POST", "/guest/checkout", "Guest order", "store.guest.checkout()"],
  ["GET", "/orders · /orders/:id", "Customer's orders", "store.orders.list() · get()"],
  ["POST", "/orders/:id/cancel", "Cancel or request", "store.orders.cancel()"],
  ["GET · POST", "/guest/orders/:orderToken (/cancel)", "Guest order", "store.guest.orders.get() · cancel()"],
];

/* ---------- small pieces ---------- */

function Section({ id, title, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-zinc-200 py-10 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-4 space-y-4 text-[15px] leading-7 text-zinc-700">{children}</div>
    </section>
  );
}

function C({ children }) {
  return <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px] text-zinc-900">{children}</code>;
}

function Note({ children }) {
  return <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{children}</div>;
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
              <Badge variant="outline">Preview · 1.0 coming soon</Badge>
            </div>
            <h1 className="mt-5 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Build your own store on BADE
            </h1>
            <p className="mt-5 max-w-2xl text-base text-zinc-600 sm:text-lg">
              <span className="font-mono text-zinc-900">@bade/store-sdk</span> lets you build a website or shopping app on a
              BADE business&apos;s products, prices, promotions and stock. Customers, orders and payments land in the
              business&apos;s ERP, the same as orders from its BADE Store.
            </p>
            <div className="mt-8 max-w-xl">
              <CodeBlock code={INSTALL} title="Terminal" />
            </div>
            <p className="mt-2 text-sm text-zinc-500">
              The SDK comes free with the Online store app. Prefer plain HTTP? See the{" "}
              <a href="#http-api" className="underline underline-offset-2 hover:text-zinc-900">HTTP API</a>.
            </p>
          </div>
        </section>

        <div className="grid w-full gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-12">
          {/* CONTENTS */}
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24">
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

          <article className="min-w-0">
            <Note>
              This is a preview. The package is being prepared for its first release and details may still change
              before 1.0. After 1.0, nothing changes in a way that breaks your code without a new major version.
            </Note>

            <div className="mt-10">
              <Section id="how-it-works" title="How it works">
                <ol className="grid gap-4 sm:grid-cols-3">
                  {[
                    ["1. Get the store ID", "In the ERP, open Settings → Online store → Developers. The store ID is public: it only says which store to use."],
                    ["2. Allow your web address", "On the same card, add the address your site runs on (https, or http://localhost while you build). Phone apps and servers don't need this."],
                    ["3. Build", "Install the SDK, create a store with the ID, and list products, take orders and sign customers in."],
                  ].map(([t, d]) => (
                    <li key={t} className="rounded-lg border border-zinc-200 p-4">
                      <p className="font-medium text-zinc-900">{t}</p>
                      <p className="mt-2 text-sm text-zinc-600">{d}</p>
                    </li>
                  ))}
                </ol>
                <p>
                  The business keeps control: its prices, promotions, coupons, delivery fees, payment methods and stock all
                  come from BADE, and every order shows up in its ERP to confirm and invoice. Your code never sees cost
                  prices, trade price lists, suppliers or exact stock levels.
                </p>
                <p>
                  Don&apos;t want to build anything? Every business with the Online store app already gets a ready-made
                  BADE Store at <C>yourname.badesolutions.com.ng</C>, or on its own domain.
                </p>
              </Section>

              <Section id="quick-start" title="Quick start">
                <CodeBlock code={CREATE} />
                <p>
                  Every method returns a promise. Money is in naira as plain numbers (up to 2 decimals), and quantities are
                  in pieces. When something goes wrong the promise rejects with a <C>BadeStoreError</C>; see{" "}
                  <a href="#errors" className="underline underline-offset-2">Errors</a>.
                </p>
              </Section>

              <Section id="products" title="Products">
                <p>Only products the business sells online, with a price on its store price list, are listed.</p>
                <CodeBlock code={PRODUCTS} />
                <p>A product looks like this:</p>
                <CodeBlock code={PRODUCT_SHAPE} title="Product" />
              </Section>

              <Section id="quote" title="Prices and the quote">
                <p>
                  <C>price.now</C> already includes the best automatic promotion. Coupons, buy-X-get-Y, minimum-order and
                  minimum-quantity promotions depend on the whole order, so ask for a quote to show the cart and checkout
                  total. It works for signed-in customers and guests alike, and checkout charges exactly what the quote
                  says.
                </p>
                <CodeBlock code={QUOTE} />
                <CodeBlock code={DELIVERY} title="Delivery and payment choices" />
              </Section>

              <Section id="accounts" title="Customer accounts">
                <p>
                  Customers belong to the business: they are its customers in the ERP. A session ends when the customer
                  signs out or signs in on another device.
                </p>
                <CodeBlock code={ACCOUNTS} />
                <h3 className="pt-2 text-lg font-semibold text-zinc-900">Sign in with Google</h3>
                <p>
                  Show Google&apos;s button only when <C>info.googleSignIn</C> is true, and use <C>info.googleClientId</C>.
                </p>
                <CodeBlock code={GOOGLE} />
                <Note>
                  Google only accepts sign-ins from web addresses BADE has registered with it. Email and password work
                  anywhere; to offer Google on your own address, contact BADE support to have it added.
                </Note>
                <h3 className="pt-2 text-lg font-semibold text-zinc-900">Where the session is kept</h3>
                <CodeBlock code={STORAGE} />
              </Section>

              <Section id="cart" title="Cart">
                <p>Signed-in customers have a cart kept by BADE, so it follows them across devices.</p>
                <CodeBlock code={CART} />
                <p>
                  Guests don&apos;t have a server cart: keep their items in your app and use <C>store.quote()</C> to price
                  them.
                </p>
              </Section>

              <Section id="checkout" title="Checkout">
                <p>
                  Offer the payment methods in <C>store.paymentOptions()</C>: <C>cod</C> (cash on delivery, signed-in
                  customers only), <C>transfer</C> (bank transfer with a receipt) and <C>paystack</C> (pay online).
                </p>
                <CodeBlock code={CHECKOUT} />
                <CodeBlock code={TRANSFER} title="Bank transfer" />
              </Section>

              <Section id="guest-checkout" title="Guest checkout">
                <p>
                  Guests confirm their email with a 6-digit code before ordering. The code request needs a Cloudflare
                  Turnstile token, which stops bots from sending emails in the business&apos;s name.
                </p>
                <CodeBlock code={GUEST} />
                <Note>
                  Turnstile only works on web addresses BADE has registered. To take guest orders on your own address,
                  contact BADE support.
                </Note>
              </Section>

              <Section id="orders" title="Orders and cancelling">
                <CodeBlock code={ORDERS} />
                <CodeBlock code={ORDER_SHAPE} title="Order" />
                <ul className="list-disc space-y-2 pl-5">
                  <li>
                    <C>canCancel: &quot;cancel&quot;</C>: the business hasn&apos;t confirmed the order yet, so it is
                    cancelled at once.
                  </li>
                  <li>
                    <C>canCancel: &quot;request&quot;</C>: the order is confirmed, so cancelling sends a request. The
                    business approves or declines it and the customer is emailed either way.
                  </li>
                  <li>
                    <C>canCancel: null</C>: it can&apos;t be cancelled (already cancelled, a request is open, or one was
                    declined).
                  </li>
                  <li>
                    If the customer had paid, <C>cancellation.refundDue</C> is true and the business refunds them.
                  </li>
                </ul>
              </Section>

              <Section id="react" title="React hooks">
                <p>
                  The <C>@bade/store-sdk/react</C> entry adds a provider and hooks for React and Next.js client
                  components. They load, cache and refresh for you.
                </p>
                <CodeBlock code={REACT} title="JSX" />
              </Section>

              <Section id="errors" title="Errors">
                <p>
                  Every failure is a <C>BadeStoreError</C> with a <C>code</C> to act on and a <C>message</C> in plain words
                  you can show the customer.
                </p>
                <CodeBlock code={ERRORS_JS} />
                <div className="overflow-x-auto rounded-lg border border-zinc-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-zinc-50 text-zinc-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">code</th>
                        <th className="px-4 py-2 font-medium">when</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {ERRORS.map(([code, when]) => (
                        <tr key={code}>
                          <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-zinc-900">{code}</td>
                          <td className="px-4 py-2 text-zinc-600">{when}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>

              <Section id="limits" title="Limits and security">
                <ul className="list-disc space-y-2 pl-5">
                  <li>Each visitor can make 1,500 requests per store every 15 minutes; each store 30,000 in total.</li>
                  <li>
                    Sign-in: 10 tries per visitor every 15 minutes, and after 5 wrong passwords an account pauses for 15
                    minutes. Registration: 5 an hour per visitor. Checkout: 20 an hour per visitor. Guest codes: 5 an hour
                    per email and per visitor.
                  </li>
                  <li>Over a limit, calls fail with <C>RATE_LIMITED</C>. Wait and try again.</li>
                  <li>
                    Browsers can only call a store from the web addresses its business allows (up to 10). The store ID
                    isn&apos;t a secret, so this list is what stops other sites using the store.
                  </li>
                  <li>Each store only ever sees its own products, customers and orders.</li>
                  <li>
                    Sessions are personal: never log them or send them anywhere but BADE. On shared computers, use{" "}
                    <C>storage: &quot;memory&quot;</C>.
                  </li>
                </ul>
              </Section>

              <Section id="http-api" title="HTTP API">
                <p>
                  The SDK is a thin layer over the Store API, which any language can call. Base address:{" "}
                  <C>{API_BASE}</C>.
                </p>
                <ul className="list-disc space-y-2 pl-5">
                  <li>Every request sends <C>X-Store-Id: YOUR_STORE_ID</C>.</li>
                  <li>Signed-in calls send <C>Authorization: Bearer SESSION</C>, the session from <C>/auth/login</C> or <C>/auth/google</C>.</li>
                  <li>Guest calls send <C>X-Guest-Token</C>, from <C>/guest/verify</C>.</li>
                  <li>JSON in and out. Errors are <C>{`{ "error": { "code", "message" } }`}</C>. Lists are paged: <C>{`{ data, page, limit, total, pages }`}</C>.</li>
                </ul>
                <CodeBlock code={CURL} title="Shell" />
                <div className="overflow-x-auto rounded-lg border border-zinc-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-zinc-50 text-zinc-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">method</th>
                        <th className="px-4 py-2 font-medium">path</th>
                        <th className="px-4 py-2 font-medium">what</th>
                        <th className="px-4 py-2 font-medium">SDK</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {ENDPOINTS.map(([m, p, w, sdk]) => (
                        <tr key={p + m}>
                          <td className="whitespace-nowrap px-4 py-2 font-mono text-[12px] text-zinc-500">{m}</td>
                          <td className="px-4 py-2 font-mono text-[13px] text-zinc-900">{p}</td>
                          <td className="px-4 py-2 text-zinc-600">{w}</td>
                          <td className="px-4 py-2 font-mono text-[12px] text-zinc-600">{sdk}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>

              <Section id="versions" title="Versions">
                <p>
                  Every answer carries <C>X-Store-Api-Version: 1</C>. Within version 1 we only add things: new fields, new
                  calls, new error codes. Anything that would break your code comes as <C>/v2</C> and a new major version
                  of the SDK, and version 1 keeps working alongside it.
                </p>
                <p>
                  Questions or need a web address registered?{" "}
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
