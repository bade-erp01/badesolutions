"use client";

import { useEffect, useState } from "react";

// True on phones (below Tailwind's md, 768px). False on the server and until the page has
// mounted, so the first paint is the desktop layout and only one layout is ever rendered.
export const PHONE_QUERY = "(max-width: 767px)";

export default function useIsPhone() {
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY);
    if (!mq) return;
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return isPhone;
}
