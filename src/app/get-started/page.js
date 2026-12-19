import { Suspense } from "react";
import GetStarted from "./GetStarted";

export const metadata = {
  title: "Get started | B.A.D.E",
  description: "Choose what you'll use BADE for — HR, retail and distribution, an online store, subscriptions and contracts, events, or the full E.R.P. — and pay only for the apps you need.",
};

// Sign up by niche (backend lib/niches.js); ?niche=hr starts with that one chosen.
export default function GetStartedPage() {
  return (
    <Suspense fallback={null}>
      <GetStarted />
    </Suspense>
  );
}
