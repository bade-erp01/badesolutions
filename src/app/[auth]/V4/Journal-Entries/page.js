"use client";

// Journal entries (backend controllers/journalEntries.js): an administrator, the CFO or an accountant
// prepares an adjusting entry; it is posted to the books only when the CFO approves it (an
// administrator where the business has no CFO). Also lists the accounting entries that couldn't be
// posted, to post now or dismiss (administrator or CFO).
//   GET/POST /api/accounting/journal-entries, POST …/:id/approve|reject|reverse
//   GET /api/accounting/journal-entries/accounts
//   GET /api/accounting/failed-journals, POST …/:id/post|dismiss

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Loader2, Plus, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { confirm, askFor, toastSuccess, toastError } from "@/lib/feedback";
import { useUser } from "@/components/UserProvider";

const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" }) : "");
const today = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10); // Lagos date
const STATUS = {
  pending: ["Waiting for approval", "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"],
  posting: ["Posting…", "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"],
  posted: ["Posted", "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"],
  rejected: ["Rejected", "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"],
  reversing: ["Reversing…", "bg-muted text-muted-foreground"],
  reversed: ["Reversed", "bg-muted text-muted-foreground"],
};
const blankLine = () => ({ key: Math.random().toString(36).slice(2), account: "", debit: "", credit: "", memo: "" });

