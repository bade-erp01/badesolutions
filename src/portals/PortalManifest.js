"use client";

// The merchant and delivery portals install as their own apps ("BADE Merchant" opening on
// /merchant, "BADE Deliveries" on /delivery). Next.js puts the ERP's manifest (src/app/manifest.js)
// on every page and a section can't override it, so the link is pointed at the portal's own
// (public/<portal>/manifest.webmanifest) here, like the Sales Portal does (SalesPortal/_ui/SalesManifest.js).

import { useEffect } from "react";

export default function PortalManifest({ portal }) {
  useEffect(() => {
    let link = document.querySelector('link[rel="manifest"]');
    const previous = link?.getAttribute("href") || null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.setAttribute("href", `/${portal}/manifest.webmanifest`);
    return () => {
      if (previous) link.setAttribute("href", previous);
    };
  }, [portal]);
  return null;
}
