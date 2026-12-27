"use client";

// "Chat is here": points at the chat icon once per person, in the ERP or the Sales Portal, whichever they
// open first. Seen is kept on their account (backend lib/onboarding.js, "chat-intro"), so it never plays
// again, on any device. It waits for its turn: never over another tour or an open window.

import { useEffect, useRef } from "react";
import useSWR, { mutate } from "swr";
import { usePathname, useRouter } from "next/navigation";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { UNREAD, call, openChat, useChatPlace } from "./chatApi";

const WAIT = 6; // quiet seconds first, so a new person's own screen tour starts before this
const icon = () => [...document.querySelectorAll('[data-tour="chat"]')].find((el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
const busy = () => document.visibilityState !== "visible" || Boolean(document.querySelector('.driver-popover, [role="dialog"][data-state="open"], [role="alertdialog"]'));
let shown = false; // an answer already on its way must not start it twice

export default function ChatIntro() {
  const { data } = useSWR(UNREAD, null), { page } = useChatPlace(), path = usePathname(), router = useRouter();
  const go = useRef(null);
  useEffect(() => { go.current = () => openChat(null, router, page); });
  // not during a new business's short first-weeks view (read from the cache only: Components/onboarding)
  const { data: onboarding } = useSWR("/api/onboarding", null);
  const due = data?.introSeen === false && path !== page && !onboarding?.starter?.active; // undefined: an older backend, so nothing
  useEffect(() => {
    if (!due || shown) return undefined;
    let quiet = 0, d = null;
    const timer = setInterval(() => {
      const el = icon();
      quiet = !el || busy() ? 0 : quiet + 1;
      if (quiet < WAIT) return;
      clearInterval(timer);
      if (shown) return;
      shown = true;
      const close = () => d.destroy();
      el.addEventListener("click", close, { once: true });
      d = driver({ animate: true, allowClose: true, stagePadding: 6, onDestroyed: () => { el.removeEventListener("click", close); mutate(UNREAD, (u) => u && { ...u, introSeen: true }, { revalidate: false }); } });
      d.highlight({
        element: el,
        popover: {
          title: "Chat is here", side: "bottom", align: "end",
          description: "Message your colleagues one to one or in groups. Send photos and share bills, customers and products. Need help with BADE? Write to BADE Support there too.",
          showButtons: ["previous", "next", "close"], prevBtnText: "Got it", nextBtnText: "Open chat",
          onPrevClick: close, onNextClick: () => { close(); go.current(); },
        },
      });
      call("post", "/api/onboarding/seen", { tourId: "chat-intro" }).catch(() => {}); // not saved: it plays again next visit
    }, 1000);
    return () => { clearInterval(timer); d?.destroy(); };
  }, [due]);
  return null;
}
