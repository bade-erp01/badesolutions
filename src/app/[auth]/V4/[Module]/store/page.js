import { fetchUser } from "../../../../../../Functions/useerDataRefresh";
import Link from "next/link";
import { serverApi } from "@/lib/serverApi";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { 
  Card as UiCard, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Store } from "lucide-react";
import StoreMenu from "./StoreMenu";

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
  robots: "index, follow",
  viewport: "width=device-width, initial-scale=1, theme-color=#f4a8ff",
  ogTitle:
    "Business Automated Dynamic Enterprise [B.A.D.E] | Next-Level Automation",
  ogDescription:
    "Streamline your business with AI-driven automation, real-time insights, and scalability",
  ogImage: "/assets/bade.png",
  ogUrl: "https://badesolutions.com.ng",
  twitterCard: "/assets/bade.png",
  twitterTitle: "Business Automated Dynamic Enterprise [B.A.D.E]",
  twitterDescription:
    "Automate and optimize your enterprise with cutting-edge business solutions",
  twitterImage: "/assets/bade.png",
  favicon: "/favicon.ico",
};

export default async function storelayout({ children, params }) {
  const moduleList = await params;
  const userData = await fetchUser();
  const res = await serverApi(`/api/Stores`);

  const StoreList = res.data;
  const stores = StoreList || [];

  return (
    <div className="flex flex-col">
      {/* Sidebar */}
      <StoreMenu base={`/${moduleList.auth}/V4`} userData={userData} stores={stores} />

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <UiCard className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              Stores Overview
              <Badge variant="secondary">{stores.length} Stores</Badge>
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Store Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>used as E-commerce?</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stores.length > 0 ? (
                  stores.map((store) => (
                    <TableRow key={store._id}>
                      <TableCell className="font-medium">
                        <Link href={`/${moduleList.auth}/V4/${moduleList.Module}/${moduleList.Module}/${store._id}`} className="text-indigo-500">
                          {store.WHName || "Unnamed Store"}
                        </Link>
                      </TableCell>
                      <TableCell>{store.InvoiceNo?.toUpperCase() || "—"}</TableCell>
                      <TableCell>{store.Address || "—"}</TableCell>
                      <TableCell>
                        {store.Tel || store.Email || "—"}
                      </TableCell>
                      <TableCell>
                        {store.E_commerce ? (
                          <Store className="h-6 w-6 text-muted-foreground" />
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={store.status === "Active" ? "default" : "secondary"}
                        >
                          {store.status || "Active"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell 
                      colSpan={6} 
                      className="h-24 text-center text-muted-foreground"
                    >
                      No stores found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </UiCard>
      </main>
    </div>
  );
}