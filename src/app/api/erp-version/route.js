// GET /api/erp-version?to=/<business>/V5/...  (or /V4/...): remembers which version of the ERP this
// browser uses and opens the page. Whether the person may use V5 is checked by V5/layout.js, which
// sends everyone else back here for V4.

import { ERP_COOKIE, ERP_ROOT, erpVersion } from "@/lib/erpPath";

export const dynamic = "force-dynamic";

export function GET(request) {
  const to = new URL(request.url).searchParams.get("to") || "";
  // only an ERP address on this site ("//evil.com/V4" and "/\evil" don't match)
  if (!/^\/[^/\\]/.test(to) || !ERP_ROOT.test(to) || /[\r\n\\]/.test(to)) return new Response("Unknown page", { status: 400 });
  const v5 = erpVersion(to.split(/[?#]/)[0]) === "V5";
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      Location: to.replace(/[^\x21-\x7e]/g, encodeURIComponent), // relative: behind Azure the request's own host isn't the public one
      "Cache-Control": "no-store",
      "Set-Cookie": `${ERP_COOKIE}=${v5 ? "5" : ""}; Path=/; SameSite=Lax; Max-Age=${v5 ? 31536000 : 0}${secure}`,
    },
  });
}
