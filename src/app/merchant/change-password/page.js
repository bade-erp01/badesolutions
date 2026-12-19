"use client";

import { useState } from "react";
import api from "@/portals/merchant/lib/api";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import { Alert, Button, Field, Input } from "@/portals/merchant/components/ui";

function ChangePasswordForm() {
  const { me, refresh } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const tooShort = next.length > 0 && next.length < 8;
  const mismatch = again.length > 0 && next !== again;

  const submit = async (e) => {
    e.preventDefault();
    if (busy || tooShort || mismatch || !next) return;
    setBusy(true);
    setError("");
    const r = await api.post("/password", { currentPassword: current, newPassword: next });
    if (!r.ok) {
      setBusy(false);
      setError(r.error);
      return;
    }
    await refresh();
    window.location.assign("/merchant");
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Set your password</h1>
      <p className="mb-6 mt-2 text-sm text-p-muted">
        {me?.mustChangePassword ? "You signed in with a temporary password. Choose your own to continue." : "Choose a new password."}
      </p>
      <form onSubmit={submit} className="space-y-4">
        <Field label={me?.mustChangePassword ? "Temporary password" : "Current password"}>
          <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </Field>
        <Field label="New password" hint="At least 8 characters" error={tooShort ? "Use at least 8 characters." : ""}>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        </Field>
        <Field label="New password again" error={mismatch ? "The passwords don't match." : ""}>
          <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" className="w-full" disabled={busy || tooShort || mismatch || !next || !again}>
          {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <RequireLogin>
      <ChangePasswordForm />
    </RequireLogin>
  );
}
