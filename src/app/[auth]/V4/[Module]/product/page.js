import { Suspense } from "react";
import BulkUpload from "@/app/Components/BulkUpload";
import ProductGrid from "./ProductGrid";
import ProductSalesChart from "@/app/Components/productChart";
import { fetchUser } from "../../../../../../Functions/useerDataRefresh";
import Link from "next/link";
import ProductXLSXDownload from "@/app/Components/productListXLSX.js";
import StockReportModal from "@/app/Components/Reports/StockReport";
import StockandSalesReport from "@/app/Components/Reports/StockandSalesReport";
import DigitalSalesReport from "@/app/Components/Reports/DigitalSalesReport";
import { serverApi } from "@/lib/serverApi";
import PurchaseDumpModal from "@/app/Components/Reports/PurchaseDump";
import AddPriceListModal from "@/app/Components/PricelistCreate";
import { Plus, Package } from "lucide-react";
import Notch from "@/app/Components/Notch";
import { businessCurrency } from "@/lib/currency";

export const metadata = {
  title: "Business Automated Dynamic Enterprise [B.A.D.E]",
  description: "Automate, Optimize, and Scale Your Business Operations",
  keywords: [
    "Business Automation",
    "Enterprise Solutions",
    "B.A.D.E",
    "AI-powered Business",
    "Workflow Optimization",
    "Process Automation",
    "ERP in Nigeria",
    "Bernard fidels ogoh",
    "ERP in Abuja",
    "ERP in Lagos",
    "ERP in Port Harcourt",
    "Locally built ERP",
    "ERP for SMEs",
    "ERP for Enterprises",
    "ERP for Startups",
    "ERP for Corporates",
    "AI-powered ERP",
    "AI-driven Business Solutions",
    "AI Automation",
    "Affordable ERP",
    "Scalable ERP Solutions",
  ],
  author: "Business Automated Dynamic Enterprise",
  robots: "index, follow",
  viewport: "width=device-width, initial-scale=1, theme-color=#f4a8ff",
  ogTitle: "Business Automated Dynamic Enterprise [B.A.D.E]",
  ogDescription: "Streamline your business with AI-driven automation",
  ogImage: "/assets/bade.png",
  ogUrl: "https://badesolutions.com.ng",
  twitterCard: "/assets/bade.png",
  twitterTitle: "Business Automated Dynamic Enterprise [B.A.D.E]",
  twitterDescription: "Automate and optimize your enterprise",
  twitterImage: "/assets/bade.png",
  favicon: "favicon.ico",
};

export default async function Productlayout({ children, params }) {
  const userData = await fetchUser();
  const moduleList = await params;
  const baseUrl = process.env.EXPRESS_PRIVATE_URL;

  try {
    const res = await serverApi("/api/Products", { next: { revalidate: 120 } });

    if (!res.ok) throw new Error("Failed to fetch product data");

    const { productList, vendorList, storeList } = res.data;

    return (
      <div className="flex min-w-0 flex-col bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
        <Notch>
          {userData?.user?.createProduct && (
            <Link
              href={`/${moduleList.auth}/V4/Forms/product`}
              className="flex items-center gap-3 rounded-md p-3 text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-300" />
              <span className="text-xs">New Product</span>
            </Link>
          )}

          {/* up to 200 products from the Excel template, ₦1,500 per upload */}
          {(userData?.user?.createProduct || userData?.user?.isAdmin) && (
            <Suspense fallback={null}>
              <BulkUpload kind="products" />
            </Suspense>
          )}

          {userData?.user?.ReportUser && (
            <>
              <StockReportModal
                key="stock-report"
                baseUrl={baseUrl}
                userData={userData}
              />
              <StockandSalesReport
                key="stock-sales"
                baseUrl={baseUrl}
                userData={userData}
              />
              <PurchaseDumpModal
                key="purchase-dump"
                business={userData.business}
                EXPRESS_PRIVATE_URL={baseUrl}
                Products={productList}
                storesData={storeList}
                vendorsData={vendorList}
                userData={userData}
              />
              <ProductXLSXDownload
                key="xlsx"
                productList={productList}
              />
            </>
          )}

          {/* digital products sold and downloaded (the backend allows the same four roles) */}
          {(userData?.user?.isAdmin || userData?.user?.editProduct || userData?.user?.isCFO || userData?.user?.isAccountant) && (
            <DigitalSalesReport currency={businessCurrency(userData?.business).Symbol} />
          )}

          {/* change many products at once from the filled template, ₦2,000 per upload */}
          {(userData?.user?.isAdmin || userData?.user?.editProduct) && (
            <Suspense fallback={null}>
              <BulkUpload kind="product-updates" />
            </Suspense>
          )}

          {userData?.user?.isAdmin && <AddPriceListModal baseUrl={baseUrl} userData={userData} />}
        </Notch>

        <main className="flex-1 min-w-0 p-0 sm:p-4 lg:p-6">
          {productList.length > 0 ? (
            <>
              {userData?.user?.c_levelDash && (
                <ProductSalesChart productsList={productList} />
              )}

               <ProductGrid productList={productList} moduleParams={moduleList.Module} />
            </>
          ) : (
            <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800/60">
                <Package className="h-10 w-10 text-zinc-500 dark:text-zinc-400" />
              </div>
              <h3 className="mb-2 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                No products yet
              </h3>
              <p className="mb-6 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
                Get started by adding your first product. Once you create one, it
                will appear here.
              </p>
              {userData?.user?.createProduct && (
                <Link
                  href={`/${moduleList.auth}/V4/Forms/product`}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <Plus className="h-4 w-4" />
                  Create Product
                </Link>
              )}
            </div>
          )}
        </main>
      </div>
    );
  } catch (err) {
    return (
      <div className="">
        Failed to load. Please try again later.
      </div>
    );
  }
}