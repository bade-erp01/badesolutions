"use client";

// The public events page: its address (/events/<slug>) and on / off.   PUT /api/events/settings

import { useState } from "react";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

export default function EventsSettings({ settings, onSaved }) {
  const [slug, setSlug] = useState(settings?.slug || settings?.suggestedSlug || "");
  const [enabled, setEnabled] = useState(settings?.enabled === true);
  const [busy, setBusy] = useState(false);
  if (!settings) return <Loader2 className="h-4 w-4 animate-spin" />;
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const save = async () => {
    setBusy(true);
    const r = await api.put("/api/events/settings", { slug: slug.trim().toLowerCase(), enabled });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Couldn't save");
    SuccessToast(r.data.enabled ? "Your events page is on" : "Saved");
    onSaved(r.data);
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Events page</CardTitle>
        <CardDescription>Your published events are listed here, and people register for free tickets from it. Share the link on your website and social media.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Address</Label>
          <div className="flex items-center gap-1 text-sm">
            <span className="text-muted-foreground">{origin}/events/</span>
            <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} maxLength={50} className="max-w-xs" />
          </div>
          <p className="text-xs text-muted-foreground">Small letters, numbers and hyphens.</p>
        </div>
        <label className="flex items-center gap-3 text-sm"><Switch checked={enabled} onCheckedChange={setEnabled} />The events page is on</label>
        {settings.url && settings.enabled && <p className="text-sm">Live at <a className="text-primary underline" href={settings.url} target="_blank" rel="noreferrer">{settings.url}</a></p>}
        <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
      </CardContent>
    </Card>
  );
}
