// The delivery portal (delivery people: their deliveries, confirmed with a code, a photo and a signature), part of the
// ERP app since 2026-12-15 (it was its own app). Its pages are under /delivery (badesolutions.com.ng/delivery). It has its own login (the backend's
// /api/portal/delivery), colours (src/portals/portal-theme.css) and installable app
// (public/delivery/: manifest, service worker, offline page).
import { SessionProvider } from "@/portals/delivery/lib/session";
import { PwaRegister } from "@/portals/delivery/components/Pwa";
import PushNotifications from "@/portals/delivery/components/PushNotifications";
import LocationBeacon from "@/portals/delivery/components/LocationBeacon";
import PortalManifest from "@/portals/PortalManifest";

export const metadata = {
  title: { absolute: "BADE Deliveries" }, // not "… | B.A.D.E ERP"
  description: "Your deliveries: confirm each drop with the customer's code, a photo and a signature. Powered by BADE ERP.",
  applicationName: "BADE Deliveries",
  authors: [{ name: "BADE ERP", url: "https://badesolutions.com.ng" }],
  creator: "BADE ERP",
  publisher: "BADE ERP",
  robots: { index: false, follow: false },
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Deliveries", statusBarStyle: "black-translucent" },
  openGraph: {
    type: "website",
    siteName: "BADE ERP",
    title: "BADE Deliveries · powered by BADE ERP",
    description: "Your deliveries: confirm each drop with the customer's code, a photo and a signature. Powered by BADE ERP. Run your business on BADE: https://badesolutions.com.ng",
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

export default function DeliveryPortalLayout({ children }) {
  return (
    <div className="bade-portal antialiased">
      <PortalManifest portal="delivery" />
      <SessionProvider>
        <PwaRegister />
        <PushNotifications />
        {/* the driver's position every 2 minutes, for the business's live map */}
        <LocationBeacon />
        {children}
      </SessionProvider>
    </div>
  );
}
