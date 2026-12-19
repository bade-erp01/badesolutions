// Edge middleware for every document request:
//   1. Auth gate: bounce requests without the backend's session cookie (bade_sid,
//      httpOnly, set at login for .badesolutions.com.ng) away from the protected
//      areas before any rendering. This only checks it exists; the layouts
//      (fetchUser → backend /api/v1/Session) validate it.
//   2. X-Robots-Tag: noindex on private pages (ERP, Sales Portal, account flows,
//      order/search/time-off links), so they stay out of search results even
//      where a page's own metadata says "index, follow".
//   3. Per-request nonce-based Content-Security-Policy plus baseline security
//      headers. Next reads the nonce from the request's CSP header and adds it
//      to its own scripts; layouts read it from `x-nonce` (e.g. next-themes).
//
// Next only loads middleware from src/ when the app lives in src/app.
import { NextResponse } from "next/server";
import {
  buildCsp,
  cspHeaderName,
  generateNonce,
  securityHeaders,
} from "@/lib/security/csp";
import { ERP_COOKIE, ERP_ROOT, erpVersion, toVersion } from "@/lib/erpPath";

// /{tenant}/V4 or /V5 and everything below it: [auth]/V4/layout.js redirects to /Login.
const ERP_PATH = ERP_ROOT;
const ERP_COOKIES = ["bade_sid"];

// Sales Portal pages whose layouts redirect to /SalesPortal/Login.
const SALES_PATH =
  /^\/SalesPortal\/(?:Dashboard|Route|(?:Customers|Products|Reports|Requisitions)\/[^/]+)(?:\/|$)/;
const SALES_COOKIES = ["bade_sid"];

// Pages that must never appear in search results. /{tenant}/SignUp is public (its
// canonical is /auth/SignUp); the other [auth] pages are private.
const NOINDEX_PATH = new RegExp(
  [
    String.raw`^/[^/]+/(?:V4|V5|account|Account_Activation|Apps|Forgot_password|Reset_password|SetUp|User_Activation)(?:/|$)`,
    String.raw`^/SalesPortal(?:/|$)`,
    String.raw`^/(?:Order|Search|timeoff-request|Referrer)(?:/|$)`,
    String.raw`^/(?:onboarding-success|onbarding-error|offline)(?:/|$)`,
    String.raw`^/jobs/(?:status|interview|offer)(?:/|$)`, // a candidate's own status / interview links (signed)
    String.raw`^/events/(?:ticket|order)(?:/|$)`, // a ticket holder's own ticket / order page (signed)
    String.raw`^/(?:merchant|delivery)(?:/|$)`, // the merchant and delivery portals
  ].join("|")
);

function hasCookies(request, names) {
  return names.every((name) => Boolean(request.cookies.get(name)?.value));
}

function loginRedirect(request) {
  const { pathname } = request.nextUrl;
  if (ERP_PATH.test(pathname) && !hasCookies(request, ERP_COOKIES)) {
    return new URL("/Login", request.url);
  }
  if (SALES_PATH.test(pathname) && !hasCookies(request, SALES_COOKIES)) {
    return new URL("/SalesPortal/Login", request.url);
  }
  return null;
}

function withSecurityHeaders(response, headerName, csp, pathname) {
  response.headers.set(headerName, csp);
  for (const [name, value] of Object.entries(securityHeaders())) {
    response.headers.set(name, value);
  }
  if (NOINDEX_PATH.test(pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export function middleware(request) {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);
  const headerName = cspHeaderName();

  const redirectTo = loginRedirect(request);
  if (redirectTo) {
    return withSecurityHeaders(
      NextResponse.redirect(redirectTo),
      headerName,
      csp,
      request.nextUrl.pathname
    );
  }

  // someone using V5 stays in V5: links that still say /V4/ (older pages, emails, notifications, the
  // way back from Paystack) open the same page there
  const { pathname } = request.nextUrl;
  const usesV5 = request.cookies.get(ERP_COOKIE)?.value === "5";
  const onErp = ERP_ROOT.test(pathname);
  if (usesV5 && onErp && erpVersion(pathname) === "V4" && (request.method === "GET" || request.method === "HEAD")) {
    const url = request.nextUrl.clone();
    url.pathname = toVersion(pathname, "V5");
    return withSecurityHeaders(NextResponse.redirect(url), headerName, csp, pathname);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(headerName, csp);

  const response = withSecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    headerName,
    csp,
    pathname
  );
  // opening a V5 address is choosing V5 (V5/layout.js undoes it for people who can't use it yet)
  if (onErp && erpVersion(pathname) === "V5" && !usesV5) {
    response.cookies.set(ERP_COOKIE, "5", { path: "/", sameSite: "lax", maxAge: 31536000, secure: process.env.NODE_ENV === "production" });
  }
  return response;
}

export const config = {
  matcher: [
    {
      // Documents only: skip API routes, Next assets, and public files (sw.js,
      // the OneSignal worker, manifest, images), which don't need a nonce.
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    // the old ERP address also when Next fetches a page ahead, so V5 users get the V5 one
    "/:auth/V4/:path*",
  ],
};
