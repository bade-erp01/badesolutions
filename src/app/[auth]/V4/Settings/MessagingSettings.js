"use client";

// Settings → Notifications → SMS & WhatsApp. Two ways to send (backend lib/messaging):
//   - BADE's account (the default): messages go out on BADE's sender ID with the business name
//     first, paid from prepaid message credit bought here (₦2k–₦25k bundles, via Paystack);
//   - the business's OWN Termii account (https://termii.com), paid to Termii directly.
// Used for delivery codes (email when it can't send), subscription and contract reminders.
//   GET    /api/messaging/settings   { connected, senderId, channel, whatsapp, baseUrl, keyHint, balance, currency, problem,
//                                      bade: { available, whatsapp, senderId, balance, prices, bundles, thisMonth } }
//   POST   /api/v1/billing/messaging-credit { amount }   → { url } (Paystack; back to ?tab=notifications&credit=1&payment=…)
//   PUT    /api/messaging/settings   { apiKey, senderId, channel, whatsapp, baseUrl }   checked with Termii, then saved
//   DELETE /api/messaging/settings   disconnect
//   POST   /api/messaging/test       { to, channel: "sms" | "whatsapp" }
//   GET    /api/messaging/history    ?limit=  recent messages and what happened to them (lib/messaging/log.js;
//                                    Termii delivery reports update BADE's-account messages and refund undelivered ones)

