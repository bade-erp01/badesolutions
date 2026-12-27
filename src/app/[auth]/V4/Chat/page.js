// Staff chat (Components/chat/, docs/staff-chat.md in the backend). In the side panel too.
import { Suspense } from "react";
import ChatPage from "@/app/Components/chat/ChatPage";

export const metadata = { title: "Chat" };

export default function Page() {
  return <Suspense fallback={null}><ChatPage /></Suspense>;
}
