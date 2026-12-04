// Code samples for the developer page (page.js). Plain strings: template literals inside the
// samples are escaped (\` and \${) so they show as written.

export const API_BASE = "https://api.badesolutions.com.ng/v1/store";

export const INSTALL = {
  npm: "npm install @bade/store-sdk",
  yarn: "yarn add @bade/store-sdk",
  pnpm: "pnpm add @bade/store-sdk",
};

export const CDN = `<script type="module">
  import { createStore } from "https://esm.sh/@bade/store-sdk@1";

  const store = createStore({ storeId: "YOUR_STORE_ID" });
  const { data } = await store.products.list({ limit: 8 });
  document.querySelector("#shop").textContent = data.map((p) => p.name).join(", ");
</script>`;

export const QUICK_START = `import { createStore, BadeStoreError } from "@bade/store-sdk";

// 1. Connect to the business's store
const store = createStore({ storeId: "YOUR_STORE_ID" });

// 2. Show products
const { data: products } = await store.products.list({ limit: 12 });

// 3. Sign a customer in and fill their cart
await store.auth.login({ email: "ada@example.com", password: "••••••••" });
await store.cart.add(products[0].id, 2);

// 4. Price it exactly as checkout will charge it
const quote = await store.quote({ items: [{ productId: products[0].id, quantity: 2 }] });
console.log("Total:", quote.total);

// 5. Pay online with Paystack and come back to your site
const { payUrl } = await store.checkout({
  paymentMethod: "paystack",
  returnUrl: "https://shop.example.com/thanks",
});
window.location.href = payUrl;`;

export const CREATE_OPTIONS = `import { createStore } from "@bade/store-sdk";

const store = createStore({
  storeId: "64f0a1b2c3d4e5f6a7b8c9d0",        // required: from BADE → Settings → Online store → Developers
  storage: "local",                           // "local" (browser default) | "memory" | your own adapter
  onSessionChange: (signedIn) => {            // optional: react to sign-in, sign-out, an ended session
    document.body.dataset.signedIn = String(signedIn);
  },
  // baseUrl: "https://api.badesolutions.com.ng/v1/store",   (default)
  // accountsUrl: "https://accounts.badesolutions.com.ng",   (default)
  // fetch: customFetch,                                       (default: the global fetch)
});

await store.ready;          // the saved session has been read (methods also wait for it)
store.isSignedIn();         // true / false`;

export const STORAGE_RN = `// React Native / Expo: keep the session in the device's secure storage
import * as SecureStore from "expo-secure-store";
import { createStore } from "@bade/store-sdk";

export const store = createStore({
  storeId: "YOUR_STORE_ID",
  storage: {
    get: (key) => SecureStore.getItemAsync(key),
    set: (key, value) => SecureStore.setItemAsync(key, value),
    remove: (key) => SecureStore.deleteItemAsync(key),
  },
});`;

export const STORAGE_SERVER = `// On a server (Next.js server components, route handlers, Express…): a NEW store per request.
// Never keep one signed-in store object shared between visitors.
import { createStore } from "@bade/store-sdk";

export const serverStore = () => createStore({ storeId: process.env.BADE_STORE_ID, storage: "memory" });

// app/page.jsx
export default async function Home() {
  const { data } = await serverStore().products.list({ limit: 12 });
  return <ProductGrid products={data} />;
}`;

export const STORE_INFO = `const info = await store.info();
// {
//   id: "64f0a1…", name: "Mama Nkechi Stores Ltd", logo: "https://…",
//   contact: { email: "hello@example.com", phone: "0803…", address: "12 Allen Ave, Ikeja, Lagos" },
//   currency: "NGN", priceList: "Web Price 1",
//   paymentMethods: { signedIn: ["cod", "transfer", "paystack"], guest: ["transfer", "paystack"] },
//   googleSignIn: true, googleClientId: "…apps.googleusercontent.com",
//   storefront: { colour: "#0f766e", tagline: "…", banners: […], pages: { about, contact, shipping, returns, terms }, bank: {…}, social: {…}, seo: {…} }
// }

document.title = info.name;
footer.innerHTML = \`\${info.contact.address} · \${info.contact.phone} · \${info.contact.email}\`;`;

