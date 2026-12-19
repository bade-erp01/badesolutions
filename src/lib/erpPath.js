// V4 or V5: the ERP has two addresses while V5 (mobile first) is rolled out page by page.
//   /<business>/V4/...   the ERP as it was
//   /<business>/V5/...   the same pages; the ones rebuilt so far are the V5 version, and every
//                        `v5:` class (globals.css) applies
// src/middleware.js keeps someone using V5 in V5, also from links that still say /V4/.
// Safe in middleware, server and client code.

export const ERP_ROOT = /^\/[^/]+\/V[45](?=\/|$)/; // /<business>/V4 or /<business>/V5
export const ERP_COOKIE = "bade_erp"; // "5" while this browser uses V5

/** "V5" on a V5 page, otherwise "V4". */
export const erpVersion = (pathname) => (/^\/[^/]+\/V5(?:\/|$)/.test(String(pathname || "")) ? "V5" : "V4");

/** "/<business>/V5" or "/<business>/V4", whichever this page is in. */
export const erpBase = (pathname, auth) => `/${auth}/${erpVersion(pathname)}`;

/** The same address in the other version ("" when it isn't an ERP address). */
export const toVersion = (path, version) => (ERP_ROOT.test(path) ? path.replace(/^(\/[^/]+\/)V[45]/, `$1${version}`) : "");

/** Switches this browser between the two, staying on the same page (a full page load). */
export const switchHref = (path, version) => `/api/erp-version?to=${encodeURIComponent(toVersion(path, version))}`;
