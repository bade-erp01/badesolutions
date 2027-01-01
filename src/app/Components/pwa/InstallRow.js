"use client";

// "Install BADE on your phone" in the Getting started list and on a new business's first page. Installs
// straight away where the browser can, otherwise shows the steps for this phone or computer. It isn't
// part of the "3 of 8 done" count: that comes from the backend, and installing is per device.

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { installPlace, promptInstall, useInstall } from "@/lib/pwa/install";

const STEPS = {
  iphone: ["Open BADE in Safari.", "Tap the Share button.", "Choose “Add to Home Screen”, then Add.", "Open BADE from your Home Screen and log in."],
  android: ["Open your browser's menu (the three dots).", "Choose “Install app” or “Add to Home screen”.", "Open BADE from your home screen."],
  computer: ["Click the install icon at the right end of the address bar.", "No icon? Open the browser's menu (the three dots) and look for “Install” or “Apps”.", "Open BADE from your desktop or start menu."],
  "mac-safari": ["In the menu at the top, click File.", "Choose “Add to Dock”.", "Open BADE from your Dock."],
  firefox: ["Firefox on a computer can't install BADE.", "Open BADE in Chrome or Edge and log in.", "Click the install icon at the right end of the address bar."],
};

export default function InstallRow({ className = "" }) {
  const { canInstall, installed } = useInstall();
  const [place, setPlace] = useState(null); // known only in the browser
  const [open, setOpen] = useState(false);
  useEffect(() => setPlace(installPlace()), []);
  if (!place) return null;
  const phone = place === "iphone" || place === "android";

  return (
    <div className={`rounded-lg border p-3 ${className}`} data-install-row>
      <div className="flex items-start gap-3">
        {installed
          ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-label="Done" />
          : <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-medium ${installed ? "text-muted-foreground line-through" : ""}`}>
            {phone ? "Install BADE on your phone" : "Install BADE on your phone or computer"}
          </p>
          <p className="text-xs text-muted-foreground">{installed ? "Installed on this device." : "Open your dashboard in one tap, without typing the address."}</p>
        </div>
        {!installed && (canInstall ? (
          <Button size="sm" variant="secondary" className="h-7 shrink-0 gap-1 text-xs max-sm:min-h-11" onClick={promptInstall}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Install
          </Button>
        ) : (
          <Button size="sm" variant="secondary" className="h-7 shrink-0 text-xs max-sm:min-h-11" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? "Hide" : "Show me how"}
          </Button>
        ))}
      </div>
      {!installed && !canInstall && open && (
        <ol className="mt-3 list-decimal space-y-1 pl-12 text-sm text-muted-foreground">
          {STEPS[place].map((s) => <li key={s}>{s}</li>)}
        </ol>
      )}
      {!installed && !phone && (canInstall || open) && (
        <p className="mt-2 pl-8 text-xs text-muted-foreground">On your phone: open badesolutions.com.ng, log in, and BADE offers to install.</p>
      )}
    </div>
  );
}