export const STORE_OPTIONS = `const delivery = await store.deliveryOptions();
// [{ id: "65f1…", name: "Lagos Island", price: 2500 }, { id: "65f2…", name: "Lagos Mainland", price: 3000 }]
// [{ id: null, name: "Pickup", price: 0 }]  ← pickup only

const payment = await store.paymentOptions();
// { signedIn: ["cod", "transfer", "paystack"], guest: ["transfer", "paystack"] }

const reasons = await store.cancellationReasons();
// ["Ordered by mistake", "Found it cheaper elsewhere", "Delivery takes too long"]`;

export const PRODUCTS_LIST = `const page = await store.products.list({
  q: "relaxer",            // search in names (optional)
  category: "Hair care",   // one category (optional)
  sort: "price-asc",       // "newest" (default) | "price-asc" | "price-desc" | "name"
  page: 1,                 // from 1
  limit: 24,               // 1 – 100, default 24
});

page.data;    // Product[]
page.total;   // 57 products match
page.pages;   // 3 pages of 24`;

export const PRODUCTS_PAGING = `// "Load more" paging
let page = 1;
const grid = document.querySelector("#grid");
const more = document.querySelector("#more");

async function loadMore() {
  more.disabled = true;
  const result = await store.products.list({ page, limit: 24, sort: "newest" });
  for (const p of result.data) grid.append(productCard(p));
  page += 1;
  more.hidden = page > result.pages;
  more.disabled = false;
}
more.addEventListener("click", loadMore);
loadMore();

// Search as the shopper types (wait for a pause, so you don't send a request per key)
let timer;
search.addEventListener("input", (e) => {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const { data } = await store.products.list({ q: e.target.value, limit: 24 });
    grid.replaceChildren(...data.map(productCard));
  }, 300);
});`;

export const PRODUCT_CARD = `const naira = (n) => "₦" + n.toLocaleString("en-NG");

function productCard(p) {
  const el = document.createElement("article");
  el.innerHTML = \`
    <img src="\${p.image}" alt="\${p.name}" loading="lazy" />
    <h3>\${p.name}</h3>
    <p class="price">
      \${naira(p.price.now)}
      \${p.price.discount ? \`<s>\${naira(p.price.unit)}</s> <span>-\${p.price.percentOff}%</span>\` : ""}
    </p>
    \${p.price.label ? \`<p class="promo">\${p.price.label} · ends \${p.price.endsAt}</p>\` : ""}
    \${p.offer ? \`<p class="offer">Buy \${p.offer.buy}, get \${p.offer.get} free</p>\` : ""}
    \${p.stockLeft ? \`<p class="low">Only \${p.stockLeft} left</p>\` : ""}
    <button \${p.inStock ? "" : "disabled"}>\${p.inStock ? "Add to cart" : "Out of stock"}</button>\`;
  el.querySelector("button").onclick = () => addToCart(p.id);
  return el;
}`;

export const PRODUCT_SHAPE = `{
  "id": "65b2c3d4e5…",
  "name": "SHEA GLOW HAIR CREAM 250ML X 24",
  "description": "Nourishing shea butter hair cream…",
  "category": "Hair care",
  "image": "https://…/shea-glow.jpg",
  "images": ["https://…/shea-glow.jpg", "https://…/shea-glow-back.jpg"],
  "piecesPerCarton": 24,
  "price": {
    "available": true,       // sold online (it has a price on the store's price list)
    "unit": 2500,            // one piece at full price
    "now": 2250,            // one piece today, with the best automatic promotion
    "discount": 250,         // unit − now
    "percentOff": 10,
    "label": "December sale",
    "endsAt": "2026-12-31",
    "currency": "NGN"
  },
  "offer": { "buy": 10, "get": 1, "sameProduct": true, "name": "", "endsAt": null },
  "inStock": true,
  "stockLeft": null,         // a number only when 10 or fewer pieces are left
  "leadTime": null
}`;

