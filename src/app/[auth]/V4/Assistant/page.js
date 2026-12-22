"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  Bot,
  History,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUser } from "@/components/UserProvider";
import api from "@/lib/api";
import { confirm, askFor } from "@/lib/feedback";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const SUGGESTION_GROUPS = [
  {
    label: "Financial statements",
    items: [
      "What was our profit last month?",
      "Compare our profit for the last three months",
      "What were our biggest expenses last month?",
      "Show me our balance sheet",
      "How much do we have in the bank right now?",
      "What is our gross margin this month so far?",
    ],
  },
  {
    label: "Payroll",
    payroll: true,
    items: [
      "How much was our total payroll last month?",
      "Compare our payroll cost for the last three months",
      "Has this month's payroll been paid yet?",
      "How much pension and PAYE did we deduct this year?",
      "Which department costs the most in salaries?",
      "Show all payroll runs this year with their status",
    ],
  },
  {
    label: "Day-to-day",
    items: [
      "Which customers owe us the most money right now?",
      "How much did we collect in payments this month, cash vs transfer?",
      "Show the 5 largest invoices this year",
      "What is low on stock in the head office warehouse?",
      "Top 5 products by revenue last month",
      "Who on the team can post payments?",
    ],
  },
  {
    label: "Check a change before you make it",
    items: [
      "Can I cancel the most recent invoice?",
      "Can I post a payment for my biggest debtor?",
      "Can this draft invoice be posted?",
    ],
  },
];

const TOOL_LABELS = {
  search_invoices: "Searched invoices",
  get_invoice: "Opened an invoice",
  summarize_invoices: "Totalled invoices",
  top_products: "Ranked products",
  search_customers: "Looked up customers",
  customer_statement: "Read a customer statement",
  search_payments: "Checked payments",
  stock_levels: "Checked stock",
  search_employees: "Looked up staff",
  get_income_statement: "Prepared the income statement",
  get_balance_sheet: "Prepared the balance sheet",
  payroll_summary: "Totalled payroll",
  propose_change: "Checked the requested change",
};

const WAITING_STEPS = ["Thinking…", "Looking through your records…", "Adding up the numbers…", "Almost there…"];

// ---------------------------------------------------------------------------
// Markdown styling (answers contain tables, lists and bold text)
// ---------------------------------------------------------------------------

const mdComponents = {
  p: ({ node, ...p }) => <p className="mb-2 last:mb-0" {...p} />,
  ul: ({ node, ...p }) => <ul className="mb-2 list-disc pl-5 last:mb-0" {...p} />,
  ol: ({ node, ...p }) => <ol className="mb-2 list-decimal pl-5 last:mb-0" {...p} />,
  li: ({ node, ...p }) => <li className="mb-0.5" {...p} />,
  h1: ({ node, ...p }) => <h3 className="mb-2 mt-1 font-semibold" {...p} />,
  h2: ({ node, ...p }) => <h3 className="mb-2 mt-1 font-semibold" {...p} />,
  h3: ({ node, ...p }) => <h3 className="mb-2 mt-1 font-semibold" {...p} />,
  h4: ({ node, ...p }) => <h4 className="mb-1 mt-1 font-medium" {...p} />,
  hr: () => <hr className="my-2 border-border" />,
  code: ({ node, ...p }) => <code className="rounded bg-muted px-1 py-0.5 text-[0.85em]" {...p} />,
  table: ({ node, ...p }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-xs" {...p} />
    </div>
  ),
  th: ({ node, ...p }) => <th className="border-b px-2 py-1 text-left font-semibold" {...p} />,
  td: ({ node, ...p }) => <td className="border-b px-2 py-1 align-top" {...p} />,
  // replies draw on stored records, which anyone can type into: never load an image (it could
  // carry data to another server) and only open http(s) links, in a new tab, showing where they go
  img: () => null,
  a: ({ node, href, children, ...p }) => {
    let u = null;
    try { u = new URL(String(href || ""), typeof window !== "undefined" ? window.location.origin : "https://badesolutions.com.ng"); } catch { u = null; }
    if (!u || !["http:", "https:"].includes(u.protocol)) return <span {...p}>{children}</span>;
    const external = typeof window === "undefined" || u.origin !== window.location.origin;
    return (
      <a {...p} href={u.toString()} target={external ? "_blank" : undefined} rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-2">
        {children}{external && <span className="ml-1 text-xs text-muted-foreground">({u.host})</span>}
      </a>
    );
  },
};

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function ToolTrail({ toolCalls }) {
  if (!toolCalls?.length) return null;
  return (
    <details className="mt-2 text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none">How I found this ({toolCalls.length})</summary>
      <ul className="mt-1 space-y-0.5 pl-4">
        {toolCalls.map((t, i) => (
          <li key={i} className={t.ok ? "" : "text-destructive"}>
            {TOOL_LABELS[t.name] || t.name}
            {!t.ok && " (failed)"}
          </li>
        ))}
      </ul>
    </details>
  );
}

