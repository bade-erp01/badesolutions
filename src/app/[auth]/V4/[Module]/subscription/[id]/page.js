"use client";

// One subscription plan: its settings, and the customers assigned to it (a customer can be on
// several plans). Backend: controllers/subscriptions.js.

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { Switch } from "@/components/ui/switch";
import { Modal, btn, badge, cardCls, cardHeaderCls, cardTitleCls, cardContentCls, inputCls, selectCls, textareaCls, labelCls, checkboxCls, tableCls, theadRowCls, thCls, trCls, tdCls } from "../plainUi";
import SuspenenseFallBack from "@/app/Components/SuspenenseFallBack";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Dencrypt } from "../../../../../../../Functions/Functions";
import { ErrorMessage, SuccessToast } from "../../../../../../../Functions/Mics";
import api from "@/lib/api";
import { confirm, notice } from "@/lib/feedback";

const NO_CONTRACT = "none";
const FIRST_WAREHOUSE = "first";
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const lagosTime = (v) => (v ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }).format(new Date(v)) : "—");
const STATUS_STYLE = {
  active: "default",
  trial: "secondary",
  paused: "outline",
  past_due: "destructive",
  cancelled: "outline",
};
const STATUS_LABEL = { active: "Active", trial: "Trial", paused: "Paused", past_due: "Overdue", cancelled: "Cancelled" };

function formFrom(data) {
  return {
    title: data.title || "",
    plan: data.plan || "monthly",
    fee: data.fee ?? "",
    status: data.status || "pending",
    completionDate: data.completionDate ?? "",
    description: data.description || "",
    generatDebit: data.generatDebit ?? false,
    Whatsapp: data.Whatsapp ?? false,
    contractId: data.contractId ? String(data.contractId) : NO_CONTRACT,
    vatRate: data.vatRate ?? 0,
    billingDay: data.billingDay ?? "",
    trialDays: data.trialDays ?? 0,
    graceDays: data.graceDays ?? 7,
    suspendAfterDays: data.suspendAfterDays ?? 30,
    whId: data.whId ? String(data.whId) : FIRST_WAREHOUSE,
    autoRenew: data.autoRenew ?? true,
    autoCharge: data.autoCharge ?? true,
    Sms: data.Sms ?? false,
  };
}

