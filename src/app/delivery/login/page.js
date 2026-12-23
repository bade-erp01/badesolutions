"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import api from "@/portals/delivery/lib/api";
import { Alert, Button, Field, Input } from "@/portals/delivery/components/ui";
import Image from "next/image";
import { InstallButton } from "@/portals/delivery/components/Pwa";
import PoweredByBade from "@/portals/delivery/components/PoweredByBade";
import Turnstile, { TURNSTILE_SITE_KEY, SIGN_IN_UNLOCK_MS } from "@/components/Turnstile";

function LoginForm() {
  const params = useSearchParams();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Cloudflare Turnstile: keeps bots off the sign-in (empty until the check passes)
  const [humanToken, setHumanToken] = useState("");
  // the security check can't be used, or gave no answer in 15 s: sign-in goes on without it
  // (the server decides whether that is accepted)
  const [humanUnavailable, setHumanUnavailable] = useState(false);
  const needHuman = Boolean(TURNSTILE_SITE_KEY) && !humanUnavailable;
  const [humanReset, setHumanReset] = useState(0);
  // the same login at several businesses: the businesses to choose from (backend accounts.login)
  const [choices, setChoices] = useState(null);

  const submit = async (e, account) => {
    e?.preventDefault();
    if (busy) return;
    if (needHuman && !humanToken) {
      setError("Please complete the security check.");
      return;
    }
    setBusy(true);
    setError("");
    const r = await api.post("/login", { login: login.trim(), password, turnstileToken: humanToken, ...(account ? { account } : {}) });
    if (!r.ok) {
      setBusy(false);
      setHumanToken("");
      setHumanReset((n) => n + 1); // a check is used once: get a fresh one
      if (r.data?.code === "CHOOSE_BUSINESS" && Array.isArray(r.data.choices)) {
        setChoices(r.data.choices);
        return;
      }
      setChoices(null);
      setError(r.error);
      return;
    }
    const next = params.get("next");
    // full reload so the session is read fresh everywhere
    window.location.assign(r.data?.mustChangePassword ? "/delivery/change-password" : next && (next === "/delivery" || next.startsWith("/delivery/")) ? next : "/delivery");
  };

  if (choices) {
    return (
      <div className="space-y-4">
        <div>
          <p className="font-semibold">Which business?</p>
          <p className="text-sm text-p-muted">You sign in at more than one business. Choose the one to open.</p>
        </div>
        <ul className="space-y-2">
          {choices.map((c) => (
            <li key={c.account}>
              <button
                type="button"
                disabled={busy || (needHuman && !humanToken)}
                onClick={() => submit(null, c.account)}
                className="flex w-full items-center gap-3 rounded-xl border border-p-line bg-p-surface p-3 text-left font-medium hover:bg-p-bg disabled:opacity-50"
              >
                {c.logo ? (
                  <img src={c.logo} alt="" className="h-9 w-9 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-p-bg text-sm font-semibold">{c.business.slice(0, 1)}</span>
                )}
                {c.business}
              </button>
            </li>
          ))}
        </ul>
        {error && <Alert>{error}</Alert>}
        <Turnstile onToken={setHumanToken} onUnavailable={() => setHumanUnavailable(true)} resetKey={humanReset} unlockAfterMs={SIGN_IN_UNLOCK_MS} />
        <Button type="button" variant="ghost" className="w-full" onClick={() => { setChoices(null); setPassword(""); }}>Back</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Phone number or email">
        <Input autoComplete="username" inputMode="email" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="0803 123 4567" required />
      </Field>
      <Field label="Password">
        <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </Field>
      {params.get("reason") === "elsewhere" && !error && (
        <Alert>You were signed out because this account signed in on another phone. One phone per account: sign in here to use this phone instead.</Alert>
      )}
      {error && <Alert>{error}</Alert>}
      <Turnstile onToken={setHumanToken} onUnavailable={() => setHumanUnavailable(true)} resetKey={humanReset} unlockAfterMs={SIGN_IN_UNLOCK_MS} />
      <Button type="submit" className="w-full" disabled={busy || (needHuman && !humanToken)}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Image src="/icons/icon-192.png" priority alt="BADE" width={48} height={48} className="h-12 w-12 rounded-2xl" />
          <InstallButton />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Delivery sign in</h1>
        <p className="text-sm text-p-muted">Use the phone number or email and password your company gave you.</p>
      </div>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
      <PoweredByBade className="mt-10" />
    </main>
  );
}
