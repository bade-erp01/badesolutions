// The business's currency, whichever way it was saved:
//   { currency: { Symbol, Currency, Code } }   older businesses
//   { Symbol, Currency, Code }                 chosen on the account page (data/currencies.json)
//   { symbol, currency: "Naira", code }        the backend's default for a new business
// With nothing saved it is the naira.
export function businessCurrency(business) {
  const saved = business?.currency || {};
  const c = saved.currency && typeof saved.currency === "object" ? saved.currency : saved;
  const Code = String(c.Code || c.code || "NGN").toUpperCase();
  const naira = Code === "NGN";
  return {
    Code,
    Currency: c.Currency || (typeof c.currency === "string" && c.currency) || (naira ? "Naira" : Code),
    CountryName: c.CountryName || c.countryName || (naira ? "Nigeria" : ""),
    Flag: c.Flag || c.flag || "",
    Symbol: c.Symbol || c.symbol || (naira ? "₦" : `${Code} `),
  };
}