function ActionCard({ action }) {
  const target = action.target || {};
  const subject = target.billReferenceNo
    ? `Invoice ${target.billReferenceNo}${target.customerName ? ` · ${target.customerName}` : ""}`
    : target.customer
      ? `${target.customer.name}${target.customer.code ? ` (${target.customer.code})` : ""}`
      : null;

  return (
    <div className="mt-2 rounded-lg border bg-muted/40 p-3 text-xs">
      <div className="flex items-center gap-2 font-medium">
        {action.allowed ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
        )}
        <span>{action.label}</span>
      </div>
      {subject && <p className="mt-1 text-muted-foreground">{subject}</p>}
      {action.reason && <p className="mt-1">{action.reason}</p>}
      {action.checks?.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {action.checks.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-muted-foreground">
        {action.allowed ? "Ready to do in the ERP: " : "Where this is done: "}
        <span className="font-medium text-foreground">{action.howTo}</span>
      </p>
      <p className="mt-1 text-muted-foreground">The assistant does not make changes; please confirm it there.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AssistantPage() {
  const { user } = useUser();
  const [messages, setMessages] = useState([]); // { role: "user"|"assistant", content, toolCalls?, proposedActions?, error? }
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [waitStep, setWaitStep] = useState(0);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const abortRef = useRef(null);
  // saved chats (backend lib/regAiChats.js): only this person's, in this business
  const [chatId, setChatId] = useState(null);
  const [chats, setChats] = useState(null);
  const [chatsNext, setChatsNext] = useState(null); // the next page of the list (scrolling down)
  const [loadingChat, setLoadingChat] = useState(false);
  const [showChats, setShowChats] = useState(false); // phones: the list opens over the chat
  // a chat's messages come a page at a time from the newest; older ones load on scrolling up
  const [olderFrom, setOlderFrom] = useState(0); // index of the oldest message shown
  const [loadingOlder, setLoadingOlder] = useState(false);
  const scrollRef = useRef(null);
  const keepScrollRef = useRef(null); // set while older messages are added on top
  const listSentinelRef = useRef(null);
  const loadingMoreChats = useRef(false);

  const loadChats = useCallback(async () => {
    const r = await api.get("/api/Invoice/agent/chats");
    setChats(r.ok ? r.data?.chats || [] : []);
    setChatsNext(r.ok ? r.data?.next || null : null);
  }, []);
  const loadMoreChats = useCallback(async () => {
    if (!chatsNext || loadingMoreChats.current) return;
    loadingMoreChats.current = true;
    const r = await api.get(`/api/Invoice/agent/chats?before=${encodeURIComponent(chatsNext)}`);
    loadingMoreChats.current = false;
    if (!r.ok) return;
    setChats((prev) => {
      const seen = new Set((prev || []).map((c) => c.id));
      return [...(prev || []), ...(r.data?.chats || []).filter((c) => !seen.has(c.id))];
    });
    setChatsNext(r.data?.next || null);
  }, [chatsNext]);
  // the list's next page when its end scrolls into view
  useEffect(() => {
    const el = listSentinelRef.current;
    if (!el || !chatsNext || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMoreChats(); }, { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, [chatsNext, loadMoreChats, chats, showChats]);

  const toMessage = (m) => ({ role: m.role, content: m.content, toolCalls: m.toolCalls || [], proposedActions: m.proposedActions || [] });
  // older messages when the conversation is scrolled to the top (the view stays where it was)
  const loadOlder = async () => {
    if (!chatId || olderFrom <= 0 || loadingOlder || busy) return;
    setLoadingOlder(true);
    const r = await api.get(`/api/Invoice/agent/chats/${chatId}?before=${olderFrom}`);
    setLoadingOlder(false);
    if (!r.ok) return;
    const el = scrollRef.current;
    keepScrollRef.current = el ? { height: el.scrollHeight, top: el.scrollTop } : null;
    setMessages((prev) => [...(r.data.messages || []).map(toMessage), ...prev]);
    setOlderFrom(r.data.start || 0);
  };
  const onMessagesScroll = (e) => {
    if (e.currentTarget.scrollTop < 60) loadOlder();
  };
  useEffect(() => {
    loadChats();
    // ?chat=<id>: open that chat (e.g. after a reload)
    const id = new URLSearchParams(window.location.search).get("chat");
    if (id) openChat(id); // eslint-disable-line no-use-before-define
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadChats]);

  const setChatInUrl = (id) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("chat", id);
    else url.searchParams.delete("chat");
    window.history.replaceState(null, "", url.toString());
  };

  async function openChat(id) {
    if (busy) return;
    abortRef.current?.abort();
    setLoadingChat(true);
    setError("");
    const r = await api.get(`/api/Invoice/agent/chats/${id}`);
    setLoadingChat(false);
    setShowChats(false);
    if (!r.ok) {
      setError(r.error || r.data?.error || "That chat couldn't be opened.");
      setChatInUrl(null);
      return;
    }
    setChatId(r.data.id);
    setOlderFrom(r.data.start || 0);
    setMessages((r.data.messages || []).map(toMessage));
    setChatInUrl(r.data.id);
  }

  const renameChat = async (c) => {
    const named = await askFor({ title: "Name this chat", fields: [{ name: "value", label: "Name", value: c.title, type: "text" }], confirmText: "Save" });
    const title = named ? named.value : null;
    if (!title || title.trim() === c.title) return;
    const r = await api.patch(`/api/Invoice/agent/chats/${c.id}`, { title: title.trim() });
    if (r.ok) loadChats();
  };
  const deleteChat = async (c) => {
    if (!(await confirm({ title: `Delete "${c.title}"?`, text: "This can't be undone.", confirmText: "Delete", danger: true }))) return;
    const r = await api.del(`/api/Invoice/agent/chats/${c.id}`);
    if (!r.ok) return setError(r.error || "That chat couldn't be deleted.");
    if (c.id === chatId) resetChat(); // eslint-disable-line no-use-before-define
    loadChats();
  };

  // Payroll totals are only available to admins, accountants and HR (enforced by the backend too)
  const canSeePayroll = Boolean(user?.user?.isAdmin || user?.user?.isAccountant || user?.user?.isHRM);
  const suggestionGroups = SUGGESTION_GROUPS.filter((g) => !g.payroll || canSeePayroll);

  useEffect(() => {
    // older messages were added on top: keep the view where it was instead of jumping down
    const keep = keepScrollRef.current;
    if (keep && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight - keep.height + keep.top;
      keepScrollRef.current = null;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, waitStep]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Rotate the waiting message while a request is in flight
  useEffect(() => {
    if (!busy) return undefined;
    setWaitStep(0);
    const id = setInterval(() => setWaitStep((s) => Math.min(s + 1, WAITING_STEPS.length - 1)), 4000);
    return () => clearInterval(id);
  }, [busy]);

  const send = async (question) => {
    const AGENT_URL = "/api/Invoice/agent";
    const REQUEST_TIMEOUT_MS = 90000; // financial statements can take up to ~40s; the backend may also queue for 15s
    const MAX_HISTORY = 10;

    const content = (question ?? input).trim();
    if (!content || busy) return;
    setError("");
    setInput("");

    // Backend history format: [{ role: "user" | "model", text }]; for a saved chat the backend
    // continues from what it saved and ignores this
    const history = messages
      .filter((m) => !m.error && m.content)
      .slice(-MAX_HISTORY)
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", text: m.content }));

    setMessages((prev) => [...prev, { role: "user", content }]);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const res = await api.post(
        AGENT_URL,
        { question: content, history, ...(chatId ? { chatId } : {}) },
        { signal: controller.signal },
      );

      const body = res.data || {};

      if (!res.ok) {
        let message = body.error || (res.status === 0 ? res.error : `Request failed (${res.status}).`);
        if (res.status === 401) message = body.error || "Your session has expired. Please sign in again.";
        if ((res.status === 429 || res.status === 503) && body.retryAfter) {
          message = `${body.error || "The assistant is busy."} Try again in ${body.retryAfter} seconds.`;
        }
        throw new Error(message);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: body.answer || "I could not produce an answer for that question.",
          toolCalls: body.toolCalls || [],
          proposedActions: body.proposedActions || [],
        },
      ]);
      // saved: keep going in the same chat, and show it in the list
      if (body.chatId) {
        if (body.chatId !== chatId) setChatInUrl(body.chatId);
        setChatId(body.chatId);
        loadChats();
      }
    } catch (err) {
      if (err.name === "AbortError" && !timedOut) return; // page closed
      const message = timedOut
        ? "That took too long. Please try again or ask a narrower question."
        : err.message || "Something went wrong.";
      setError(message);
      setMessages((prev) => [...prev, { role: "assistant", content: message, error: true }]);
    } finally {
      clearTimeout(timer);
      setBusy(false);
      abortRef.current = null;
    }
  };

  function resetChat() {
    abortRef.current?.abort();
    setMessages([]);
    setError("");
    setInput("");
    setChatId(null);
    setOlderFrom(0);
    setChatInUrl(null);
    setShowChats(false);
  }

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const chatList = (
    <div className="space-y-2">
      <Button type="button" variant="outline" size="sm" className="w-full justify-start gap-2" onClick={resetChat} disabled={busy}>
        <Plus className="h-4 w-4" /> New chat
      </Button>
      <p className="px-1 pt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Your chats</p>
      {!chats && <p className="px-1 text-xs text-muted-foreground">Loading…</p>}
      {chats && chats.length === 0 && <p className="px-1 text-xs text-muted-foreground">Your conversations are saved here. Only you can see them.</p>}
      <div className="max-h-[60dvh] space-y-0.5 overflow-y-auto">
        {(chats || []).map((c) => (
          <div key={c.id} className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm ${c.id === chatId ? "bg-muted font-medium" : "hover:bg-muted/60"}`}>
            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => openChat(c.id)} disabled={busy}>
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{c.title}</span>
            </button>
            <button type="button" className="rounded p-1 text-muted-foreground opacity-60 hover:text-foreground group-hover:opacity-100" onClick={() => renameChat(c)} aria-label={`Rename ${c.title}`}><Pencil className="h-3 w-3" /></button>
            <button type="button" className="rounded p-1 text-muted-foreground opacity-60 hover:text-destructive group-hover:opacity-100" onClick={() => deleteChat(c)} aria-label={`Delete ${c.title}`}><Trash2 className="h-3 w-3" /></button>
          </div>
        ))}
        {chatsNext && (
          <div ref={listSentinelRef} className="flex items-center justify-center py-2 text-xs text-muted-foreground">
            <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Loading more…
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex w-full gap-4">
      {/* saved chats: a column on wide screens */}
      <Card className="hidden w-64 shrink-0 self-start lg:block">
        <CardContent className="p-3">{chatList}</CardContent>
      </Card>
      {showChats && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setShowChats(false)}>
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-background p-3 shadow-xl" onClick={(e) => e.stopPropagation()}>{chatList}</div>
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Sparkles className="h-5 w-5 shrink-0" />
                Reg AI, your business assistant
              </CardTitle>
              <CardDescription className="mt-1 text-sm">
                Ask about {user?.business?.companyName || "your"} invoices, customer balances, payments, stock, staff,
                {canSeePayroll ? " payroll," : ""} profit and loss, and the balance sheet in plain language. Reg AI reads
                your records and can check a change for you, but never changes anything itself.
              </CardDescription>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowChats(true)} className="gap-1 lg:hidden">
                <History className="h-4 w-4" /> Chats
              </Button>
              {messages.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={resetChat} disabled={busy} className="gap-1">
                  <RotateCcw className="h-4 w-4" /> New chat
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div ref={scrollRef} onScroll={onMessagesScroll} className="max-h-[55dvh] min-h-[40dvh] space-y-4 overflow-y-auto rounded-lg border bg-muted/30 p-3 sm:p-4">
            {chatId && olderFrom > 0 && (
              <div className="flex justify-center">
                <Button type="button" variant="ghost" size="sm" onClick={loadOlder} disabled={loadingOlder} className="gap-1 text-xs text-muted-foreground">
                  {loadingOlder && <Loader2 className="h-3 w-3 animate-spin" />} {loadingOlder ? "Loading earlier messages…" : "Earlier messages"}
                </Button>
              </div>
            )}
            {loadingChat && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Opening the chat…</div>
            )}
            {messages.length === 0 && !loadingChat && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Try one of these, or type your own question:</p>
                {suggestionGroups.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{group.label}</p>
                    <div className="flex flex-wrap gap-2">
                      {group.items.map((s) => (
                        <Button
                          key={s}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-auto whitespace-normal text-left"
                          onClick={() => send(s)}
                        >
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
                {canSeePayroll && (
                  <p className="text-xs text-muted-foreground">
                    Payroll answers show totals only (whole payroll, per month, per department). Individual salaries are
                    never shown here.
                  </p>
                )}
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 sm:gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" && (
                  <div className="mt-1 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:flex">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[88%] break-words rounded-2xl px-3 py-2 text-sm leading-relaxed sm:max-w-[80%] ${
                    m.role === "user"
                      ? "whitespace-pre-wrap bg-primary text-primary-foreground"
                      : m.error
                        ? "border border-destructive/40 bg-destructive/5 text-destructive"
                        : "border bg-background"
                  }`}
                >
                  {m.role === "assistant" && !m.error ? (
                    <>
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                        {m.content}
                      </ReactMarkdown>
                      {m.proposedActions?.map((a, j) => (
                        <ActionCard key={j} action={a} />
                      ))}
                      <ToolTrail toolCalls={m.toolCalls} />
                    </>
                  ) : (
                    m.content
                  )}
                </div>
                {m.role === "user" && (
                  <div className="mt-1 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted sm:flex">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <div className="flex justify-start gap-2 sm:gap-3">
                <div className="mt-1 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:flex">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl border bg-background px-3 py-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {WAITING_STEPS[waitStep]}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="e.g. What was our profit last month?"
              rows={2}
              maxLength={2000}
              disabled={busy}
              className="min-h-[44px] flex-1 resize-none text-base sm:text-sm"
            />
            <Button type="submit" disabled={busy || !input.trim()} className="h-11 w-full gap-2 sm:w-auto">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </Button>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
