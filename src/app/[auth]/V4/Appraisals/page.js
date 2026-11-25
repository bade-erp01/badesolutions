import { Suspense } from "react";
import AppraisalsApp from "./AppraisalsApp";

export const metadata = { title: "Appraisals | B.A.D.E" };

// Staff appraisals (backend lib/appraisals.js): everyone's own appraisals, the ones they review,
// and for HR the cycles, sign-offs and results. ?review=<id> opens one appraisal (from a notification).
export default function AppraisalsPage() {
  return (
    <main className="flex-1">
      <Suspense fallback={null}>
        <AppraisalsApp />
      </Suspense>
    </main>
  );
}
