// Who may open the App Store (/<business>/Apps): administrators, on every plan, except the
// All Channels Distribution business (its admins don't buy apps themselves). Used by the
// sidebar link (Components/Wrapper.js) and the page itself ([auth]/Apps/layout.js).
export const isAllChannels = (business) => /all\s*chan+el+s/i.test(String(business?.companyName || ""));

export function canOpenAppStore(user, business) {
  return Boolean(user?.isAdmin === true && business && !isAllChannels(business));
}
