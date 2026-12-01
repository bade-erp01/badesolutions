import { Suspense } from "react";
import RecruitmentApp from "./RecruitmentApp";

export const metadata = { title: "Recruitment | B.A.D.E" };

// Recruitment, part of the Human Resources app (backend lib/recruitment, docs/recruitment.md):
// jobs, each job's pipeline, candidates and the careers page settings.
// ?job=<id> opens a job's pipeline; &application=<id> opens a candidate (links in notifications).
export default function RecruitmentPage() {
  return (
    <main className="flex-1">
      <Suspense fallback={null}>
        <RecruitmentApp />
      </Suspense>
    </main>
  );
}
