// One payroll run inside the Human Resources app (/V4/Payroll/<id>): Accounting's payroll detail screen.
import PayslipPage from "../../[Module]/accounting/[id]/PayRoll/[payslip]/page";
import PageGuide from "@/app/Components/Accounting/PageGuide";

export const metadata = { title: "Payroll | B.A.D.E", robots: { index: false, follow: false } };

export default function HrPayslipPage() {
  return (
    <>
      <PageGuide />
      <PayslipPage />
    </>
  );
}
