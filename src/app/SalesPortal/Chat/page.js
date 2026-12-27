// Staff chat in the Sales Portal: the same chats as in the ERP.
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { fetchUser } from "../../../../Functions/whoIsSalesPerson";
import ChatPage from "@/app/Components/chat/ChatPage";

export const metadata = { title: "Chat", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const userData = await fetchUser();
  if (!userData?.user || !userData?.business || userData.user.status !== "active") redirect(userData?.reason === "elsewhere" ? "/SalesPortal/Login?reason=elsewhere" : "/SalesPortal/Login");
  return <Suspense fallback={null}><ChatPage /></Suspense>;
}
