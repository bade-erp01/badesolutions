"use client";

// The careers page settings (HR): its address, on/off, the introduction, how long unsuccessful
// candidates' data is kept, and AI CV summaries (only with the Reg AI app).
//   PUT /api/recruitment/settings

import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import { selectCls } from "./shared";

export default function CareersSettings({ settings, onSaved }) {
  const [f, setF] = useState({
    slug: settings.slug || settings.suggestedSlug || "",
    enabled: settings.enabled,
    intro: settings.intro || "",
    retentionMonths: settings.retentionMonths,
    aiSummaries: settings.aiSummaries,
  });
  const [busy, setBusy] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const preview = `${(settings.url && settings.url.replace(/\/jobs\/.*$/, "")) || origin}/jobs/${f.slug || "…"}`;

  const save = async () => {
    setBusy(true);
    const body = { intro: f.intro, retentionMonths: Number(f.retentionMonths), enabled: f.enabled, ...(f.slug !== settings.slug ? { slug: f.slug } : {}), ...(settings.aiAvailable ? { aiSummaries: f.aiSummaries } : {}) };
    const r = await api.put("/api/recruitment/settings", body);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not saved");
    SuccessToast(r.data.enabled ? "Saved: your careers page is live" : "Saved");
    onSaved({ ...settings, ...r.data });
  };

  return (
    <div className="max-w-2xl space-y-5">
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={f.enabled} onCheckedChange={(v) => setF((p) => ({ ...p, enabled: v }))} />
        <span><b>Careers page {f.enabled ? "on" : "off"}</b><span className="block text-muted-foreground">When it&apos;s off, nobody can see your jobs or apply.</span></span>
      </label>

      <div className="space-y-1.5">
        <Label>Page address</Label>
        <Input value={f.slug} onChange={(e) => setF((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))} maxLength={50} />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="break-all">{preview}</span>
          {settings.url && f.slug === settings.slug && (
            <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(settings.url).then(() => SuccessToast("Link copied"))} aria-label="Copy link"><Copy className="h-3.5 w-3.5" /></Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Share it on your website, WhatsApp and social media. Changing it breaks links you&apos;ve already shared.</p>
      </div>

      {settings.feedUrl && f.slug === settings.slug && (
        <div className="space-y-1.5">
          <Label>Job-board feed</Label>
          <div className="flex items-center gap-2 text-xs">
            <span className="break-all rounded bg-muted px-2 py-1">{settings.feedUrl}</span>
            <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(settings.feedUrl).then(() => SuccessToast("Feed address copied"))} aria-label="Copy feed address"><Copy className="h-3.5 w-3.5" /></Button>
          </div>
          <p className="text-xs text-muted-foreground">Give this address to job boards that take XML feeds (Indeed, Jobberman and other aggregators): your open jobs are listed there automatically, and applicants come back to your careers page. Google for Jobs finds your job pages by itself.</p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label>Introduction</Label>
        <Textarea rows={4} value={f.intro} onChange={(e) => setF((p) => ({ ...p, intro: e.target.value }))} maxLength={1500} placeholder="Who you are and why people should work with you" />
      </div>

      <div className="space-y-1.5">
        <Label>Keep unsuccessful candidates&apos; data for</Label>
        <select className={`${selectCls} max-w-xs`} value={f.retentionMonths} onChange={(e) => setF((p) => ({ ...p, retentionMonths: e.target.value }))}>
          {settings.retentionChoices.map((m) => <option key={m} value={m}>{m} months</option>)}
        </select>
        <p className="text-xs text-muted-foreground">Rejected and withdrawn candidates, with their CVs, are deleted automatically after this (Nigeria Data Protection Act 2023). People you hire are kept.</p>
      </div>

      <label className={`flex items-center gap-3 text-sm ${settings.aiAvailable ? "" : "opacity-60"}`}>
        <Switch checked={f.aiSummaries} disabled={!settings.aiAvailable} onCheckedChange={(v) => setF((p) => ({ ...p, aiSummaries: v }))} />
        <span><b>AI CV summaries</b><span className="block text-muted-foreground">{settings.aiAvailable ? "Reg AI summarises each CV and suggests how well it matches the job. You always decide. (Coming next.)" : "Needs the Reg AI app."}</span></span>
      </label>

      <Button onClick={save} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save</Button>
    </div>
  );
}
