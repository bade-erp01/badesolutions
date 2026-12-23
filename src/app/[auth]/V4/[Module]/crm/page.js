import { fetchUser } from "../../../../../../Functions/useerDataRefresh";
import DebtorsReportModal from "@/app/Components/Reports/DebtorsReport";
import ReceivablesAgingModal from "@/app/Components/Reports/AgingSchedul";
import Link from "next/link";
import { serverApi } from "@/lib/serverApi";
import { pricelistSetter } from "../../../../../../Functions/Functions";
import CustomerCategoryPieChart from "@/app/Components/CustomerCategory";
import ExcelDownloadBtn from "@/app/Components/ExcelDownloadBtn";
import BulkUpload from "@/app/Components/BulkUpload";
import { notFound } from "next/navigation";
import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import React, { Suspense } from "react";
import SuspenenseFallBack from "@/app/Components/SuspenenseFallBack";
import CustomerGrid from "./CustomerGrid";
import PipelineBoard from "./PipelineBoard";
import Notch from "@/app/Components/Notch";
import { PlusIcon, UserIcon,Plus,Package } from "lucide-react";

export default async function crmLayout({ params, searchParams }) {
  // "Customers" (the list) or "Pipeline" (the lead board), chosen by ?view=pipeline
  const view = (await searchParams)?.view === "pipeline" ? "pipeline" : "list";
  const userData = await fetchUser(); // Fetch user data
  const usersRes = await serverApi("/api/Users");
  const parsedUsers = (usersRes.data?.data || []).map(({ _id, firstName, lastName }) => ({
    _id,
    firstName,
    lastName,
  }));

  let customerList = [];

  const FilterSaLePerson = (id) => {
    try {
      const SP = parsedUsers.find((user) => user._id === id);
      return `${SP.firstName} ${SP.lastName}` || "N/A";
    } catch (err) {
      return "N/A";
    }
  };

  try {
    const crmApp = userData.user.Apps.find((app) => app.Name === "CRM");

    // Option 1: Strict check (only allow if they have CRM or are on Basic plan)
    if (userData.business?.subscriptionplan !== "Basic" && !crmApp) {
      return notFound(); // or redirect, or show upgrade message
    }

    const res = await serverApi("/api/crm", { next: { revalidate: 120 } }); // cache for 2 minutes
    if (!res.ok) throw new Error(res.error);

    customerList = res.data;
  } catch (error) {
    return (
      <div className="text-red-500 p-6">
        Failed to load. Please try again later.
      </div>
    );
  }

  const moduleParams = await params;

  return (
    <div className="min-w-0">
      <div className="">
        {/* Sidebar */}
        <Notch>
          <Link
            href={`/${moduleParams.auth}/V4/Sales/Sales`}
            className="flex items-center gap-3 p-3 rounded-md hover: transition hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            <ClipboardDocumentListIcon className="h-6 w-6" />
            <span className="text-xs">Sales Management</span>
          </Link>

          {/* up to 200 customers from the Excel template, ₦1,500 per upload */}
          {(userData?.user?.isAdmin || userData?.user?.createCustomer) && (
            <Suspense fallback={null}>
              <BulkUpload kind="customers" className="flex w-full items-center gap-3 rounded-md p-3 transition-colors hover:bg-accent hover:text-accent-foreground" />
            </Suspense>
          )}

          {userData?.user?.isAdmin && (
            <>
              {customerList.length > 0 && (
                <ExcelDownloadBtn
                  data={customerList.map((customer) => ({
                    Name: customer.Username,
                    Email: customer.Email,
                    Phone: customer.phone,
                    Code: customer.CustomerCode,
                    state: customer.State || customer.state,
                    Rep: FilterSaLePerson(customer.salesPerson),
                    Manager: FilterSaLePerson(
                      customer.Manager || customer.accountManager,
                    ),
                    creditLimit: customer.creditLimit,
                    balance: customer.Debt,
                    priceList: pricelistSetter(
                      customer.priceList,
                      userData.business,
                    ),
                    lastTransactionDate: customer.lastPayDate,
                    Tags: customer.category,
                  }))}
                  page="CRM list"
                />
              )}
            </>
          )}

          {userData.user.ReportUser && (
            <>
              <DebtorsReportModal
                users={parsedUsers}
                business={userData.business}
                data={customerList}
              />
              <ReceivablesAgingModal data={customerList} />
            </>
          )}

          {userData.user.createCustomer && (
            <Link
              href={`/${moduleParams.auth}/V4/Forms/crm`}
              data-tour="crm-new"
              className="flex items-center gap-3 p-3 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <div className="relative">
                <UserIcon className="h-6 w-6" />
                <PlusIcon className="absolute -bottom-1 -right-1 h-4 w-4 bg-primary text-primary-foreground rounded-full p-0.5" />
              </div>
              <span className="text-xs">Create New Customer</span>
            </Link>
          )}
        </Notch>

        {/* Main Content */}
        <main className="min-w-0">
          <nav className="mb-4 inline-flex rounded-lg border p-1 text-sm" aria-label="CRM views">
            <Link
              href={`/${moduleParams.auth}/V4/${moduleParams.Module}/${moduleParams.Module}`}
              className={`rounded-md px-3 py-1.5 ${view === "list" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              Customers
            </Link>
            <Link
              href={`/${moduleParams.auth}/V4/${moduleParams.Module}/${moduleParams.Module}?view=pipeline`}
              className={`rounded-md px-3 py-1.5 ${view === "pipeline" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              Lead pipeline
            </Link>
          </nav>
          {view === "pipeline" ? (
            <PipelineBoard users={parsedUsers} />
          ) : (
          <Suspense fallback={<SuspenenseFallBack pagedata={"Customer"} />}>
            <section className="w-full flex flex-col gap-6 rounded-lg">
              {customerList.length === 0 ? (
                <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
                  <div className="w-20 h-20 rounded-full bg-gray-800/60 flex items-center justify-center mb-6">
                    <Package className="h-10 w-10 text-gray-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-100 mb-2">
                    No Customer yet
                  </h3>
                  <p className="text-sm text-gray-400 max-w-sm mb-6">
                    Get started by adding your first Customer. Once you create
                    one, it will appear here.
                  </p>
                  {userData?.user?.createCustomer && (
                    <Link
                      href={`/${moduleParams.auth}/V4/Forms/crm`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition"
                    >
                      <Plus className="h-4 w-4" />
                      Create Customer
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  {userData.user.c_levelDash && (
                    <div className="shadow-xl bg-white/60 backdrop-blur-md transition-all duration-700 mb-5">
                      <CustomerCategoryPieChart
                        customersList={customerList}
                        userData={userData}
                      />
                    </div>
                  )}

                  {/* Customer Cards */}
                  <CustomerGrid
                    customerList={customerList}
                    moduleParams={moduleParams.module}
                  />
                </>
              )}
            </section>
          </Suspense>
          )}
        </main>
      </div>
    </div>
  );
}
