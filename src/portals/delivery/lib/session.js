"use client";

// The logged-in agent (GET /me), shared by every page. Pages wrapped in <RequireLogin>
// only render once the session is confirmed; a password that must change sends the agent
// to /change-password first.

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import api from "@/portals/delivery/lib/api";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [state, setState] = useState({ loading: true, me: null });

  const refresh = useCallback(async () => {
    const r = await api.get("/me");
    setState({ loading: false, me: r.ok ? r.data : null });
    return r.ok ? r.data : null;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await api.post("/logout");
    setState({ loading: false, me: null });
    window.location.assign("/delivery/login");
  }, []);

  return <SessionContext.Provider value={{ ...state, refresh, logout }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

export function RequireLogin({ children }) {
  const { loading, me } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!me) router.replace(`/delivery/login?next=${encodeURIComponent(pathname)}`);
    else if (me.mustChangePassword && pathname !== "/delivery/change-password") router.replace("/delivery/change-password");
  }, [loading, me, pathname, router]);

  if (loading || !me || (me.mustChangePassword && pathname !== "/delivery/change-password")) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-p-muted">
        <span className="animate-pulse">Loading…</span>
      </div>
    );
  }
  return children;
}
