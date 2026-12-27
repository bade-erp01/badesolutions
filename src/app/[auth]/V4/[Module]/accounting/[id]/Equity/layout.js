import { fetchUser } from "../../../../../../../../Functions/useerDataRefresh";
import { Dencrypt } from "../../../../../../../../Functions/Functions";
import { serverApi } from "@/lib/serverApi";
import Notch from "@/app/Components/Notch";
import BackButton from "@/app/Components/BackBotton";
import Page from "./page"
import EquityForm from "@/app/Components/Accounting/EquityForm"
import {notFound} from "next/navigation"

export const metadata = {
  title: "Business Automated Dynamic Enterprise [B.A.D.E]",
  description:
    "Business Automated Dynamic Enterprise [B.A.D.E] - Automate, Optimize, and Scale Your Business Operations",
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
  robots: "index, follow", // Allows search engines to index and follow links
  viewport: "width=device-width, initial-scale=1, theme-color=#f4a8ff", // Moved themeColor here
  ogTitle:
    "Business Automated Dynamic Enterprise [B.A.D.E] | Next-Level Automation",
  ogDescription:
    "Streamline your business with AI-driven automation, real-time insights, and scalability",
  ogImage: "/assets/bade.png", // Preview image when shared on social media
  ogUrl: "https://badesolutions.com.ng",
  twitterCard: "/assets/bade.png",
  twitterTitle: "Business Automated Dynamic Enterprise [B.A.D.E]",
  twitterDescription:
    "Automate and optimize your enterprise with cutting-edge business solutions",
  twitterImage: "/assets/bade.png",
  facicon: "/favicon",
};

const money = (n) => Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function paymentlayout() {
  const userData = await fetchUser();
  const baseUrl = process.env.EXPRESS_PRIVATE_URL;
  const [res, changesRes] = await Promise.all([serverApi(`/api/Equity`), serverApi(`/api/Equity/changes`)]);
  // the statement of changes in equity, from the ledger (null: it couldn't be read)
  const changes = changesRes.ok ? changesRes.data : null;

  const data = res.data || {}

  // decrypt the data 
  const DecryptedData = Dencrypt(data);

  if(!DecryptedData.Eqt || !res.ok){
    return notFound()
  }

  return (
    <div className="flex flex-col">
        {/* Sidebar (collapsible on mobile) */}
        <Notch>
          <BackButton />
          <hr />
          <nav className="space-y-4">
            {(changes?.lines || []).filter((l) => l.closing).map((l) => (
              <span key={l.name} className="flex items-center justify-between gap-4 px-3 py-2 text-xs w-full">
                {l.name} <span className="tabular-nums">{money(l.closing)}</span>
              </span>
            ))}
            {changes && (
              <span className="flex items-center justify-between gap-4 p-3 text-sm font-semibold w-full">
                Total equity <span className="tabular-nums">{money(changes.totals.closing)}</span>
              </span>
            )}

            <hr />
            <EquityForm EXPRESS_PRIVATE_URL={baseUrl} user={userData.user}  Accounts={DecryptedData.account} VendorsList={DecryptedData.vendors}/>
          </nav>
        </Notch>{" "}
        {/* Main Content Area */}
        <main className="flex-1 ">
          <Page data={DecryptedData.Eqt} changes={changes} EXPRESS_PRIVATE_URL={baseUrl} userData={userData}/>
        </main>
      </div>
  );
}
