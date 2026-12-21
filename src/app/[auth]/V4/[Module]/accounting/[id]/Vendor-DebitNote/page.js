import Notch from "@/app/Components/Notch";
import { fetchUser } from "../../../../../../../../Functions/useerDataRefresh";
import BackButton from "@/app/Components/BackBotton";
import { serverApi } from "@/lib/serverApi";
import { notFound } from 'next/navigation';
import VendorCreditnoteTable from "@/app/Components/VendorCreditNoteTable"
import VendorDebitNoteModal from "@/app/Components/Accounting/VendorDebitNote"
import NotesReport from "@/app/Components/Reports/NotesReport";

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

export default async function page({ params }) {
  const userData = await fetchUser();
  const moduleList = await params;

   // check if user has access to crm and cash register
  const AccountingFinder = userData.user.Apps.find(app=>{
    return app.Name === "Accounting"
  })

  if(!AccountingFinder){
    return notFound()
  }

  // check if user has access to crm and cash register
  const StoreFinder = userData.user.Apps.find(app=>{
    return app.Name === "Stores Operations"
  })

  

  // fetch all credit payment from all bank account 
  const baseUrl = process.env.EXPRESS_PRIVATE_URL;
    const [vendors,VendorDebitNotes] = await Promise.all([
        serverApi(`/api/Vendors`),

    // get vendor memo
     serverApi(`/api/VendorDebit`)

    ])

    const vendorsList = vendors.data;
    const VendorDrNs = VendorDebitNotes.data || {};
    
  try {
   
    return (
      <div className="flex flex-col overflow-hidden">
          {/* Sidebar */}
          <Notch>
            <BackButton />
            <hr className="border-gray-100 mb-4" />
            <VendorDebitNoteModal customersList={vendorsList} baseUrl={baseUrl} userData={userData}/>
            {(userData.user.isAdmin || userData.user.isCFO || userData.user.isAccountant) && <NotesReport kind="vendor-debit" business={userData.business} />}
          </Notch>

          {/* Main Content */}
          <main className="flex-1">
            <VendorCreditnoteTable data={VendorDrNs.VendorDebitNotes || []} vendorsList={vendorsList || []} />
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