export const PRODUCT_PAGE = `// One product, e.g. on /product/:id
import { BadeStoreError } from "@bade/store-sdk";

try {
  const p = await store.products.get(productId);
  render(p);
} catch (err) {
  if (err instanceof BadeStoreError && err.code === "NOT_FOUND") showNotFound(); // gone, or no longer sold online
  else throw err;
}

// Category menu
const categories = await store.categories();
// [{ name: "Hair care", products: 42 }, { name: "Skin care", products: 17 }]
menu.innerHTML = categories
  .map((c) => \`<a href="/shop?category=\${encodeURIComponent(c.name)}">\${c.name} (\${c.products})</a>\`)
  .join("");`;

export const QUOTE = `const quote = await store.quote({
  items: [
    { productId: "65b2c3d4e5…", quantity: 12 },
    { productId: "65b2c3d4f6…", quantity: 3 },
  ],
  coupon: "DEC10",               // optional
  deliveryOptionId: "65f1…",     // optional: from store.deliveryOptions()
});`;

export const QUOTE_SHAPE = `{
  "lines": [
    { "productId": "65b2c3d4e5…", "name": "SHEA GLOW HAIR CREAM", "available": true, "quantity": 12,
      "unit": 2500, "discountEach": 250, "price": 2250, "lineTotal": 27000,
      "discount": 3000, "promo": "December sale", "inStock": true }
  ],
  "subTotal": 7700,
  "discount": 1100,              // promotions + coupon
  "shippingFee": 2500,
  "freeDelivery": false,         // true when a promotion makes delivery free
  "total": 9100,                 // what checkout will charge
  "coupon": { "code": "DEC10", "ok": true, "error": null, "ruleIds": ["…"] }
}`;

export const QUOTE_COUPON = `// A coupon box that tells the shopper at once whether the code works
couponInput.addEventListener("change", async () => {
  const quote = await store.quote({ items: cartItems(), coupon: couponInput.value.trim(), deliveryOptionId });
  if (quote.coupon && !quote.coupon.ok) {
    couponMessage.textContent = quote.coupon.error;       // "This code has expired." / "Needs an order of at least ₦20,000."
  } else if (quote.coupon) {
    couponMessage.textContent = \`Code applied: you save ₦\${quote.discount.toLocaleString()}\`;
  }
  totalEl.textContent = "₦" + quote.total.toLocaleString();
});`;

export const REGISTER = `// 1. New customer: BADE emails them a link to set their password
await store.auth.register({
  name: "Ada Obi",
  email: "ada@example.com",
  phone: "08030000000",
  address: "12 Allen Avenue, Ikeja, Lagos",
});
showMessage("Check your email to finish creating your account.");
// The answer is the same whether or not the email already has an account (privacy):
// an existing customer is emailed "you already have an account — sign in or reset your password".`;

export const LOGIN = `import { BadeStoreError } from "@bade/store-sdk";

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const { customer } = await store.auth.login({ email: emailInput.value, password: passwordInput.value });
    greet(customer.name);                 // the session is saved for you
  } catch (err) {
    if (!(err instanceof BadeStoreError)) throw err;
    if (err.code === "UNAUTHORIZED") showError("Wrong email or password.");
    else if (err.code === "RATE_LIMITED") showError(\`Too many tries. Wait \${err.retryAfter ?? 60} seconds.\`);
    else if (err.code === "FORBIDDEN") showError(err.message);   // e.g. a blocked account
    else showError(err.message);
  }
});

// Forgot password: same answer whether or not the email has an account
await store.auth.forgotPassword("ada@example.com");

// Sign out on this device
await store.auth.logout();`;

export const PROFILE = `const me = await store.me.get();
// { id, name: "Ada Obi", email: "ada@example.com", phone: "0803…", deliveryAddress: "…", billingAddress: "…" }

await store.me.update({ phone: "08099999999", deliveryAddress: "4 Admiralty Way, Lekki, Lagos" });

// Delete the account (orders stay with the business), then the SDK signs out
await store.me.delete();`;

export const SESSION_EVENTS = `// Keep your header in step with sign-in and sign-out anywhere in the app
store.on("session", async (signedIn) => {
  if (signedIn) {
    const me = await store.me.get();
    header.textContent = \`Hi \${me.name}\`;
  } else {
    header.textContent = "Sign in";
  }
});

// A session ends when the customer signs in on another device. The next signed-in call then
// fails with SESSION_EXPIRED, the SDK forgets the session and "session" fires with false.`;

