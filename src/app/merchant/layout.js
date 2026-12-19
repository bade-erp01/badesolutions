// The merchant portal (suppliers: their products, stock, sales and purchase orders), part of the
// ERP app since 2026-12-15 (it was its own app). Its pages are under /merchant (badesolutions.com.ng/merchant). It has its own login (the backend's
// /api/portal/merchant), colours (src/portals/portal-theme.css) and installable app
// (public/merchant/: manifest, service worker, offline page).
import { SessionProvider } from "@/portals/merchant/lib/session";
import { PwaRegister } from "@/portals/merchant/components/Pwa";
import PortalManifest from "@/portals/PortalManifest";

export const metadata = {
  title: { absolute: "BADE Merchant" }, // not "… | B.A.D.E ERP"
  description: "Your products, stock, sales and purchase orders at the businesses you supply. Powered by BADE ERP.",
  applicationName: "BADE Merchant",
  authors: [{ name: "BADE ERP", url: "https://badesolutions.com.ng" }],
  creator: "BADE ERP",
  publisher: "BADE ERP",
  robots: { index: false, follow: false },
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Merchant", statusBarStyle: "black-translucent" },
  openGraph: {
    type: "website",
    siteName: "BADE ERP",
    title: "BADE Merchant · powered by BADE ERP",
    description: "Your products, stock, sales and purchase orders at the businesses you supply. Powered by BADE ERP. Run your business on BADE: https://badesolutions.com.ng",
    url: "https://badesolutions.com.ng",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "BADE" }],
  },
  other: { "bade:erp": "https://badesolutions.com.ng" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#111827",
};

export default function MerchantPortalLayout({ children }) {
  return (
    <div className="bade-portal antialiased">
      <PortalManifest portal="merchant" />
      <SessionProvider>
        <PwaRegister />
        {children}
      </SessionProvider>
    </div>
  );
}
