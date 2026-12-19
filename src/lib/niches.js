// Niches (backend lib/niches.js): what a business signed up for, from Dec 2026. Businesses on the
// older plans (subscriptionplan Basic / Standard) keep showing their plan name.
export const NICHE_NAMES = {
  hr: "Human resources",
  retail: "Retail & distribution",
  store: "Online store",
  subscriptions: "Subscriptions & contracts",
  events: "Events & ticketing",
  erp: "E.R.P.",
};

export const isNicheBusiness = (business) => business?.subscriptionplan === "Niche" && Array.isArray(business?.niches) && business.niches.length > 0;

/** "Human resources + Events & ticketing", or the older plan's name. */
export const planLabel = (business) =>
  isNicheBusiness(business) ? business.niches.map((n) => NICHE_NAMES[n] || n).join(" + ") : business?.subscriptionplan || "";
