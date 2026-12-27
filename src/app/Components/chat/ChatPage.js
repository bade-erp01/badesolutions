"use client";

// The chat as a page (ERP /Chat, Sales Portal /SalesPortal/Chat): the whole screen on a phone. The open
// chat is in the address (?chat=), so a notification opens it and the phone's back button works.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ChatApp from "./ChatApp";
import { useChatPlace, useOpenRequests } from "./chatApi";

export default function ChatPage() {
  const router = useRouter(), params = useSearchParams(), { page, portal, root } = useChatPlace();
  const id = params.get("chat"), seq = Number(params.get("at")) || undefined, open = /^[a-f0-9]{24}$/i.test(id || "") ? { id, seq } : null;
  const go = (next, at) => {
    const to = next ? `${page}?chat=${next}${at ? `&at=${at}` : ""}` : page;
    if (open || !next) router.replace(to, { scroll: false }); else router.push(to, { scroll: false });
  };
  useOpenRequests((next) => { go(next); return true; });
  // with the keyboard open, the writing box stays above it
  const [height, setHeight] = useState(null);
  useEffect(() => {
    const v = window.visualViewport; if (!v) return undefined;
    const fit = () => setHeight(v.height < window.innerHeight - 80 ? v.height : null);
    v.addEventListener("resize", fit);
    return () => v.removeEventListener("resize", fit);
  }, []);
  return (
    <div className={`max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-50 max-md:h-dvh max-md:pt-[env(safe-area-inset-top,0px)] max-md:pb-[env(safe-area-inset-bottom,0px)] max-md:bg-background ${portal ? "md:mx-auto md:h-dvh md:max-w-5xl md:border-x" : "md:h-[calc(100dvh-9rem)] md:overflow-hidden md:rounded-xl md:border"}`} style={height ? { height } : undefined}>
      <ChatApp open={open} onOpen={go} split onClose={() => router.push(portal ? `${root}/Dashboard` : root)} />
    </div>
  );
}
