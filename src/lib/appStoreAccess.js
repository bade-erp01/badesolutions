// Who may open the App Store (/<business>/Apps): administrators, on every plan and every business
// (All Channels included, owner 2026-11-25). Used by the sidebar link (Components/Wrapper.js) and
// the page itself ([auth]/Apps/layout.js).
export function canOpenAppStore(user, business) {
  return Boolean(user?.isAdmin === true && business);
}