export default function Page({ data, subscribers }) {
  const path = useParams();
  const router = useRouter();
  const [formData, setFormData] = useState(() => formFrom(data || {}));
  const [saving, setSaving] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [billingRun, setBillingRun] = useState(null);
  const [running, setRunning] = useState(false);
  const [rows, setRows] = useState(subscribers || []);
  const [busyRow, setBusyRow] = useState(null);
  const [showCancelled, setShowCancelled] = useState(false);

  // add-customers dialog
  const [addOpen, setAddOpen] = useState(false);
  const [allCustomers, setAllCustomers] = useState(null);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [startDate, setStartDate] = useState(lagosToday());
  const [adding, setAdding] = useState(false);

  useEffect(() => { if (data) setFormData(formFrom(data)); }, [data]);
  useEffect(() => { setRows(subscribers || []); }, [subscribers]);

  // the business's contracts, when it has the Contract app
  useEffect(() => {
    let live = true;
    api.get("/api/Contracts").then((r) => {
      if (!live || !r.ok) return;
      const list = Dencrypt(r.data?.data);
      if (Array.isArray(list)) setContracts(list);
    });
    api.get("/api/Stores").then((r) => {
      if (live && r.ok && Array.isArray(r.data)) setWarehouses(r.data);
    });
    return () => { live = false; };
  }, []);

  const set = (name, value) => setFormData((prev) => ({ ...prev, [name]: value }));
  const handleChange = (e) => set(e.target.name, e.target.value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        ...formData,
        fee: Number(formData.fee),
        completionDate: Number(formData.completionDate),
        vatRate: Number(formData.vatRate || 0),
        trialDays: Number(formData.trialDays || 0),
        graceDays: Number(formData.graceDays || 0),
        suspendAfterDays: Number(formData.suspendAfterDays || 0),
        whId: formData.whId === FIRST_WAREHOUSE ? null : formData.whId,
        billingDay: formData.billingDay === "" ? null : Number(formData.billingDay),
        contractId: formData.contractId === NO_CONTRACT ? null : formData.contractId,
      };
      const res = await api.put(`/api/subscriptions/${data._id}`, body);
      if (!res.ok) throw new Error(res.data?.error || res.error || "Update failed");
      SuccessToast(res.data?.message || "Subscription plan updated");
      router.refresh();
    } catch (error) {
      ErrorMessage(error.message || "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  // ── subscribers ──
  const visible = useMemo(
    () => rows.filter((r) => showCancelled || r.enrolment?.status !== "cancelled"),
    [rows, showCancelled],
  );
  const current = rows.filter((r) => r.enrolment && r.enrolment.status !== "cancelled");
  const cancelledCount = rows.filter((r) => r.enrolment?.status === "cancelled").length;
  const totalDebt = visible.reduce((acc, s) => acc + Number(s.Debt || 0), 0);
  const monthlyValue = current
    .filter((r) => ["active", "past_due"].includes(r.enrolment.status))
    .reduce((acc, r) => acc + Number(r.enrolment.price ?? data.fee ?? 0) * Number(r.enrolment.quantity || 1), 0);

  const act = async (row, action, when) => {
    if (action === "cancel" && when !== "period_end" && !(await confirm({ title: `Cancel ${row.Username}'s subscription now?`, text: "No further bills will be raised.", confirmText: "Cancel subscription", cancelText: "Keep it", danger: true }))) return;
    setBusyRow(row._id);
    try {
      const res = await api.patch(`/api/subscriptions/${data._id}/enrolments/${row.enrolment._id}`, { action, when });
      if (!res.ok) throw new Error(res.data?.error || res.error || "Not changed");
      setRows((prev) => prev.map((r) => (r._id === row._id ? { ...r, enrolment: res.data.enrolment } : r)));
      SuccessToast(res.data.message);
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setBusyRow(null);
    }
  };

  const enrol = async (customerIds, start) => {
    const res = await api.post(
      `/api/subscriptions/${data._id}/enrolments`,
      { customerIds, startDate: start },
      { headers: { "Idempotency-Key": `enrol-${data._id}-${crypto.randomUUID()}` } },
    );
    if (!res.ok) throw new Error(res.data?.error || res.error || "Customers were not added");
    return res.data;
  };

  const openAdd = async () => {
    setAddOpen(true);
    setPicked(new Set());
    setSearch("");
    setStartDate(lagosToday());
    if (allCustomers) return;
    const r = await api.get("/api/crm");
    setAllCustomers(r.ok && Array.isArray(r.data) ? r.data : []);
    if (!r.ok) ErrorMessage(r.data?.error || r.error || "Could not load customers");
  };

  const onPlan = useMemo(() => new Set(current.map((r) => String(r._id))), [current]);
  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (allCustomers || [])
      .filter((c) => !onPlan.has(String(c._id)))
      .filter((c) => !q || [c.Username, c.CustomerCode, c.phone, c.Email].some((v) => String(v || "").toLowerCase().includes(q)))
      .slice(0, 200);
  }, [allCustomers, search, onPlan]);

  const toggle = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const addPicked = async () => {
    if (!picked.size) return;
    setAdding(true);
    try {
      const out = await enrol([...picked], startDate);
      const skipped = out.skipped?.length ? ` (${out.skipped.length} skipped: ${out.skipped.map((s) => `${s.name || s.customerId} — ${s.reason}`).join("; ")})` : "";
      SuccessToast(`${out.message}${skipped}`);
      setAddOpen(false);
      router.refresh();
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setAdding(false);
    }
  };

  const copyPayLink = async (billId) => {
    const r = await api.get(`/api/subscriptions/pay-link?kind=inv&id=${billId}`);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "No pay link");
    try { await navigator.clipboard.writeText(r.data.url); SuccessToast("Pay link copied: send it to the customer"); } catch { notice({ title: "Pay link", text: r.data.url }); }
  };

  const removeCard = async (row) => {
    if (!(await confirm({ title: `Remove ${row.Username}'s saved card?`, text: "Future invoices won't be charged to it.", confirmText: "Remove card", danger: true }))) return;
    const r = await api.del(`/api/subscriptions/customer/${row._id}/card`);
    if (!r.ok) return ErrorMessage(r.data?.error || r.error || "Not removed");
    setRows((prev) => prev.map((x) => (x._id === row._id ? { ...x, cardOnFile: null } : x)));
    SuccessToast("Saved card removed");
  };

  const runBilling = async () => {
    if (!(await confirm({ title: "Raise the invoices that are due now for every plan of this business?", text: "(This also runs automatically every day at 06:00.)", confirmText: "Raise invoices" }))) return;
    setRunning(true);
    try {
      const res = await api.post("/api/subscriptions/run-billing", {});
      if (!res.ok) throw new Error(res.data?.error || res.error || "Billing did not run");
      setBillingRun(res.data.summary);
      SuccessToast(res.data.message);
      router.refresh();
    } catch (err) {
      ErrorMessage(err.message);
    } finally {
      setRunning(false);
    }
  };

  if (!data) {
    return <div className="p-6 text-muted-foreground">No data available</div>;
  }

  const open = ["pending", "active"].includes(data.status);

  return (
    <Suspense fallback={<SuspenenseFallBack pagedata={`${formData.title}`} />}>
      <div className="space-y-6">
        <div className={cardCls}>
          <div className={`${cardHeaderCls} pb-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={`${cardTitleCls} text-xl min-w-0 break-words`}>{data.title}</h2>
              <span className={badge(data.status === "active" ? "default" : "secondary")}>{data.status}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className={`${cardContentCls} space-y-8`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="title" className={labelCls}>Title</label>
                  <input id="title" name="title" value={formData.title} onChange={handleChange} required maxLength={120} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="plan" className={labelCls}>Bills every</label>
                  <select id="plan" value={formData.plan} onChange={(e) => set("plan", e.target.value)} className={selectCls}>
                    <option value="monthly">Month</option>
                    <option value="quarterly">Quarter (3 months)</option>
                    <option value="yearly">Year</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="fee" className={labelCls}>Fee per period, before VAT (₦)</label>
                  <input id="fee" name="fee" type="number" min={0} step="0.01" value={formData.fee} onChange={handleChange} required className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="vatRate" className={labelCls}>VAT (%)</label>
                  <input id="vatRate" name="vatRate" type="number" min={0} max={100} step="0.01" value={formData.vatRate} onChange={handleChange} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="status" className={labelCls}>Status</label>
                  <select id="status" value={formData.status} onChange={(e) => set("status", e.target.value)} className={selectCls}>
                    <option value="pending">Pending review</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive (no new customers)</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="completionDate" className={labelCls}>Duration (months)</label>
                  <input id="completionDate" name="completionDate" type="number" min={1} value={formData.completionDate} onChange={handleChange} required className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="billingDay" className={labelCls}>Billing day of the month (optional)</label>
                  <input id="billingDay" name="billingDay" type="number" min={1} max={28} placeholder="Same day as the start" value={formData.billingDay} onChange={handleChange} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="trialDays" className={labelCls}>Free trial (days)</label>
                  <input id="trialDays" name="trialDays" type="number" min={0} max={365} value={formData.trialDays} onChange={handleChange} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="graceDays" className={labelCls}>Days to pay before overdue</label>
                  <input id="graceDays" name="graceDays" type="number" min={0} max={90} value={formData.graceDays} onChange={handleChange} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="suspendAfterDays" className={labelCls}>Pause after this many days overdue (0 = never)</label>
                  <input id="suspendAfterDays" name="suspendAfterDays" type="number" min={0} max={365} value={formData.suspendAfterDays} onChange={handleChange} className={inputCls} />
                </div>

                <div className="space-y-2">
                  <label htmlFor="whId" className={labelCls}>Invoice from (warehouse)</label>
                  <select id="whId" value={formData.whId} onChange={(e) => set("whId", e.target.value)} className={selectCls}>
                    <option value={FIRST_WAREHOUSE}>First warehouse</option>
                    {warehouses.map((w) => (
                        <option key={w._id} value={String(w._id)}>{w.WHName || w.InvoiceNo || String(w._id).slice(-6)}</option>
                      ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="contractId" className={labelCls}>Contract</label>
                  <select id="contractId" value={formData.contractId} onChange={(e) => set("contractId", e.target.value)} className={selectCls}>
                    <option value={NO_CONTRACT}>No contract</option>
                    {contracts.map((c) => (
                        <option key={c._id} value={String(c._id)}>{c.title || c.customerId?.Username || String(c._id).slice(-6)}</option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="description" className={labelCls}>Description</label>
                <textarea id="description" name="description" value={formData.description} onChange={handleChange} rows={4} maxLength={2000} className={textareaCls} />
              </div>

              <hr className="border-border" />

              <div className="space-y-4">
                <p className="text-base font-semibold">Settings</p>
                <div className="flex items-center space-x-3">
                  <Switch id="autoRenew" checked={formData.autoRenew} onCheckedChange={(c) => set("autoRenew", c)} />
                  <label htmlFor="autoRenew" className={labelCls}>Renew automatically at the end of the duration</label>
                </div>
                <div className="flex items-center space-x-3">
                  <Switch id="autoCharge" checked={formData.autoCharge} onCheckedChange={(c) => set("autoCharge", c)} />
                  <label htmlFor="autoCharge" className={labelCls}>Charge a customer&apos;s saved card on each invoice (only customers who saved their card when paying online)</label>
                </div>
                <div className="flex items-center space-x-3">
                  <Switch id="Sms" checked={formData.Sms} onCheckedChange={(c) => set("Sms", c)} />
                  <label htmlFor="Sms" className={labelCls}>Also send notices by SMS (through your Termii account: Settings → Notifications; skipped when it isn't connected)</label>
                </div>
                <div className="flex items-center space-x-3">
                  <Switch id="generatDebit" checked={formData.generatDebit} onCheckedChange={(c) => set("generatDebit", c)} />
                  <label htmlFor="generatDebit" className={labelCls}>Generate a debit receipt when a subscription is billed</label>
                </div>
                <div className="mt-4 pt-4 border-t border-border bg-amber-50 dark:bg-amber-950/30 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <Switch id="Whatsapp" checked={formData.Whatsapp} onCheckedChange={(c) => set("Whatsapp", c)} className="mt-0.5" />
                    <div className="text-sm">
                      <label htmlFor="Whatsapp" className={`${labelCls} font-medium text-amber-700 dark:text-amber-400`}>Send credit receipt via WhatsApp</label>
                      <p className="text-amber-600/80 dark:text-amber-500 mt-1">This service may attract extra charges.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t p-6">
              <button type="button" className={btn("outline")} onClick={() => setFormData(formFrom(data))} disabled={saving}>Undo changes</button>
              <button type="submit" className={btn()} disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        </div>

        {/* ── Subscribers ── */}
        <div className={cardCls}>
          <div className={`${cardHeaderCls} pb-3`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className={`${cardTitleCls} text-lg`}>Subscribers</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {current.length} on this plan · {naira(monthlyValue)} per {data.plan === "yearly" ? "year" : data.plan === "quarterly" ? "quarter" : "month"} from active subscribers
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {cancelledCount > 0 && (
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <input type="checkbox" className={checkboxCls} checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
                    Show cancelled ({cancelledCount})
                  </label>
                )}
                <button type="button" className={btn("outline")} onClick={runBilling} disabled={running}>
                  {running ? "Billing…" : "Run billing now"}
                </button>
                <button type="button" className={btn()} onClick={openAdd} disabled={!open} title={open ? "" : "Only pending or active plans take new customers"}>
                  Add customers
                </button>
              </div>
            </div>
            {billingRun && (
              <div className="text-sm rounded-md border bg-muted/40 px-3 py-2 mt-3 space-y-1">
                <p className="font-medium">Billing run for {billingRun.today}</p>
                <p className="text-muted-foreground">
                  {billingRun.invoices.length} invoice(s) raised · {billingRun.charged || 0} paid by saved card · {billingRun.reminders} reminder(s) · {billingRun.overdue} newly overdue · {billingRun.paused} paused · {billingRun.resumed} active again · {billingRun.ended} ended
                  {billingRun.recognised ? ` · ${naira(billingRun.recognised)} deferred revenue recognised` : ""}
                </p>
                {billingRun.problems.map((pr, i) => (
                  <p key={i} className="text-destructive">{pr.customer} / {pr.plan}: {pr.problem}</p>
                ))}
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr className={theadRowCls}>
                  <th className={thCls}>Customer</th>
                  <th className={thCls}>Status</th>
                  <th className={thCls}>Started</th>
                  <th className={thCls}>Next bill</th>
                  <th className={thCls}>Last invoice</th>
                  <th className={`${thCls} text-right`}>Price</th>
                  <th className={`${thCls} text-right`}>Outstanding</th>
                  <th className={`${thCls} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {visible.length > 0 ? (
                  <>
                    {visible.map((row) => {
                      const e = row.enrolment;
                      const busy = busyRow === row._id;
                      return (
                        <tr key={row._id} className={trCls}>
                          <td className={`${tdCls} font-medium`}>
                            <Link className="text-indigo-600 hover:underline" href={`/${path.auth}/V4/crm/crm/${row._id}`}>
                              {row.Username ?? "—"}
                            </Link>
                            <div className="text-xs text-muted-foreground">{[row.CustomerCode, row.phone].filter(Boolean).join(" · ")}</div>
                            {row.cardOnFile?.last4 && (
                              <div className="text-xs text-muted-foreground">
                                Card {row.cardOnFile.brand || ""} •••• {row.cardOnFile.last4}{" "}
                                <button type="button" className="text-destructive hover:underline" onClick={() => removeCard(row)}>remove</button>
                              </div>
                            )}
                          </td>
                          <td className={tdCls}>
                            {e ? (
                              <div className="flex flex-col gap-1">
                                <span className={badge(STATUS_STYLE[e.status] || "secondary")}>{STATUS_LABEL[e.status] || e.status}</span>
                                {e.cancelAtPeriodEnd && e.status !== "cancelled" && <span className="text-xs text-muted-foreground">Ends {e.nextBillDate}</span>}
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className={tdCls}>{e?.startDate || "—"}</td>
                          <td className={tdCls}>{e && e.status !== "cancelled" && e.status !== "paused" ? e.nextBillDate || "—" : "—"}</td>
                          <td className={tdCls}>
                            {e?.lastBillRef ? (
                              <span className="whitespace-nowrap">{e.lastBillRef}<span className="block text-xs text-muted-foreground">{e.lastBilledOn}</span></span>
                            ) : "—"}
                            {e?.billingIssue && <span className="block text-xs text-destructive max-w-[16rem]">{e.billingIssue}</span>}
                          </td>
                          <td className={`${tdCls} text-right`}>
                            {e ? `${naira(e.price ?? data.fee)}${Number(e.quantity) > 1 ? ` × ${e.quantity}` : ""}` : "—"}
                          </td>
                          <td className={`${tdCls} text-right`}>{naira(row.Debt)}</td>
                          <td className={`${tdCls} text-right`}>
                            <div className="flex flex-wrap justify-end gap-2">
                              {e?.lastBillId && Number(row.Debt) > 0 && (
                                <button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => copyPayLink(e.lastBillId)}>Pay link</button>
                              )}
                              {e && ["trial", "active", "past_due"].includes(e.status) && (
                                <button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => act(row, "pause")}>Pause</button>
                              )}
                              {e?.status === "paused" && (
                                <button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => act(row, "resume")}>Resume</button>
                              )}
                              {e && e.status !== "cancelled" && !e.cancelAtPeriodEnd && (
                                <button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => act(row, "cancel", "period_end")}>End at period end</button>
                              )}
                              {e?.cancelAtPeriodEnd && e.status !== "cancelled" && (
                                <button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => act(row, "reinstate")}>Keep going</button>
                              )}
                              {e && e.status !== "cancelled" && (
                                <button type="button" className={btn("destructive", "sm")} disabled={busy} onClick={() => act(row, "cancel", "now")}>Cancel now</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="border-b bg-muted/50 font-medium">
                      <td colSpan={6} className={tdCls}>Total outstanding</td>
                      <td className={`${tdCls} text-right`}>
                        <span className={badge(totalDebt > 0 ? "destructive" : "secondary")}>{naira(totalDebt)}</span>
                      </td>
                      <td className={tdCls} />
                    </tr>
                  </>
                ) : (
                  <tr className={theadRowCls}>
                    <td colSpan={8} className={`${tdCls} h-24 text-center text-muted-foreground`}>
                      No customers on this plan yet. Use “Add customers”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Activity ── */}
        <div className={cardCls}>
          <div className={`${cardContentCls} pt-6 space-y-4`}>
            <div className="space-y-2">
              <p className={labelCls}>Activity log</p>
              <div className="rounded-md border bg-muted/40 p-4 space-y-1.5">
                {data.activityLog?.length > 0 ? (
                  data.activityLog.map((log, index) => (
                    <p key={index} className="text-sm text-muted-foreground">• {log}</p>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No activity yet</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-muted-foreground">
              {/* Lagos time, the same on the server and in the browser (no hydration mismatch) */}
              <div><span className="font-medium text-foreground">Created:</span> {lagosTime(data.createdAt)}</div>
              <div><span className="font-medium text-foreground">Updated:</span> {lagosTime(data.updatedAt)}</div>
            </div>
          </div>
        </div>

        <Modal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          busy={adding}
          className="sm:max-w-lg"
          title={`Add customers to ${data.title}`}
          description={`Pick the customers to put on this plan. Customers already on it are not listed. The first bill is on the start date${data.trialDays ? ` after a ${data.trialDays}-day trial` : ""}${data.billingDay ? `, on the ${data.billingDay}th of the month` : ""}.`}
          footer={
            <>
              <button type="button" className={btn("outline")} onClick={() => setAddOpen(false)} disabled={adding}>Close</button>
              <button type="button" className={btn()} onClick={addPicked} disabled={adding || !picked.size || picked.size > 100 || !startDate}>
                {adding ? "Adding…" : `Add ${picked.size || ""} customer${picked.size === 1 ? "" : "s"}`}
              </button>
            </>
          }
        >
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="startDate" className={labelCls}>Start date</label>
                <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
              </div>
              <div className="space-y-2">
                <label htmlFor="customerSearch" className={labelCls}>Customers</label>
                <input id="customerSearch" placeholder="Search name, code, phone or email" value={search} onChange={(e) => setSearch(e.target.value)} className={inputCls} />
                <div className="max-h-72 overflow-y-auto rounded-md border divide-y">
                  {allCustomers === null ? (
                    <p className="p-3 text-sm text-muted-foreground">Loading customers…</p>
                  ) : candidates.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">No customers match.</p>
                  ) : (
                    candidates.map((c) => (
                      <label key={c._id} className="flex items-center gap-3 p-2.5 text-sm cursor-pointer hover:bg-muted/50">
                        <input type="checkbox" className={checkboxCls} checked={picked.has(String(c._id))} onChange={() => toggle(String(c._id))} />
                        <span className="flex-1 min-w-0">
                          <span className="font-medium">{c.Username}</span>
                          <span className="block text-xs text-muted-foreground truncate">{[c.CustomerCode, c.phone].filter(Boolean).join(" · ")}</span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{picked.size} selected (up to 100 at a time)</p>
              </div>
            </div>
        </Modal>
      </div>
    </Suspense>
  );
}
