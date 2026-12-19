// The value of one stock row (the Inventory Valuation report). Same sums as the month-end close
// (backend: valueStockOnHand in lib/accounting/monthEndClose.js), so the two agree.
// A carton holds product.Rolls rolls and a roll holds product.Pieces pieces. The buying price is
// per carton. A stock row keeps cartons (currentQty), loose rolls (Rolls) and loose pieces (pcs).

const num = (v) => {
  const n = Number(v && typeof v === "object" && "$numberDecimal" in v ? v.$numberDecimal : v);
  return Number.isFinite(n) ? n : 0;
};
const has = (v) => Math.max(0, num(v));

/** item.productId is the product itself (the server sends its price and carton size with the row). */
export const productOf = (item) => (item?.productId && typeof item.productId === "object" ? item.productId : null);

/** The product's buying price per carton; the stock row's copy only when the product has none. */
export const cartonPrice = (item) => num(productOf(item)?.BuyingPrice) || num(item?.VendorPrice);

/** Cartons to show. A loose roll is its share of a carton (a whole one: products have 1 roll per carton). */
export const cartonsShown = (item) =>
  num(item?.currentQty) + num(item?.Rolls) / Math.max(1, num(productOf(item)?.Rolls) || 1);

export const inStock = (item) => has(item?.currentQty) > 0 || has(item?.Rolls) > 0 || has(item?.pcs) > 0;

export function stockValue(item) {
  const product = productOf(item);
  const perRoll = Math.max(1, num(product?.Pieces) || 1);
  const perCarton = Math.max(1, num(product?.Rolls) || 1) * perRoll;
  const pieces = has(item?.pcs) + has(item?.Rolls) * perRoll + has(item?.currentQty) * perCarton;
  return Math.round(((pieces * Math.max(0, cartonPrice(item))) / perCarton) * 100) / 100;
}
