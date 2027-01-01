// Where the installed app opens (public/manifest.webmanifest): the person's dashboard, or the login page
// when they are signed out. Same address as after logging in (Login/page.js); src/middleware.js moves
// people who use V5 on to V5.
import { NextResponse } from "next/server";
import { fetchUser } from "../../../Functions/useerDataRefresh";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const { user, business } = await fetchUser();
  const slug = String(business?.companyName || "").toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
  const response = NextResponse.redirect(new URL(user && slug ? `/${slug}/V4` : "/Login", request.url));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
