"use client";

// Settings → Customer birthdays: a birthday email to customers with a date of birth and an email,
// at 09:00 on their birthday (backend lib/customerBirthday.js, GET/PUT /api/customer-birthday/settings).
// Off until an admin switches it on; the business can write its own message or keep the standard one.

import { useEffect, useState } from "react";
import { Cake, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const MAX = 500;
// the message as a customer called Ada would get it
const fill = (template, business) => String(template || "").split("{name}").join("Ada").split("{business}").join(business || "us");

export default function CustomerBirthdays({ isAdmin, businessName }) {
  const [loaded, setLoaded] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    api.get("/api/customer-birthday/settings").then((r) => {
      if (!r.ok) return setProblem(r.error || "Could not load the setting");
      setLoaded(r.data);
      setEnabled(r.data.enabled === true);
      setMessage(r.data.message || "");
    });
  }, [isAdmin]);

  if (!isAdmin) return null;

  const custom = message.trim();
  const missingName = custom && !custom.includes("{name}");

  const save = async () => {
    setBusy(true);
    setProblem("");
    const r = await api.put("/api/customer-birthday/settings", { enabled, message: custom });
    setBusy(false);
    if (!r.ok) {
      setProblem(r.error || "Not saved");
      return ErrorMessage(r.error || "Not saved");
    }
    setLoaded(r.data);
    SuccessToast(r.data.message || "Saved");
  };

  return (
    <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-col space-y-1.5 p-6">
        <h3 className="flex items-center gap-2 font-semibold leading-none tracking-tight">
          <Cake className="h-5 w-5" /> Customer birthdays
        </h3>
        <p className="text-sm text-muted-foreground">
          Send customers a birthday email at 09:00 on their birthday. Only customers with a date of birth (on their page in
          the CRM, or entered when they were added) and an email address get one, once a year. It goes out from your own
          email account if you set one up under Email sending, otherwise from BADE’s under your business name; replies come to
          you. A short “Sent with BADE” line is added at the bottom.
        </p>
      </div>
      <div className="space-y-5 p-6 pt-0">
        {!loaded && !problem && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        )}
        {loaded && (
          <>
            <label className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <span>
                <span className="block text-sm font-medium">Send birthday emails</span>
                <span className="block text-xs text-muted-foreground">Off until you switch it on.</span>
              </span>
              <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Send birthday emails" />
            </label>

            <div className="space-y-2">
              <label htmlFor="birthdayMessage" className="text-sm font-medium">
                Your message <span className="text-xs font-normal text-muted-foreground">(optional)</span>
              </label>
              <textarea
                id="birthdayMessage"
                value={message}
                maxLength={MAX}
                rows={3}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={loaded.defaultMessage}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-sm"
              />
              <p className={`text-xs ${missingName ? "text-red-600" : "text-muted-foreground"}`}>
                {missingName
                  ? "Put {name} where the customer's name goes."
                  : "Leave empty to use the standard message above. {name} is the customer's contact name, {business} your business name."}{" "}
                <span className="whitespace-nowrap">{custom.length}/{MAX}</span>
              </p>
            </div>

            <div className="rounded-lg bg-muted/50 p-4 text-sm">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Preview</p>
              <p className="whitespace-pre-wrap">{fill(custom || loaded.defaultMessage, businessName)}</p>
            </div>

            {problem && <p className="text-sm text-red-600">{problem}</p>}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={save}
                disabled={busy || missingName}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </button>
            </div>
          </>
        )}
        {problem && !loaded && <p className="text-sm text-red-600">{problem}</p>}
      </div>
    </div>
  );
}