export const GOOGLE_REDIRECT = `// On your sign-in page: send the shopper to BADE's Google page
googleButton.onclick = () => {
  window.location.href = store.auth.googleSignInUrl({
    returnUrl: "https://shop.example.com/login",   // default: this page
    mode: "signin",                                // or "signup"
  });
};

// When they come back (?bade_code=… is added to your returnUrl), on page load:
const result = await store.auth.completeGoogleSignIn();   // null when there's no code
if (result && !result.needsDetails) {
  window.location.href = "/";                              // signed in
}
if (result && result.needsDetails) {
  // new to this store: ask for phone and address, then send them with the same credential
  const { phone, address } = await askForDetails(result.name);
  await store.auth.google({ credential: result.credential, phone, address });
  window.location.href = "/";
}`;

export const GOOGLE_OWN_BUTTON = `<!-- Only on an address BADE registered with Google: your own Google button -->
<script src="https://accounts.google.com/gsi/client" async></script>
<div id="g"></div>
<script type="module">
  const info = await store.info();
  if (info.googleSignIn) {
    google.accounts.id.initialize({
      client_id: info.googleClientId,
      callback: async ({ credential }) => {
        const result = await store.auth.google({ credential });
        if (result.needsDetails) return askForDetails(credential, result);
        location.href = "/";
      },
    });
    google.accounts.id.renderButton(document.getElementById("g"), { theme: "outline", size: "large" });
  }
</script>`;

export const CART = `// Signed-in customers have a cart kept by BADE: it follows them to every device.
let cart = await store.cart.get();

cart = await store.cart.add(productId, 6);               // add 6 pieces
cart = await store.cart.update(cart.items[0].id, 12);    // change a line's quantity
cart = await store.cart.remove(cart.items[0].id);        // remove a line

// Cart
// {
//   id: "…",                    (null until the first item)
//   items: [{ id, productId, name, image, quantity, unitPrice, discountEach, promotion, free, total }],
//   freeItems: [{ productId, name, quantity, promotion }],   (buy X, get Y: added when ordered)
//   subTotal, discount, total, currency: "NGN",
//   notice: "No longer sold online, removed from your cart: …"   (or null)
// }`;

export const CART_ADD = `import { BadeStoreError } from "@bade/store-sdk";

async function addToCart(productId, quantity = 1) {
  if (!store.isSignedIn()) return goToLogin();
  try {
    const cart = await store.cart.add(productId, quantity);
    toast("Added to your cart");
    return cart;
  } catch (err) {
    if (!(err instanceof BadeStoreError)) throw err;
    if (err.code === "ALREADY_IN_CART") {
      // the product is in the cart already: raise that line's quantity instead
      const cart = await store.cart.get();
      const line = cart.items.find((l) => l.productId === productId && !l.free);
      return store.cart.update(line.id, line.quantity + quantity);
    }
    if (err.code === "OUT_OF_STOCK") return toast(err.message);   // "Only 4 left" / "No longer sold online"
    throw err;
  }
}

// The cart is re-priced every time it's read; show cart.notice when items were removed
store.on("cart", (cart) => { if (cart?.notice) toast(cart.notice); badge.textContent = cart ? cart.items.length : ""; });`;

export const CHECKOUT_PAYSTACK = `// Paystack: the shopper pays on BADE's secure pay page and comes back to your returnUrl
const { order, payUrl } = await store.checkout({
  paymentMethod: "paystack",
  deliveryOptionId: selectedDelivery,       // from store.deliveryOptions()
  coupon: couponInput.value || undefined,
  returnUrl: "https://shop.example.com/thanks",   // a page on one of the store's web addresses
});
// order.status === "awaiting_payment": the business sees it once it's paid
window.location.href = payUrl;`;

export const THANKS = `// https://shop.example.com/thanks?bade_order=…&bade_payment=posted
const back = store.payments.readReturn();     // { orderId, status, paid } or null
if (back) {
  const order = await store.orders.get(back.orderId);
  if (back.paid) {
    title.textContent = "Thank you for your order!";
    details.textContent = \`Order \${order.reference || order.id} · ₦\${order.total.toLocaleString()}\`;
  } else {
    title.textContent = "Your payment didn't go through";
    retry.href = order.payUrl;                // the same order, ready to pay again
  }
}`;

