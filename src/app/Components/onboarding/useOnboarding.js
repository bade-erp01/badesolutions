"use client";

// The person's getting-started state (backend GET /api/onboarding, lib/onboarding.js), shared by the
// header button, the menu and the home page. `starter` is the short first-weeks view for administrators
// of a new business (backend lib/onboarding/starter.js); it is null for everyone else.

import useSWR, { mutate } from "swr";
import { Maximize2, Minimize2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "../../../../Functions/Mics";

const KEY = "/api/onboarding";
const fetcher = async (url) => {
  const r = await api.get(url);
  if (!r.ok) throw new Error(r.data?.error || "Couldn't load your getting-started list.");
  return r.data;
};

// read again and put in the cache here: mutate(KEY) alone asks the first component using the key, and one
// that only reads the cache (chat/ChatIntro.js) has nothing to fetch with. Not loaded: the old list stays.
export const reloadOnboarding = () => mutate(KEY, fetcher(KEY), { revalidate: false }).catch(() => {});
export function useOnboarding(on = true) {
  const { data, error } = useSWR(on ? KEY : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 1500, shouldRetryOnError: false });
  return { data: data || null, failed: Boolean(error) };
}

/** Could this person be in the starter view? Known from the session, so nobody else ever waits for it. */
export const mayBeStarting = (user) => {
  const at = Date.parse(user?.business?.activationAt || "");
  return user?.user?.isAdmin === true && user.user.isDev !== true && at > 0 && Date.now() - at < 14 * 86400000;
};

export async function setShowEverything(showAll) {
  const r = await api.post("/api/onboarding/starter", { showAll });
  if (!r.ok) return ErrorMessage(r.data?.error || "Couldn't change the view. Please try again.");
  return reloadOnboarding();
}

/** "Show everything" / "Back to the short view", for the menus. Nothing for everyone else. */
export function StarterToggle({ starter, className = "", onDone }) {
  if (!starter) return null;
  const Icon = starter.active ? Maximize2 : Minimize2;
  return (
    <Button type="button" variant="outline" className={`w-full justify-start gap-2 ${className}`} onClick={async () => { await setShowEverything(starter.active); onDone?.(); }}>
      <Icon className="h-4 w-4" aria-hidden="true" /> {starter.active ? "Show everything" : "Back to the short view"}
    </Button>
  );
}
