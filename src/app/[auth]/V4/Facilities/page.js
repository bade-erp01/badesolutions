import { Suspense } from "react";
import FacilitiesApp from "./FacilitiesApp";

export const metadata = { title: "Facilities | B.A.D.E" };

// Facilities (backend lib/facilities): staff ask a store for items, the storekeeper hands them over
// and takes back what must come back. ?request=<id> opens one request (from a notification).
export default function FacilitiesPage() {
  return (
    <main className="flex-1">
      <Suspense fallback={null}>
        <FacilitiesApp />
      </Suspense>
    </main>
  );
}
