import { Suspense } from "react";
import { redirect } from "next/navigation";
import GetStarted from "./GetStarted";

export const metadata = {
  title: "Get started | B.A.D.E",
  description: "Choose what you'll use BADE for — HR, retail and distribution, subscriptions and contracts, events, or the full E.R.P. — and pay only for the apps you need.",
};

// where an online store on its own is opened (an ERP business adds the Online store app instead)
const OPEN_A_STORE = "https://dashboard.badestores.com.ng/get-started";

// Sign up by niche (backend lib/niches.js); ?niche=hr starts with that one chosen.
export default async function GetStartedPage({ searchParams }) {
  const { niche } = await searchParams;
  if (String(niche || "").toLowerCase() === "store") redirect(OPEN_A_STORE); // links shared before Dec 2026
  return (
    <Suspense fallback={null}>
      <GetStarted />
    </Suspense>
  );
}
