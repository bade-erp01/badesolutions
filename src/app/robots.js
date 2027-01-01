const BASE_URL = "https://badesolutions.com.ng";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/get-started"],
        disallow: [
          "/api/",
          "/ingest/", // PostHog proxy
          "/auth/",
          "/*/V5",
          "/*/V4", // the ERP (needs a login; pages also send X-Robots-Tag: noindex)
          "/SalesPortal/",
          "/Order/",
          "/Search/",
          "/timeoff-request/",
          "/onboarding-success",
          "/onbarding-error",
          "/open", // where the installed app starts
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
