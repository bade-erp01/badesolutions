"use client";

// The candidate's offers (HR and the hiring manager): make / change, approve, send, withdraw, the
// letter PDF, the candidate's answer, their onboarding details and documents, and creating their
// employee record once they've accepted.

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import moment from "moment";
import { Download, FileSignature, Loader2, UserPlus } from "lucide-react";
import api, { API_URL } from "@/lib/api";
import { confirm, askFor } from "@/lib/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";
import OfferDialog from "./OfferDialog";
import { naira } from "./shared";

const STATUS = {
  "pending-approval": { label: "Waiting for approval", variant: "outline" },
  approved: { label: "Ready to send", variant: "secondary" },
  sent: { label: "Sent: waiting for the candidate", variant: "default" },
  accepted: { label: "Accepted", variant: "default" },
  declined: { label: "Declined", variant: "destructive" },
  withdrawn: { label: "Withdrawn", variant: "secondary" },
  expired: { label: "Expired", variant: "secondary" },
};
const fmt = (d) => (d ? moment(d).format("D MMM YYYY") : "");

async function download(path, name) {
  const res = await fetch(`${API_URL}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The file couldn't be opened");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function OfferPanel({ data, applicationId, onChanged }) {
  const params = useParams();
  const [editing, setEditing] = useState(null); // null | "new" | offer
  const [busy, setBusy] = useState("");
  const a = data.application;
  const live = data.offers.find((o) => ["pending-approval", "approved", "sent", "accepted"].includes(o.status));

  const act = async (label, call, ok) => {
    setBusy(label);
    const r = await call();
    setBusy("");
    if (!r.ok) { ErrorMessage(r.data?.error || r.error || "Not done"); return null; }
    if (ok) SuccessToast(typeof ok === "function" ? ok(r.data) : ok);
    onChanged();
    return r.data;
  };
  const file = async (label, path, name) => {
    setBusy(label);
    try { await download(path, name); } catch (err) { ErrorMessage(err.message); } finally { setBusy(""); }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Offer</p>
        {!live && !["rejected", "withdrawn"].includes(a.stage) && <Button size="sm" variant="outline" onClick={() => setEditing("new")}><FileSignature className="h-4 w-4" />Make an offer</Button>}
      </div>
      {data.offers.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
      {data.offers.map((o) => {
        const expired = o.status === "sent" && o.terms.validUntil < moment().format("YYYY-MM-DD");
        const st = STATUS[expired ? "expired" : o.status] || { label: o.status };
        return (
          <div key={o._id} className="space-y-2 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span><b>{o.terms.jobTitle}</b> · {naira(o.terms.salary)}/month · starts {fmt(o.terms.startDate)}</span>
              <Badge variant={st.variant}>{st.label}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              By {o.createdBy} on {fmt(o.createdAt)} · open until {fmt(o.terms.validUntil)}{o.terms.probationMonths ? ` · ${o.terms.probationMonths} months' probation` : ""}
              {o.approval?.needed?.length > 0 && ` · approval: ${o.approval.needed.map((x) => x.why).join("; ")}`}
              {o.approval?.approvedBy && ` · approved by ${o.approval.approvedBy.name}`}
              {o.sentAt && ` · sent ${fmt(o.sentAt)}`}
            </p>
            {o.response && (o.response.accepted
              ? <p className="text-green-800">Accepted on {fmt(o.respondedAt)}, signed &quot;{o.response.signature}&quot;.</p>
              : <p className="text-red-700">Declined on {fmt(o.respondedAt)}{o.response.reason ? `: ${o.response.reason}` : ""}.</p>)}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => file(`pdf-${o._id}`, `/api/recruitment/offers/${o._id}/pdf`, `offer-${a.name.replace(/\s+/g, "-").toLowerCase()}.pdf`)}><Download className="h-4 w-4" />Letter</Button>
              {["pending-approval", "approved"].includes(o.status) && <Button size="sm" variant="outline" onClick={() => setEditing(o)}>Change</Button>}
              {o.status === "pending-approval" && <Button size="sm" disabled={!!busy} onClick={() => act("approve", () => api.post(`/api/recruitment/offers/${o._id}/approve`, {}), "Approved: it can be sent")}>Approve</Button>}
              {o.status === "approved" && <Button size="sm" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Send the offer to ${a.name}?`, text: "They'll get the letter by email with a link to accept.", confirmText: "Send offer" })) act("send", () => api.post(`/api/recruitment/offers/${o._id}/send`, {}), "Offer sent"); }}>{busy === "send" && <Loader2 className="h-4 w-4 animate-spin" />}Send offer</Button>}
              {["pending-approval", "approved", "sent"].includes(o.status) && (
                <Button size="sm" variant="ghost" className="text-red-700" disabled={!!busy} onClick={async () => { const answer = await askFor(o.status === "sent" ? { title: "Withdraw the offer?", text: "The candidate will be told.", fields: [{ name: "value", label: "Message to them (optional)", value: "", type: "textarea" }], confirmText: "Withdraw", danger: true } : { title: "Withdraw this offer?", fields: [{ name: "value", label: "Reason (optional)", value: "", type: "textarea" }], confirmText: "Withdraw", danger: true }); const reason = answer ? answer.value : null; if (reason !== null) act("withdraw", () => api.post(`/api/recruitment/offers/${o._id}/withdraw`, { reason }), "Offer withdrawn"); }}>Withdraw</Button>
              )}
            </div>

            {o.status === "accepted" && (
              <div className="space-y-2 border-t pt-2">
                {o.onboarding ? (
                  <div className="space-y-1">
                    <p className="font-medium">Onboarding details (sent {fmt(o.onboarding.submittedAt)})</p>
                    <p className="text-xs text-muted-foreground">
                      Born {o.onboarding.dateOfBirth} · {o.onboarding.homeAddress} · next of kin {o.onboarding.nextOfKinName} ({o.onboarding.nextOfKinPhone}){o.onboarding.bankName ? ` · ${o.onboarding.bankName} ••••${o.onboarding.accountLast4 || ""}` : ""}
                    </p>
                    {o.onboarding.guarantors?.length > 0 && <p className="text-xs text-muted-foreground">Guarantors: {o.onboarding.guarantors.map((g) => `${g.name} (${g.phone}${g.occupation ? `, ${g.occupation}` : ""})`).join("; ")}</p>}
                    <div className="flex flex-wrap gap-2">
                      {o.onboarding.documents.map((d) => (
                        <Button key={d.id} size="sm" variant="outline" disabled={!!busy} onClick={() => file(`doc-${d.id}`, `/api/recruitment/offers/${o._id}/documents/${d.id}`, d.name)}><Download className="h-4 w-4" />{d.kindLabel}</Button>
                      ))}
                    </div>
                  </div>
                ) : <p className="text-xs text-muted-foreground">Waiting for the candidate&apos;s onboarding details (they fill them in from the offer link).</p>}

                {o.employeeId ? (
                  <Button size="sm" variant="outline" asChild><Link href={`/${params.auth}/V4/users/users/${o.employeeId}`}>Open their employee record →</Link></Button>
                ) : data.hr && (
                  <div className="space-y-1">
                    <Button size="sm" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Create ${a.name}'s employee record now?`, text: "It's made suspended: activate it (licence and invite) from their page when they start.", confirmText: "Create record" })) act("employee", () => api.post(`/api/recruitment/offers/${o._id}/employee`, {}), "Employee record created"); }}>
                      {busy === "employee" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}Create employee record
                    </Button>
                    <p className="text-xs text-muted-foreground">Uses the job, salary, start date and the onboarding details. Activate them from their page when they start.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {editing && <OfferDialog applicationId={applicationId} candidate={a.name} job={data.job} offer={editing === "new" ? null : editing} onClose={(ok) => { setEditing(null); if (ok) onChanged(); }} />}
    </section>
  );
}