export const CHECKOUT_TRANSFER = `// Bank transfer: the shopper pays into the business's account and uploads the receipt
const info = await store.info();
showBankDetails(info.storefront?.bank);       // account name, number and bank, as set in BADE

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];            // JPG or PNG, up to 5 MB
  const { url } = await store.receipts.upload(file);
  const { order } = await store.checkout({ paymentMethod: "transfer", receiptUrl: url, deliveryOptionId });
  showMessage(\`Order \${order.reference || order.id} received. We'll confirm it once the transfer is checked.\`);
});`;

export const CHECKOUT_COD = `// Cash on delivery (signed-in customers only, when the business offers it)
const { order } = await store.checkout({ paymentMethod: "cod", deliveryOptionId });
showMessage(\`Order \${order.reference || order.id} placed. Pay ₦\${order.total.toLocaleString()} on delivery.\`);`;

export const CHECKOUT_ERRORS = `try {
  await store.checkout({ paymentMethod, deliveryOptionId, coupon });
} catch (err) {
  switch (err.code) {
    case "CART_EMPTY":      return showError("Your cart is empty.");
    case "COUPON_INVALID":  return showError(err.message);        // checkout refuses a bad coupon; the quote never does
    case "OUT_OF_STOCK":    return showError(err.message);        // someone bought the last ones
    case "BAD_REQUEST":     return showError(err.message);        // e.g. returnUrl not on your web addresses
    case "RATE_LIMITED":    return showError("Please wait a moment and try again.");
    default:                throw err;
  }
}`;

export const GUEST_FULL = `// Guest checkout: no account. The guest proves their email with a 6-digit code, then orders.
// Guests pay by bank transfer or Paystack. Keep their items in your app (they have no server cart).

// 1. BADE's bot check (Cloudflare Turnstile) in a frame on your page
let captchaToken = "";
const stopCaptcha = store.guest.mountCaptcha(document.querySelector("#captcha"), (token) => {
  captchaToken = token;                  // "" when it expires: the shopper ticks it again
  sendCodeButton.disabled = !token;
});

// 2. A 6-digit code by email
sendCodeButton.onclick = async () => {
  await store.guest.sendCode({ email: emailInput.value, captchaToken });
  stopCaptcha();
  showStep("code");
};

// 3. Confirm the email: the SDK keeps the guest token for this checkout
verifyButton.onclick = async () => {
  await store.guest.verify({ email: emailInput.value, code: codeInput.value });
  showStep("details");
};

// 4. The order
placeButton.onclick = async () => {
  const { order, orderToken, payUrl } = await store.guest.checkout({
    name: nameInput.value,
    phone: phoneInput.value,
    address: addressInput.value,
    items: guestCart,                       // [{ productId, quantity }]
    paymentMethod: "paystack",
    deliveryOptionId,
    coupon: couponInput.value || undefined,
    returnUrl: "https://shop.example.com/thanks",
  });
  localStorage.setItem("lastOrderToken", orderToken);   // opens the order later (it's also emailed)
  window.location.href = payUrl;
};`;

export const GUEST_ORDER = `// The guest's order later, from the token (or the link in their email)
const order = await store.guest.orders.get(localStorage.getItem("lastOrderToken"));

// Transfer instead of Paystack: upload the receipt first
const { url } = await store.guest.receipts.upload(file);
await store.guest.checkout({ ...details, paymentMethod: "transfer", receiptUrl: url });

// Cancel (before the business confirms it), or ask to cancel (after)
await store.guest.orders.cancel(orderToken, "Ordered by mistake");`;

export const ORDERS = `const { data: orders, pages } = await store.orders.list({ page: 1, limit: 20 });

for (const o of orders) {
  console.log(o.reference, o.status, o.total, o.placedAt);
}

const order = await store.orders.get(orderId);
// For an order waiting for payment, sign your returnUrl into its payUrl:
const again = await store.orders.get(orderId, { returnUrl: "https://shop.example.com/thanks" });
payButton.href = again.payUrl;`;

