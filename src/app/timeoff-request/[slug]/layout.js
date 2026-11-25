import Link from "next/link";

// The old emailed time-off form (the link carried the employee's details). Leave is now requested
// inside the app: Human Resources → Leave (backend lib/leave.js). Old links land here.
export const metadata = { title: "Leave requests | B.A.D.E", robots: { index: false, follow: false } };

export default function Layout() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-100 px-4">
      <div className="w-full max-w-md space-y-3 rounded-2xl border bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold">Leave requests have moved</h1>
        <p className="text-sm text-zinc-600">Sign in to BADE and open <b>Human Resources → Leave</b> to request time off and see your leave days.</p>
        <Link href="/Login" className="inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white">Sign in</Link>
      </div>
    </main>
  );
}
