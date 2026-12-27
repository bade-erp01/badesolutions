// Payroll inside the Human Resources app (/V4/Payroll): the same screen as Accounting → Payroll,
// so a business with HR but without Accounting can run payroll (niches, Dec 2026). The postings
// still go to the books in the background (backend controllers/payrollAccounting.js).
import PayRollPage from "../[Module]/accounting/[id]/PayRoll/page";
import PageGuide from "@/app/Components/Accounting/PageGuide";

export const metadata = { title: "Payroll | B.A.D.E", robots: { index: false, follow: false } };

export default function HrPayrollPage() {
  return (
    <>
      <PageGuide />
      <PayRollPage />
    </>
  );
}