export const ORDER_SHAPE = `{
  "id": "65c3…",
  "reference": null,          // the business's reference, once it has given one
  "status": "confirmed",        // awaiting_payment | received | confirmed | invoiced | cancelled
  "placedAt": "2026-12-04T10:15:00.000Z",
  "items": [ /* Line, as in the cart */ ],
  "subTotal": 10000,
  "discount": 1000,
  "deliveryFee": 2500,
  "total": 11500,               // everything, delivery included
  "currency": "NGN",
  "delivery": { "method": "Lagos Island", "address": "12 Allen Avenue, Ikeja" },
  "paymentMethod": "paystack",
  "payUrl": null,               // set while it waits for an online payment
  "canCancel": "request",       // "cancel" | "request" | null
  "cancellation": null          // { status, reason, note, refundDue } once asked
}`;

export const CANCEL = `const reasons = await store.cancellationReasons();

if (order.canCancel) {
  const r = await store.orders.cancel(order.id, reasons[0]);          // or "Other: changed my mind"
  if (r.result === "cancelled") showMessage("Your order is cancelled.");
  else showMessage("We've asked the store to cancel it. You'll get an email with their answer.");
  if (r.cancellation?.refundDue) showMessage("You'll be refunded.");
}`;

export const REACT_SETUP = `// app/providers.jsx (Next.js App Router) or your root component
"use client";
import { useState } from "react";
import { createStore } from "@bade/store-sdk";
import { StoreProvider } from "@bade/store-sdk/react";

export default function Providers({ children }) {
  const [store] = useState(() => createStore({ storeId: process.env.NEXT_PUBLIC_BADE_STORE_ID }));
  return <StoreProvider store={store}>{children}</StoreProvider>;
}`;

export const REACT_PRODUCTS = `"use client";
import { useState } from "react";
import { useProducts, useCategories } from "@bade/store-sdk/react";

export function Shop() {
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const { data: categories } = useCategories();
  const { data, loading, error, pages, total } = useProducts({ category, page, limit: 24, sort: "newest" });

  if (error) return <p role="alert">{error.message}</p>;
  return (
    <>
      <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
        <option value="">All ({total})</option>
        {categories?.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.products})</option>)}
      </select>
      {loading && !data ? <Spinner /> : <Grid products={data} />}
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span>{page} / {pages}</span>
      <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </>
  );
}`;

export const REACT_CART = `"use client";
import { useCart, useQuote, useSignedIn } from "@bade/store-sdk/react";

// Anywhere in the header: updates the moment anything changes the cart
export function CartBadge() {
  const { count } = useCart();
  return count ? <span className="badge">{count}</span> : null;
}

export function AddButton({ productId }) {
  const signedIn = useSignedIn();
  const { add, loading } = useCart();
  if (!signedIn) return <a href="/login">Sign in to buy</a>;
  return <button disabled={loading} onClick={() => add(productId, 1)}>Add to cart</button>;
}

export function CartTotal({ coupon, deliveryOptionId }) {
  const { cart } = useCart();
  const items = (cart?.items ?? []).filter((l) => !l.free).map((l) => ({ productId: l.productId, quantity: l.quantity }));
  // re-priced 300 ms after the items, coupon or delivery stop changing
  const { data: quote, loading } = useQuote(items.length ? { items, coupon, deliveryOptionId } : null);
  if (!quote) return null;
  return (
    <dl>
      <dt>Subtotal</dt><dd>₦{quote.subTotal.toLocaleString()}</dd>
      <dt>Discount</dt><dd>−₦{quote.discount.toLocaleString()}</dd>
      <dt>Delivery</dt><dd>{quote.freeDelivery ? "Free" : "₦" + quote.shippingFee.toLocaleString()}</dd>
      <dt>Total</dt><dd>{loading ? "…" : "₦" + quote.total.toLocaleString()}</dd>
      {quote.coupon && !quote.coupon.ok && <p role="alert">{quote.coupon.error}</p>}
    </dl>
  );
}`;

