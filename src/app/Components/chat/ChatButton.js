"use client";

// The chat icon with the unread number (headers of the ERP and the Sales Portal). On the ERP's desktop
// it opens a side panel that stays while you work; elsewhere the chat's page.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Maximize2, MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import ChatApp from "./ChatApp";
import ChatIntro from "./ChatIntro";
import { countUnread, isOnScreen, openChat, useChatPlace, useLive, useOpenRequests, useUnread } from "./chatApi";

export default function ChatButton({ panel = false }) {
  const router = useRouter(), { page } = useChatPlace(), path = usePathname() || "", unread = useUnread();
  const [shown, setShown] = useState(false), [open, setOpen] = useState(null);
  const onPage = path === page, wide = () => panel && !onPage && window.matchMedia("(min-width: 768px)").matches;
  useOpenRequests((id) => { if (!wide()) return false; setOpen(id ? { id } : null); setShown(true); return true; });
  useEffect(() => { if (onPage) setShown(false); }, [onPage]);
  const close = () => setShown(false);
  return (
    <>
      <Button type="button" variant="ghost" size="icon" className="relative shrink-0" data-tour="chat" onClick={() => (shown ? close() : openChat(null, router, page))} aria-label={`Chat${unread ? `, ${unread} unread` : ""}`} aria-expanded={panel ? shown : undefined}>
        <MessageCircle className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">{unread > 99 ? "99+" : unread}</span>}
      </Button>
      {panel && shown && createPortal(
        <aside aria-label="Chat" className="fixed inset-y-0 right-0 z-50 hidden w-[24rem] border-l shadow-2xl md:block print:hidden">
          <ChatApp
            open={open} onOpen={(id, seq) => setOpen(id ? { id, seq } : null)}
            end={<><Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => router.push(open ? `${page}?chat=${open.id}` : page)} aria-label="Open the chat page"><Maximize2 className="h-4 w-4" /></Button><Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={close} aria-label="Close the chat"><X className="h-5 w-5" /></Button></>}
          />
        </aside>,
        document.body, // the header is blurred, which would hold a fixed panel inside it
      )}
    </>
  );
}

/** Once per page: the pop-up for a new message, the unread number, and "Chat is here" the first time. A busy chat keeps one pop-up, with its newest words. */
export function ChatAlerts() {
  const router = useRouter(), { page } = useChatPlace(), { subscribe } = useLive();
  useEffect(() => subscribe("chat:message", (d = {}) => {
    const { roomId, message, chat, mentioned, mine } = d;
    countUnread(d);
    if (mine || !message || (chat.muted && !mentioned) || isOnScreen(roomId)) return;
    const what = message.text || (message.card ? `Shared a ${message.card.kind}` : "Sent a file");
    toast(mentioned ? `${message.by} mentioned you${chat.type === "group" ? ` in ${chat.name}` : ""}` : chat.type === "group" ? `${message.by} in ${chat.name}` : message.by, {
      id: `chat-${roomId}`, description: what.length > 140 ? `${what.slice(0, 140)}…` : what, duration: 8000,
      action: { label: "Open", onClick: () => openChat(roomId, router, page) },
    });
  }), [subscribe, router, page]);
  return <ChatIntro />;
}
