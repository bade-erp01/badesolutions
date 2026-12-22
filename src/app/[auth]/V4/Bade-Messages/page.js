"use client";

// BADE staff only (isDev): messages to the people who use BADE — new features or service notices,
// in the app (bell, optional pop-up) and/or by email (backend lib/announcements.js).
//   GET  /api/bade/messages/audience?search=&plan=          businesses with their user counts
//   GET  /api/bade/messages/audience/:businessId/users      one business's users, to pick
//   POST /api/bade/messages/preview | /test | (send)        GET /api/bade/messages(/:id)  POST /:id/stop

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Eye, Loader2, Megaphone, RefreshCw, Send, Square, TestTube2 } from "lucide-react";
import api from "@/lib/api";
import { confirm, notice } from "@/lib/feedback";
import { useUser } from "@/components/UserProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const idem = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
const when = (d) => (d ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

// ── who gets it ──
function Recipients({ chosen, setChosen }) {
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState("");
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState({});
  const [users, setUsers] = useState({});

  const load = useCallback(async () => {
    setRows(null);
    const q = new URLSearchParams({ ...(search ? { search } : {}), ...(plan ? { plan } : {}) });
    const r = await api.get(`/api/bade/messages/audience?${q}`);
    if (r.ok) setRows(r.data?.businesses || []);
    else { ErrorMessage(r.data?.error || r.error || "Could not load the businesses"); setRows([]); }
  }, [search, plan]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const toggleOpen = async (b) => {
    setOpen((o) => ({ ...o, [b.businessId]: !o[b.businessId] }));
    if (!users[b.businessId]) {
      const r = await api.get(`/api/bade/messages/audience/${b.businessId}/users`);
      setUsers((u) => ({ ...u, [b.businessId]: r.ok ? r.data?.users || [] : [] }));
      if (!r.ok) ErrorMessage(r.data?.error || "Could not load the users");
    }
  };
  const pick = (b, mode) => setChosen((c) => {
    const next = { ...c };
    if (!mode) delete next[b.businessId];
    else next[b.businessId] = { businessId: b.businessId, name: b.name, mode, userIds: mode === "some" ? (c[b.businessId]?.userIds || []) : undefined };
    return next;
  });
  const pickUser = (b, userId, on) => setChosen((c) => {
    const cur = c[b.businessId]?.mode === "some" ? c[b.businessId].userIds : [];
    const ids = on ? [...new Set([...cur, userId])] : cur.filter((x) => x !== userId);
    const next = { ...c };
    if (!ids.length) delete next[b.businessId];
    else next[b.businessId] = { businessId: b.businessId, name: b.name, mode: "some", userIds: ids };
    return next;
  });
  const all = (mode) => setChosen((c) => ({ ...c, ...Object.fromEntries((rows || []).filter((b) => mode !== "admins" || b.admins > 0).map((b) => [b.businessId, { businessId: b.businessId, name: b.name, mode }])) }));

  const count = Object.keys(chosen).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Who gets it</CardTitle>
        <CardDescription>Tick businesses (all their users or only administrators), or open one to pick users. Only active users are included; BADE staff accounts never are.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search businesses" className="max-w-xs" />
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className="rounded-md border bg-background px-2 text-sm">
            <option value="">All plans</option>
            <option value="Basic">Basic</option>
            <option value="Standard">Standard</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => all("all")} disabled={!rows?.length}>Tick all shown</Button>
          <Button size="sm" variant="outline" onClick={() => all("admins")} disabled={!rows?.length}>Admins of all shown</Button>
          <Button size="sm" variant="ghost" onClick={() => setChosen({})} disabled={!count}>Clear ({count})</Button>
        </div>
        <div className="max-h-[420px] divide-y overflow-y-auto rounded-md border">
          {!rows && <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
          {rows && rows.length === 0 && <p className="p-3 text-sm text-muted-foreground">No businesses found.</p>}
          {(rows || []).map((b) => {
            const c = chosen[b.businessId];
            return (
              <div key={b.businessId} className="p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => toggleOpen(b)} className="text-muted-foreground" aria-label="Show users">
                    {open[b.businessId] ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                    <input type="checkbox" checked={Boolean(c)} onChange={(e) => pick(b, e.target.checked ? "all" : null)} />
                    <span className="truncate font-medium">{b.name}</span>
                    <span className="text-xs text-muted-foreground">{b.plan} · {b.users} user(s), {b.admins} admin(s)</span>
                  </label>
                  {c && (
                    <select value={c.mode} onChange={(e) => pick(b, e.target.value)} className="rounded-md border bg-background px-2 py-1 text-xs">
                      <option value="all">All users</option>
                      <option value="admins">Admins only</option>
                      <option value="some">Chosen users</option>
                    </select>
                  )}
                </div>
                {open[b.businessId] && (
                  <div className="ml-8 mt-2 space-y-1">
                    {!users[b.businessId] && <p className="text-xs text-muted-foreground">Loading…</p>}
                    {(users[b.businessId] || []).map((u) => {
                      const on = c?.mode === "all" || (c?.mode === "admins" && u.isAdmin) || (c?.mode === "some" && c.userIds.includes(u.id));
                      return (
                        <label key={u.id} className="flex items-center gap-2 text-xs">
                          <input type="checkbox" checked={Boolean(on)} onChange={(e) => pickUser(b, u.id, e.target.checked)} disabled={c && c.mode !== "some"} />
                          <span>{u.name}</span>
                          <span className="text-muted-foreground">{u.email || "no email"}{u.isAdmin ? " · admin" : ""}</span>
                        </label>
                      );
                    })}
                    {c && c.mode !== "some" && <p className="text-xs text-muted-foreground">Switch to &quot;Chosen users&quot; to pick people one by one.</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── sent messages ──
function History({ refreshKey }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    const r = await api.get("/api/bade/messages");
    if (r.ok) setRows(r.data?.messages || []);
    else { ErrorMessage(r.data?.error || "Could not load the messages"); setRows([]); }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);
  const sending = (rows || []).some((m) => m.status === "sending");
  useEffect(() => {
    if (!sending) return undefined;
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [sending, load]);
  const stop = async (m) => {
    if (!(await confirm({ title: `Stop sending "${m.title}"?`, text: "Those already reached keep it; nobody else gets it.", confirmText: "Stop sending", cancelText: "Keep sending", danger: true }))) return;
    const r = await api.post(`/api/bade/messages/${m.id}/stop`, {});
    if (!r.ok) return ErrorMessage(r.data?.error || "Could not stop it");
    SuccessToast("Stopped");
    load();
  };
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">Sent messages</CardTitle>
          <CardDescription>Progress updates every few seconds while a message is going out.</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
      </CardHeader>
      <CardContent className="divide-y">
        {!rows && <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {rows && rows.length === 0 && <p className="py-3 text-sm text-muted-foreground">Nothing sent yet.</p>}
        {(rows || []).map((m) => (
          <div key={m.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{m.title} <Badge variant="secondary" className="ml-1">{m.kind === "service" ? "Service notice" : "Feature news"}</Badge></p>
              <p className="text-xs text-muted-foreground">
                {when(m.createdAt)} by {m.createdBy?.name || "staff"} · {m.audience?.users} user(s) in {m.audience?.businesses} business(es)
              </p>
              <p className="text-xs">
                {m.inApp && <>In app: {m.inApp.sent}/{m.inApp.total} </>}
                {m.email && <>· Email: {m.email.sent}/{m.email.total} sent{m.email.failed ? `, ${m.email.failed} failed` : ""}{m.email.optedOut ? `, ${m.email.optedOut} turned news off` : ""}</>}
              </p>
              {m.email?.failures?.length > 0 && <p className="text-xs text-destructive">Last failures: {m.email.failures.slice(-3).map((f) => `${f.to} (${f.error})`).join("; ")}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={m.status === "sent" ? "default" : m.status === "stopped" ? "destructive" : "secondary"} className="capitalize">{m.status}</Badge>
              {m.status === "sending" && <Button size="sm" variant="outline" onClick={() => stop(m)}><Square className="mr-1 h-3.5 w-3.5" />Stop</Button>}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function BadeMessagesPage() {
  const { user: session } = useUser() || {};
  const [form, setForm] = useState({ title: "", body: "", url: "", kind: "feature", inApp: true, email: true, popup: false });
  const [chosen, setChosen] = useState({});
  const [busy, setBusy] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));

  const payload = useMemo(() => ({
    title: form.title,
    body: form.body,
    url: form.url.trim() || undefined,
    kind: form.kind,
    channels: { inApp: form.inApp, email: form.email },
    popup: form.inApp && form.popup,
    audience: Object.values(chosen).map(({ businessId, mode, userIds }) => ({ businessId, mode, ...(mode === "some" ? { userIds } : {}) })),
  }), [form, chosen]);

  if (session?.user?.isDev !== true) return <p className="p-6 text-sm text-muted-foreground">This page is for BADE staff.</p>;

  const preview = async () => {
    setBusy("preview");
    const r = await api.post("/api/bade/messages/preview", payload);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || "Could not count the recipients");
    return r.data;
  };
  const showPreview = async () => {
    const p = await preview();
    if (p) notice({ icon: "info", title: "Who it would reach", content: summary(p), closeText: "OK" });
  };
  const test = async () => {
    setBusy("test");
    const r = await api.post("/api/bade/messages/test", payload);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || "The test wasn't sent");
    SuccessToast(`Test sent to you${r.data?.email ? ` (${r.data.email})` : ""}`);
  };
  const send = async () => {
    const p = await preview();
    if (!p) return;
    const ok = await confirm({
      icon: "warning",
      title: "Send this message?",
      content: (
        <>
          <p className="text-sm"><b>{form.title}</b></p>
          {summary(p)}
          <p className="mt-2 text-xs">It can be stopped while it is going out, but not taken back.</p>
        </>
      ),
      confirmText: "Send it",
    });
    if (!ok) return;
    setBusy("send");
    const r = await api.post("/api/bade/messages", payload, { headers: { "Idempotency-Key": idem() } });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.data?.error || "The message wasn't sent");
    SuccessToast("Sending… progress is below");
    setForm((f) => ({ ...f, title: "", body: "", url: "" }));
    setChosen({});
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><Megaphone className="h-6 w-6" /> Messages to users</h1>
        <p className="text-sm text-muted-foreground">Tell BADE users about new features, or send a service notice, in the app and by email.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">The message</CardTitle>
          <CardDescription>Feature news emails carry an unsubscribe link and skip people who turned product news off. Service notices (maintenance, changes that affect accounts) always go.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="kind" checked={form.kind === "feature"} onChange={() => set("kind")("feature")} /> Feature news</label>
            <label className="flex items-center gap-2"><input type="radio" name="kind" checked={form.kind === "service"} onChange={() => set("kind")("service")} /> Service notice</label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t">Title</Label>
            <Input id="t" value={form.title} onChange={set("title")} maxLength={150} placeholder="e.g. Collect invoice payments with Paystack" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b">Message</Label>
            <Textarea id="b" value={form.body} onChange={set("body")} rows={6} maxLength={5000} placeholder="What's new and how to use it. A blank line starts a new paragraph." />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u">Link (optional)</Label>
            <Input id="u" value={form.url} onChange={set("url")} placeholder="/auth/V4/Settings?tab=payments" />
            <p className="text-xs text-muted-foreground">A page of the app. The bell opens it, and the email gets an &quot;Open in BADE&quot; button.</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.inApp} onChange={set("inApp")} /> In the app (bell)</label>
            {form.inApp && <label className="flex items-center gap-2"><input type="checkbox" checked={form.popup} onChange={set("popup")} /> Also pop up on screen</label>}
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.email} onChange={set("email")} /> Email</label>
          </div>
        </CardContent>
      </Card>
      <Recipients chosen={chosen} setChosen={setChosen} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={showPreview} disabled={Boolean(busy)}>{busy === "preview" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Eye className="mr-1 h-4 w-4" />}Count recipients</Button>
        <Button variant="outline" onClick={test} disabled={Boolean(busy)}>{busy === "test" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <TestTube2 className="mr-1 h-4 w-4" />}Send a test to me</Button>
        <Button onClick={send} disabled={Boolean(busy) || !Object.keys(chosen).length}>{busy === "send" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}Send</Button>
      </div>
      <History refreshKey={refreshKey} />
    </div>
  );
}

function summary(p) {
  return (
    <ul className="ml-[18px] mt-2 list-disc text-left text-sm">
      <li>{p.users} user(s) in {p.businesses} business(es)</li>
      {p.inApp ? <li>{p.inApp} in-app notification(s)</li> : null}
      {p.emails || p.optedOut || p.noEmail ? (
        <li>
          {p.emails} email(s)
          {p.optedOut ? `; ${p.optedOut} turned product news off` : ""}
          {p.noEmail ? `; ${p.noEmail} user(s) have no email` : ""}
        </li>
      ) : null}
    </ul>
  );
}