export const REACT_ACCOUNT = `"use client";
import { useCustomer, useStore } from "@bade/store-sdk/react";

export function AccountMenu() {
  const store = useStore();
  const { signedIn, data: me, loading } = useCustomer();
  if (!signedIn) return <a href="/login">Sign in</a>;
  if (loading && !me) return <span>…</span>;
  return (
    <details>
      <summary>Hi {me.name}</summary>
      <a href="/orders">My orders</a>
      <button onClick={() => store.auth.logout()}>Sign out</button>
    </details>
  );
}`;

export const NEXT_SERVER = `// app/product/[id]/page.jsx: rendered on the server, so search engines see it
import { notFound } from "next/navigation";
import { createStore, BadeStoreError } from "@bade/store-sdk";
import AddButton from "./AddButton";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const p = await createStore({ storeId: process.env.BADE_STORE_ID, storage: "memory" }).products.get(id).catch(() => null);
  return p ? { title: p.name, description: p.description.slice(0, 160), openGraph: { images: [p.image] } } : {};
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const store = createStore({ storeId: process.env.BADE_STORE_ID, storage: "memory" });
  const product = await store.products.get(id).catch((err) => {
    if (err instanceof BadeStoreError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  return (
    <article>
      <h1>{product.name}</h1>
      <img src={product.image} alt={product.name} />
      <p>₦{product.price.now.toLocaleString()}</p>
      <AddButton productId={product.id} />   {/* a client component using useCart() */}
    </article>
  );
}`;

export const ERRORS_JS = `import { BadeStoreError, isBadeStoreError } from "@bade/store-sdk";

try {
  await store.cart.add(productId, 500);
} catch (err) {
  if (isBadeStoreError(err)) {
    err.code;        // "OUT_OF_STOCK": act on this
    err.message;     // "Only 40 left.": plain words, safe to show the shopper
    err.status;      // 409 (0 when the request never got an answer)
    err.retryAfter;  // seconds, for RATE_LIMITED (or null)
  }
}`;

export const ERRORS_GLOBAL = `// One place to turn errors into friendly messages
export function explain(err) {
  if (!isBadeStoreError(err)) return "Something went wrong. Please try again.";
  switch (err.code) {
    case "NETWORK_ERROR":     return "You seem to be offline. Check your connection.";
    case "SESSION_EXPIRED":   return "You were signed out (signed in on another device?). Please sign in again.";
    case "SIGN_IN_REQUIRED":  return "Please sign in first.";
    case "RATE_LIMITED":      return \`Too many requests. Try again in \${err.retryAfter ?? 60} seconds.\`;
    case "STORE_CLOSED":
    case "STORE_UNAVAILABLE": return "The store is closed at the moment.";
    default:                  return err.message;
  }
}`;

export const EVENTS = `const offSession = store.on("session", (signedIn) => console.log("signed in?", signedIn));
const offCart = store.on("cart", (cart) => console.log("cart", cart));   // null: emptied or unknown

// later
offSession();
offCart();`;

export const TYPES = `import type {
  BadeStore, StoreOptions, StoreInfo, Product, Price, Offer, ProductQuery, Page, Category,
  DeliveryOption, Quote, QuoteRequest, Item, Customer, Cart, Line, Order, OrderStatus,
  CheckoutInput, CheckoutResult, GuestCheckoutInput, GuestCheckoutResult, PaymentMethod,
  PaymentReturn, CancelResult, GoogleResult, StorageAdapter, BadeStoreErrorCode,
} from "@bade/store-sdk";

function total(cart: Cart): number {
  return cart.items.reduce((sum, line) => sum + line.total, 0);
}`;

export const CURL = `# The products
curl "${API_BASE}/products?limit=5" \\
  -H "X-Store-Id: YOUR_STORE_ID"

# Sign in → { "session": "…", "customer": { … } }
curl -X POST "${API_BASE}/auth/login" \\
  -H "X-Store-Id: YOUR_STORE_ID" -H "Content-Type: application/json" \\
  -d '{"email":"ada@example.com","password":"…"}'

# The cart (signed in)
curl "${API_BASE}/cart" \\
  -H "X-Store-Id: YOUR_STORE_ID" -H "Authorization: Bearer SESSION"

# Errors always look like this
# { "error": { "code": "OUT_OF_STOCK", "message": "Only 4 left." } }`;
