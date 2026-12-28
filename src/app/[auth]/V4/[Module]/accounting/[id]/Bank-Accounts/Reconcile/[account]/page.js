import { Suspense } from "react";
import BankRec from "@/app/Components/Accounting/BankRec";

export const metadata = { title: "Bank reconciliation", robots: "noindex" };

// a bank account's reconciliations; ?rec=<id> opens one
export default async function Page({ params }) {
  const p = await params;
  return (
    <main className="flex-1">
      <Suspense>
        <BankRec accountId={p.account} backHref={`/${p.auth}/V4/accounting/accounting/Bank-Accounts/Bank-Accounts`} />
      </Suspense>
    </main>
  );
}