import { useEffect, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import api from "@/lib/api";
import { confirm } from "@/lib/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const DEFAULT_BASE_URL = "https://v3.api.termii.com";
const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const naira = (n, c = "NGN") => (Number.isFinite(Number(n)) ? `${c === "NGN" ? "₦" : `${c} `}${Number(n).toLocaleString("en-NG", { maximumFractionDigits: 2 })}` : "");

const STEPS = [
  "Create an account at termii.com (or sign in) and fund it. Termii bills you directly for every SMS or WhatsApp message; BADE doesn't charge for messages.",
  "In the Termii dashboard, open Sender ID and request one (3 to 11 letters, e.g. your business name). Termii approves it, usually within a day or two.",
  "Copy your API key and the base URL from the Termii dashboard (API settings), and paste them below.",
  "Optional: to send WhatsApp messages, set up a WhatsApp number on Termii first, then switch WhatsApp on here.",
];

export default function MessagingSettings({ isAdmin }) {
  const [state, setState] = useState(null);
  const [problem, setProblem] = useState("");
  const [form, setForm] = useState({ apiKey: "", senderId: "", channel: "generic", whatsapp: false, baseUrl: DEFAULT_BASE_URL });
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState("");
  const [testTo, setTestTo] = useState("");

  const apply = (d) => {
    setState(d);
    setForm({ apiKey: "", senderId: d.senderId || "", channel: d.channel || "generic", whatsapp: d.whatsapp === true, baseUrl: d.baseUrl || DEFAULT_BASE_URL });
    // with BADE's account available, the own-Termii form opens only when asked for
    setEditing(!d.connected && !d.bade?.available);
  };

  const load = async () => {
    const r = await api.get("/api/messaging/settings");
    if (!r.ok) return setProblem(r.error || "Could not load the SMS settings");
    apply(r.data);
  };
  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);
  // back from Paystack: the app-wide PaymentReturnNotice shows the result; the balance loads above

  const buy = async (amount) => {
    setBusy(`buy-${amount}`);
    const r = await api.post("/api/v1/billing/messaging-credit", { amount });
    setBusy("");
    if (!r.ok || !r.data?.url) return ErrorMessage(r.error || r.data?.error || "Couldn't start the payment");
    window.location.assign(r.data.url);
  };

  if (!isAdmin) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setBusy("save");
    const r = await api.put("/api/messaging/settings", { ...form, apiKey: form.apiKey.trim() });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Not connected");
    SuccessToast(r.data?.message || "Termii connected");
    apply(r.data);
  };

  const disconnect = async () => {
    if (!(await confirm(state?.bade?.available
      ? { title: "Disconnect your Termii account?", text: "Messages will then go out on BADE's account, paid from your message credit.", confirmText: "Disconnect", danger: true }
      : { title: "Disconnect Termii?", text: "Delivery codes will go by email, and SMS/WhatsApp reminders will stop.", confirmText: "Disconnect", danger: true }))) return;
    setBusy("remove");
    const r = await api.del("/api/messaging/settings");
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Not disconnected");
    SuccessToast(r.data?.message || "Termii disconnected");
    apply(r.data);
  };

  const test = async (channel) => {
    if (!testTo.trim()) return ErrorMessage("Enter a phone number for the test");
    setBusy(`test-${channel}`);
    const r = await api.post("/api/messaging/test", { to: testTo.trim(), channel });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || "Test not sent");
    SuccessToast(r.data?.message || "Test sent");
  };

  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-col space-y-1.5 p-4 sm:p-6">
        <h3 className="flex flex-wrap items-center gap-2 font-semibold leading-none tracking-tight">
          <MessageSquare className="h-5 w-5" /> SMS &amp; WhatsApp
          {state?.connected ? <Badge variant="secondary">Your own Termii account</Badge> : state?.bade?.available ? <Badge variant="secondary">BADE&apos;s account</Badge> : state ? <Badge variant="outline">Not connected</Badge> : null}
        </h3>
        <p className="text-sm text-muted-foreground">
          Delivery codes and subscription/contract reminders by SMS (and WhatsApp).
          {state?.bade?.available
            ? " They go out on BADE's account, paid from your message credit, unless you connect your own Termii account."
            : " Connect your own Termii account; you pay Termii directly for each message. Without it, delivery codes go to the customer by email."}
        </p>
      </div>

      <div className="min-w-0 space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
        {!state && !problem && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        )}
        {problem && !state && <p className="text-sm text-red-600">{problem}</p>}

        {/* BADE's account: prepaid message credit */}
        {state && !state.connected && state.bade?.available && !editing && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
              <div className="rounded-lg border p-4">
                <p className="text-xs text-muted-foreground">Message credit</p>
                <p className={`text-2xl font-bold ${state.bade.balance < 500 ? "text-amber-600" : ""}`}>{naira(state.bade.balance)}</p>
              </div>
              <div className="rounded-lg border p-4 text-sm">
                <p className="text-xs text-muted-foreground">Prices</p>
                <p>SMS {naira(state.bade.prices.smsPage)} per page (160 characters)</p>
                <p>WhatsApp {naira(state.bade.prices.whatsapp)} per message{state.bade.whatsapp ? "" : " (coming soon)"}</p>
              </div>
              <div className="rounded-lg border p-4 text-sm">
                <p className="text-xs text-muted-foreground">This month</p>
                <p>{state.bade.thisMonth.sms || 0} SMS{state.bade.thisMonth.whatsapp ? `, ${state.bade.thisMonth.whatsapp} WhatsApp` : ""}</p>
                <p>{naira(state.bade.thisMonth.spent || 0)} spent</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Sent from BADE&apos;s sender ID &quot;{state.bade.senderId}&quot; with your business name at the start of each message. A message is only sent when there is enough credit; if it fails to send, its cost goes back to your credit.
            </p>
            <div className="space-y-2">
              <p className="text-sm font-medium">Buy credit</p>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {(state.bade.bundles || []).map((b) => (
                  <Button key={b} type="button" variant="outline" disabled={!!busy} onClick={() => buy(b)}>
                    {busy === `buy-${b}` && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{naira(b)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:flex-wrap sm:items-end sm:p-4 [&>button]:w-full sm:[&>button]:w-auto">
              <div className="min-w-0 space-y-1 sm:min-w-[12rem] sm:flex-1">
                <Label htmlFor="badeTestTo">Send a test to</Label>
                <Input id="badeTestTo" inputMode="tel" placeholder="0803 000 0000" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              </div>
              <Button type="button" variant="outline" disabled={!!busy || !(state.bade.balance > 0)} onClick={() => test("sms")}>
                {busy === "test-sms" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test SMS ({naira(state.bade.prices.smsPage)})
              </Button>
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="ghost" className="h-auto min-h-9 max-w-full whitespace-normal text-center" onClick={() => setEditing(true)}>Use my own Termii account instead</Button>
            </div>
          </div>
        )}

        {state?.connected && !editing && (
          <div className="space-y-4">
            <dl className="grid gap-3 text-sm sm:grid-cols-2 [&>*]:min-w-0 [&_dd]:break-words">
              <div><dt className="text-muted-foreground">Sender ID</dt><dd className="font-medium">{state.senderId}</dd></div>
              <div><dt className="text-muted-foreground">API key</dt><dd className="font-medium">{state.keyHint || "saved"}</dd></div>
              <div><dt className="text-muted-foreground">SMS route</dt><dd className="font-medium">{state.channel === "dnd" ? "DND (transactional, reaches numbers on DND)" : "Generic"}</dd></div>
              <div><dt className="text-muted-foreground">WhatsApp</dt><dd className="font-medium">{state.whatsapp ? "On" : "Off"}</dd></div>
              <div><dt className="text-muted-foreground">Termii balance</dt><dd className="font-medium">{state.balance != null ? naira(state.balance, state.currency) : "—"}</dd></div>
            </dl>
            {state.problem && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-400">{state.problem}</p>}

            <div className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:flex-wrap sm:items-end sm:p-4 [&>button]:w-full sm:[&>button]:w-auto">
              <div className="min-w-0 space-y-1 sm:min-w-[12rem] sm:flex-1">
                <Label htmlFor="termiiTestTo">Send a test to</Label>
                <Input id="termiiTestTo" inputMode="tel" placeholder="0803 000 0000" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              </div>
              <Button type="button" variant="outline" disabled={!!busy} onClick={() => test("sms")}>
                {busy === "test-sms" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test SMS
              </Button>
              {state.whatsapp && (
                <Button type="button" variant="outline" disabled={!!busy} onClick={() => test("whatsapp")}>
                  {busy === "test-whatsapp" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test WhatsApp
                </Button>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end [&>button]:w-full sm:[&>button]:w-auto">
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={!!busy} onClick={disconnect}>
                {busy === "remove" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Disconnect
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(true)}>Change settings</Button>
            </div>
          </div>
        )}

        {state && editing && (
          <form onSubmit={save} className="space-y-4">
            {!state.connected && (
              <ol className="list-decimal space-y-1 break-words rounded-lg bg-muted/50 p-3 pl-7 text-sm text-muted-foreground sm:p-4 sm:pl-8">
                {STEPS.map((s) => <li key={s}>{s}</li>)}
              </ol>
            )}
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="termiiKey">Termii API key</Label>
                <Input
                  id="termiiKey"
                  type="password"
                  autoComplete="off"
                  value={form.apiKey}
                  onChange={(e) => set("apiKey", e.target.value)}
                  placeholder={state.connected ? `Saved (${state.keyHint || "…"}). Leave empty to keep it.` : "Paste your API key"}
                />
                <p className="text-xs text-muted-foreground">Stored encrypted and never shown again.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="termiiSender">Sender ID</Label>
                <Input id="termiiSender" maxLength={11} value={form.senderId} onChange={(e) => set("senderId", e.target.value)} placeholder="e.g. SunriseLtd" />
                <p className="text-xs text-muted-foreground">Approved on your Termii account; 3 to 11 letters or digits.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="termiiChannel">SMS route</Label>
                <select id="termiiChannel" className={selectCls} value={form.channel} onChange={(e) => set("channel", e.target.value)}>
                  <option value="generic">Generic</option>
                  <option value="dnd">DND (transactional)</option>
                </select>
                <p className="text-xs text-muted-foreground">DND reaches numbers on Do-Not-Disturb; Termii must enable it for your sender ID.</p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="termiiBase">Base URL</Label>
                <Input id="termiiBase" value={form.baseUrl} onChange={(e) => set("baseUrl", e.target.value)} placeholder={DEFAULT_BASE_URL} />
                <p className="text-xs text-muted-foreground">Shown on your Termii dashboard; must be an https://….termii.com address.</p>
              </div>
            </div>
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:gap-4 sm:p-4">
              <span className="min-w-0">
                <span className="block text-sm font-medium">WhatsApp through Termii</span>
                <span className="block text-xs text-muted-foreground">Only if you have set up a WhatsApp number on your Termii account.</span>
              </span>
              <Switch checked={form.whatsapp} onCheckedChange={(c) => set("whatsapp", c)} aria-label="WhatsApp through Termii" />
            </label>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end [&>button]:w-full sm:[&>button]:w-auto">
              {(state.connected || state.bade?.available) && <Button type="button" variant="ghost" onClick={() => apply(state)}>Cancel</Button>}
              <Button type="submit" disabled={busy === "save"}>
                {busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{state.connected ? "Save" : "Connect Termii"}
              </Button>
            </div>
          </form>
        )}

        {state && !editing && (state.connected || state.bade?.available) && <MessageHistory />}
      </div>
    </div>
  );
}

const STATUS = {
  sent: ["Sent", "secondary"],
  delivered: ["Delivered", "default"],
  rejected: ["Rejected", "destructive"],
  dnd: ["Blocked (DND)", "destructive"],
  failed: ["Failed", "destructive"],
  expired: ["Expired", "destructive"],
  not_sent: ["Not sent", "destructive"],
};
const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/* ---------- the last messages sent and what happened to each ---------- */
function MessageHistory() {
  const [rows, setRows] = useState(null);
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const r = await api.get("/api/messaging/history?limit=20");
    setLoading(false);
    if (!r.ok) return setProblem(r.error || "Could not load the recent messages");
    setProblem("");
    setRows(r.data?.data || []);
  };
  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-2 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Recent messages</p>
        <Button type="button" size="sm" variant="ghost" disabled={loading} onClick={load}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Refresh
        </Button>
      </div>
      {problem && <p className="text-sm text-red-600">{problem}</p>}
      {rows && rows.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">To</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((m) => {
                const [label, variant] = STATUS[m.status] || [m.status, "outline"];
                return (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{when(m.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {m.to}
                      {m.kind === "whatsapp" && <span className="ml-1 text-xs text-muted-foreground">WhatsApp</span>}
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={variant}>{label}</Badge>
                      {m.error && <span className="ml-2 text-xs text-muted-foreground">{m.error}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {m.via === "bade" ? (m.refunded ? <span className="text-muted-foreground line-through">{naira(m.cost)}</span> : naira(m.cost)) : "—"}
                      {m.refunded && <span className="ml-1 text-xs text-green-700">refunded</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Messages on BADE&apos;s account update when the network reports back; if one isn&apos;t delivered, its cost goes back to your credit.
        Messages on your own Termii account show as Sent: check delivery in your Termii dashboard. Kept for 90 days.
      </p>
    </div>
  );
}