export default function JournalEntriesPage() {
  // the session holds the person under .user (and the business under .business)
  const { user: session } = useUser() || {};
  const user = session?.user || session;
  const [tab, setTab] = useState("entries");
  const [entries, setEntries] = useState(null);
  const [failed, setFailed] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(""); // id of the row being acted on, or "new"
  const [form, setForm] = useState(null); // { date, description, lines } while writing a new entry

  const canPrepare = Boolean(user?.isAdmin || user?.isCFO || user?.isAccountant);
  const mayApprove = Boolean(user?.isAdmin || user?.isCFO); // the server decides (the CFO; an admin where there is none)

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      api.get("/api/accounting/journal-entries"),
      api.get("/api/accounting/failed-journals"),
      api.get("/api/accounting/journal-entries/accounts"),
    ]);
    if (!a.ok) {
      setError(a.data?.error || a.error || "Couldn't load the journal entries");
      return;
    }
    setError("");
    setEntries(a.data?.data || []);
    setFailed(b.ok ? b.data?.data || [] : []);
    setAccounts(c.ok ? c.data?.data || [] : []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const lines = form?.lines || [];
    const debit = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const credit = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    return { debit, credit, balanced: debit > 0 && Math.round(debit * 100) === Math.round(credit * 100) };
  }, [form]);

  const setLine = (key, patch) => setForm((f) => ({ ...f, lines: f.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) }));

  const save = async () => {
    const lines = form.lines
      .filter((l) => l.account && (Number(l.debit) > 0 || Number(l.credit) > 0))
      .map((l) => ({ account: l.account, type: Number(l.debit) > 0 ? "debit" : "credit", amount: Number(l.debit) > 0 ? Number(l.debit) : Number(l.credit), memo: l.memo }));
    setBusy("new");
    const r = await api.post("/api/accounting/journal-entries", { date: form.date, description: form.description, lines });
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || r.error || "Couldn't save the journal entry");
    toastSuccess(r.data?.message || "Saved");
    setForm(null);
    load();
  };

  const act = async (id, path, body, okText) => {
    setBusy(id);
    const r = await api.post(path, body || {});
    setBusy("");
    if (!r.ok) return toastError(r.data?.error || r.error || "That didn't work");
    toastSuccess(r.data?.message || okText);
    load();
  };

  const approve = async (e) => {
    const ok = await confirm({
      title: `Approve ${e.number}?`,
      text: `${naira(e.total)} will be posted to the books, dated ${day(e.date)}. To undo it afterwards, reverse it.`,
      icon: "question",
      confirmText: "Approve and post",
    });
    if (ok) act(e.id, `/api/accounting/journal-entries/${encodeURIComponent(e.id)}/approve`, {}, "Posted");
  };
  const withReason = async (title, label, confirmText) => {
    const a = await askFor({
      title,
      fields: [{ name: "reason", type: "text", label, placeholder: "Reason" }],
      validate: (v) => (String(v.reason || "").trim().length >= 5 ? undefined : "Give a reason (at least 5 characters)."),
      confirmText,
    });
    return a ? String(a.reason).trim() : null;
  };
  const reject = async (e) => {
    const reason = await withReason(`Reject ${e.number}?`, "Why is this entry rejected?", "Reject");
    if (reason) act(e.id, `/api/accounting/journal-entries/${encodeURIComponent(e.id)}/reject`, { reason }, "Rejected");
  };
  const reverse = async (e) => {
    const reason = await withReason(`Reverse ${e.number}?`, "The opposite entry is posted, dated today. Why is it being reversed?", "Reverse");
    if (reason) act(e.id, `/api/accounting/journal-entries/${encodeURIComponent(e.id)}/reverse`, { reason }, "Reversed");
  };
  const postFailed = async (f) => {
    const ok = await confirm({ title: "Post this entry now?", text: f.description, icon: "question", confirmText: "Post now" });
    if (ok) act(f.id, `/api/accounting/failed-journals/${encodeURIComponent(f.id)}/post`, {}, "Posted");
  };
  const dismissFailed = async (f) => {
    const reason = await withReason("Dismiss this entry?", "It will not be posted. Why doesn't it need posting?", "Dismiss");
    if (reason) act(f.id, `/api/accounting/failed-journals/${encodeURIComponent(f.id)}/dismiss`, { reason }, "Dismissed");
  };

  const accountName = (id) => {
    const a = accounts.find((x) => x.id === String(id));
    return a ? `${a.code ? `${a.code} · ` : ""}${a.name}` : "Account";
  };

  if (error) return <p className="p-6 text-sm text-destructive">{error}</p>;
  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold"><BookOpenCheck className="h-5 w-5" /> Journal entries</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">Adjusting entries for the books. An entry is prepared here and posted only when the CFO approves it. Bank, customer and equity balances are changed on their own screens, so those accounts can&apos;t be used here.</p>
        </div>
        {canPrepare && !form && (
          <button type="button" onClick={() => setForm({ date: today(), description: "", lines: [blankLine(), blankLine()] })} className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90">
            <Plus className="h-4 w-4" /> New journal entry
          </button>
        )}
      </div>

      {form && (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <label className="text-sm">
              <span className="mb-1 block text-muted-foreground">Date</span>
              <input type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-md border border-border bg-background px-3 py-2 text-base sm:text-sm" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-muted-foreground">What is this entry for?</span>
              <input type="text" maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="For example: accrued rent for December" className="w-full rounded-md border border-border bg-background px-3 py-2 text-base sm:text-sm" />
            </label>
          </div>
          <div className="space-y-2">
            {form.lines.map((l, i) => (
              <div key={l.key} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[1fr_130px_130px_1fr_36px] sm:border-0 sm:p-0">
                <select value={l.account} onChange={(e) => setLine(l.key, { account: e.target.value })} aria-label={`Line ${i + 1} account`} className="w-full rounded-md border border-border bg-background px-2 py-2 text-base sm:text-sm">
                  <option value="">Choose an account…</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id} disabled={!a.usable} title={a.why || ""}>
                      {a.code ? `${a.code} · ` : ""}{a.name} ({a.type}){a.usable ? "" : " — not here"}
                    </option>
                  ))}
                </select>
                <input type="number" min={0} step="0.01" inputMode="decimal" value={l.debit} onChange={(e) => setLine(l.key, { debit: e.target.value, credit: e.target.value ? "" : l.credit })} placeholder="Debit" aria-label={`Line ${i + 1} debit`} className="w-full rounded-md border border-border bg-background px-2 py-2 text-right text-base sm:text-sm" />
                <input type="number" min={0} step="0.01" inputMode="decimal" value={l.credit} onChange={(e) => setLine(l.key, { credit: e.target.value, debit: e.target.value ? "" : l.debit })} placeholder="Credit" aria-label={`Line ${i + 1} credit`} className="w-full rounded-md border border-border bg-background px-2 py-2 text-right text-base sm:text-sm" />
                <input type="text" maxLength={200} value={l.memo} onChange={(e) => setLine(l.key, { memo: e.target.value })} placeholder="Note (optional)" aria-label={`Line ${i + 1} note`} className="w-full rounded-md border border-border bg-background px-2 py-2 text-base sm:text-sm" />
                <button type="button" onClick={() => setForm((f) => ({ ...f, lines: f.lines.filter((x) => x.key !== l.key) }))} disabled={form.lines.length <= 2} aria-label={`Remove line ${i + 1}`} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-red-500 hover:bg-red-50 disabled:opacity-30 dark:hover:bg-red-900/20">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, blankLine()] }))} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              <Plus className="h-4 w-4" /> Add a line
            </button>
            <p className={`text-sm ${totals.balanced ? "text-emerald-600" : "text-amber-600"}`}>
              Debits {naira(totals.debit)} · Credits {naira(totals.credit)} {totals.balanced ? "· balanced" : "· must be equal"}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted">Cancel</button>
            <button type="button" onClick={save} disabled={busy === "new" || !totals.balanced || form.description.trim().length < 5} className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {busy === "new" && <Loader2 className="h-4 w-4 animate-spin" />} Save for approval
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-2 border-b border-border text-sm">
        {[["entries", `Journal entries${entries ? ` (${entries.length})` : ""}`], ["failed", `Couldn't be posted${failed ? ` (${failed.length})` : ""}`]].map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 font-medium ${tab === k ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "entries" && (entries === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No journal entries yet.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((e) => {
            const [label, tone] = STATUS[e.status] || [e.status, "bg-muted text-muted-foreground"];
            return (
              <li key={e.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{e.number} · {e.description}</p>
                    <p className="text-xs text-muted-foreground">Dated {day(e.date)} · prepared by {e.preparedBy?.name} on {day(e.preparedAt)}{e.approvedBy ? ` · approved by ${e.approvedBy.name}` : ""}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{label}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr><th className="py-1 pr-3 text-left font-medium">Account</th><th className="px-3 py-1 text-right font-medium">Debit</th><th className="px-3 py-1 text-right font-medium">Credit</th><th className="py-1 pl-3 text-left font-medium">Note</th></tr>
                    </thead>
                    <tbody>
                      {e.lines.map((l, i) => (
                        <tr key={i} className="border-t border-border">
                          <td className="py-1.5 pr-3">{l.accountName ? `${l.accountCode ? `${l.accountCode} · ` : ""}${l.accountName}` : accountName(l.account)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{l.type === "debit" ? naira(l.amount) : ""}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{l.type === "credit" ? naira(l.amount) : ""}</td>
                          <td className="py-1.5 pl-3 text-muted-foreground">{l.memo || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {e.rejectReason && <p className="text-sm text-red-600">Rejected by {e.rejectedBy?.name}: {e.rejectReason}</p>}
                {e.reverseReason && <p className="text-sm text-muted-foreground">Reversed by {e.reversedBy?.name}: {e.reverseReason}</p>}
                {e.error && e.status === "pending" && <p className="text-sm text-amber-600">Last try to post it failed: {e.error}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  {e.status === "pending" && (mayApprove || String(e.preparedBy?.id) === String(user?._id)) && (
                    <button type="button" disabled={busy === e.id} onClick={() => reject(e)} className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50">{mayApprove ? "Reject" : "Withdraw"}</button>
                  )}
                  {e.status === "pending" && mayApprove && (
                    <button type="button" disabled={busy === e.id} onClick={() => approve(e)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                      {busy === e.id && <Loader2 className="h-4 w-4 animate-spin" />} Approve and post
                    </button>
                  )}
                  {e.status === "posted" && mayApprove && (
                    <button type="button" disabled={busy === e.id} onClick={() => reverse(e)} className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50">Reverse</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ))}

      {tab === "failed" && (failed === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : failed.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nothing here: every accounting entry was posted.</p>
      ) : (
        <ul className="space-y-3">
          {failed.map((f) => (
            <li key={f.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
              <p className="font-semibold">{f.description}</p>
              <p className="text-xs text-muted-foreground">{day(f.at)} · why it failed: {f.error}</p>
              <ul className="text-sm">
                {(f.entries || []).map((l, i) => (
                  <li key={i} className="flex justify-between gap-3 border-t border-border py-1">
                    <span>{l.type === "debit" ? "Dr" : "Cr"} {accountName(l.account)}</span>
                    <span className="tabular-nums">{naira(l.amount)}</span>
                  </li>
                ))}
              </ul>
              {mayApprove && (
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" disabled={busy === f.id} onClick={() => dismissFailed(f)} className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-50">Dismiss</button>
                  <button type="button" disabled={busy === f.id} onClick={() => postFailed(f)} className="inline-flex items-center gap-2 rounded-lg bg-foreground px-3 py-1.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50">
                    {busy === f.id && <Loader2 className="h-4 w-4 animate-spin" />} Post now
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
