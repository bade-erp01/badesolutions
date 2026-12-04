import { pageMetadata, NOINDEX } from "@/lib/seo";

// Kept out of search results until the Store SDK and API are live (the page stays reachable).
export const metadata = {
  ...pageMetadata({
    title: "BADE Store SDK for developers: build your own online store on B.A.D.E",
    description:
      "Use @bade/store-sdk and the BADE Store API to build your own online store or shopping app on a B.A.D.E business's products, prices, stock, customers and orders.",
    path: "/developers",
    keywords: ["BADE Store SDK", "@bade/store-sdk", "BADE Store API", "e-commerce API Nigeria", "headless commerce Nigeria"],
  }),
  robots: NOINDEX,
};

export default function DevelopersLayout({ children }) {
  return children;
}
