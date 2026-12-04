import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "BADE Store SDK for developers: build your own online store on B.A.D.E",
  description:
    "Use @bade/store-sdk and the BADE Store API to build your own online store or shopping app on a B.A.D.E business's products, prices, stock, customers and orders.",
  path: "/developers",
  keywords: ["BADE Store SDK", "@bade/store-sdk", "BADE Store API", "e-commerce API Nigeria", "headless commerce Nigeria"],
});

export default function DevelopersLayout({ children }) {
  return children;
}
