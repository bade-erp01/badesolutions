"use client";

// A candidate's job offer (link in their email; backend lib/recruitment/offers.js): the letter,
// the PDF, accept (typing their full name) or decline; once accepted, the onboarding details and
// documents (ID, guarantor forms) for HR.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import moment from "moment";
import { CheckCircle2, Download, Loader2, Upload, X } from "lucide-react";
import api, { API_URL } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Shell from "../../Shell";
import { readFile } from "../../shared";

const MAX_DOC = 5 * 1024 * 1024;
const blank = { dateOfBirth: "", homeAddress: "", stateOfOrigin: "", gender: "", nextOfKinName: "", nextOfKinPhone: "", nextOfKinRelationship: "", emergencyName: "", emergencyPhone: "", bankName: "", accountNumber: "", accountName: "" };

export default function OfferPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [sign, setSign] = useState("");
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [f, setF] = useState(blank);
  const [guarantors, setGuarantors] = useState([{ name: "", phone: "", address: "", occupation: "" }, { name: "", phone: "", address: "", occupation: "" }]);
  const [docs, setDocs] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    api.get(`/api/careers/offer/${encodeURIComponent(token)}`).then((r) => {
      if (r.ok) { setData(r.data); setError(""); } else setError(r.data?.error || r.error || "This link couldn't be opened.");
    });
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const respond = async (accept) => {
    setBusy(accept ? "accept" : "decline");
    setMsg("");
    const r = await api.post(`/api/careers/offer/${encodeURIComponent(token)}/respond`, accept ? { accept: true, signature: sign } : { accept: false, reason });
    setBusy("");
    if (!r.ok) return setMsg(r.data?.error || r.error || "Your answer couldn't be sent.");
    load();
  };

  const addDoc = (kind) => (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_DOC) return setMsg("Each document must be smaller than 5 MB.");
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return setMsg("Documents must be PDF, JPG or PNG.");
    setMsg("");
    setDocs((l) => [...l, { kind, file }]);
  };

  const submitOnboarding = async (e) => {
    e.preventDefault();
    setMsg("");
    if (!confirm) return setMsg("Please confirm that the details are true.");
    setBusy("onboarding");
    try {
      const documents = await Promise.all(docs.map(async (x) => ({ kind: x.kind, ...(await readFile(x.file)) })));
      const r = await api.post(`/api/careers/offer/${encodeURIComponent(token)}/onboarding`, { ...f, guarantors: guarantors.filter((g) => g.name.trim()), documents, confirm: true });
      if (!r.ok) return setMsg(r.data?.error || r.error || "Your details couldn't be sent.");
      setSaved(true);
      setDocs([]);
      load();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy("");
    }
  };

  if (!data && !error) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  if (!data) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  const { business, offer: o, docKinds } = data;
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Shell>
      <Card className="mt-10">
        <CardHeader>
          <div className="flex items-center gap-3">
            {business.logo && <img src={business.logo} alt="" className="h-10 w-10 rounded object-contain" />}
            <div>
              <p className="text-sm text-muted-foreground">{business.name}</p>
              <CardTitle className="text-xl">Offer of employment: {o.jobTitle}</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3 rounded-md border bg-background p-5 text-sm leading-relaxed">
            {o.letter.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
          </div>
          <Button variant="outline" asChild><a href={`${API_URL}/api/careers/offer/${encodeURIComponent(token)}/pdf`}><Download className="h-4 w-4" />Download the letter (PDF)</a></Button>

          {o.status === "sent" && (
            <div className="space-y-4 border-t pt-5">
              {!declining ? (
                <>
                  <p className="font-medium">Accept the offer</p>
                  <div className="space-y-1.5">
                    <Label>Type your full name as your signature: {o.name}</Label>
                    <Input value={sign} onChange={(e) => setSign(e.target.value)} maxLength={120} autoComplete="name" />
                  </div>
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
                    <span>I accept this offer of employment on the terms above.</span>
                  </label>
                  {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => respond(true)} disabled={!agree || !sign.trim() || !!busy}>{busy === "accept" && <Loader2 className="h-4 w-4 animate-spin" />}Accept the offer</Button>
                    <Button variant="ghost" onClick={() => setDeclining(true)}>Decline</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Open until {moment(o.validUntil).format("D MMMM YYYY")}.</p>
                </>
              ) : (
                <>
                  <p className="font-medium">Decline the offer</p>
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} placeholder="A reason (optional, helps us)" />
                  {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
                  <div className="flex gap-2">
                    <Button variant="destructive" onClick={() => respond(false)} disabled={!!busy}>{busy === "decline" && <Loader2 className="h-4 w-4 animate-spin" />}Decline the offer</Button>
                    <Button variant="ghost" onClick={() => setDeclining(false)}>Back</Button>
                  </div>
                </>
              )}
            </div>
          )}
          {o.status === "declined" && <p className="rounded-md bg-muted p-3 text-sm">You declined this offer. Thank you for letting us know, and we wish you every success.</p>}
          {o.status === "expired" && <p className="rounded-md bg-muted p-3 text-sm">This offer closed on {moment(o.validUntil).format("D MMMM YYYY")}. Please contact us if you&apos;re still interested.</p>}
          {o.status === "withdrawn" && <p className="rounded-md bg-muted p-3 text-sm">This offer has been withdrawn.</p>}
          {o.status === "accepted" && (
            <p className="flex items-center gap-2 rounded-md bg-green-50 p-3 text-sm text-green-900"><CheckCircle2 className="h-5 w-5" />You accepted this offer{o.response?.signature ? ` (signed "${o.response.signature}")` : ""}. Welcome aboard! Your start date is {moment(o.startDate).format("D MMMM YYYY")}.</p>
          )}
        </CardContent>
      </Card>

      {o.status === "accepted" && o.onboarding && (
        <Card className="mt-6">
          <CardHeader><CardTitle>Before your first day</CardTitle></CardHeader>
          <CardContent>
            {o.onboarding.locked ? (
              <p className="text-sm">HR has set you up. If anything needs changing, please contact them.</p>
            ) : (
              <form onSubmit={submitOnboarding} className="space-y-5">
                {(saved || o.onboarding.submitted) && <p className="rounded-md bg-green-50 p-3 text-sm text-green-900">Your details have been sent to HR{o.onboarding.documents.length ? ` with ${o.onboarding.documents.length} document(s)` : ""}. You can send them again if something changes.</p>}
                <p className="text-sm text-muted-foreground">HR needs these to set you up (payroll, emergency contacts). They&apos;re only seen by HR.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <F label="Date of birth *"><Input type="date" value={f.dateOfBirth} onChange={set("dateOfBirth")} required /></F>
                  <F label="Gender"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={f.gender} onChange={set("gender")}><option value="">—</option><option>Female</option><option>Male</option></select></F>
                  <F label="Home address *" wide><Input value={f.homeAddress} onChange={set("homeAddress")} maxLength={300} required /></F>
                  <F label="State of origin"><Input value={f.stateOfOrigin} onChange={set("stateOfOrigin")} maxLength={60} /></F>
                  <F label="Next of kin *"><Input value={f.nextOfKinName} onChange={set("nextOfKinName")} maxLength={120} required placeholder="Full name" /></F>
                  <F label="Next of kin's phone *"><Input type="tel" value={f.nextOfKinPhone} onChange={set("nextOfKinPhone")} maxLength={25} required /></F>
                  <F label="Relationship"><Input value={f.nextOfKinRelationship} onChange={set("nextOfKinRelationship")} maxLength={60} /></F>
                  <F label="Emergency contact"><Input value={f.emergencyName} onChange={set("emergencyName")} maxLength={120} /></F>
                  <F label="Emergency contact's phone"><Input type="tel" value={f.emergencyPhone} onChange={set("emergencyPhone")} maxLength={25} /></F>
                  <F label="Bank"><Input value={f.bankName} onChange={set("bankName")} maxLength={80} placeholder="For your salary" /></F>
                  <F label="Account number (10 digits)"><Input inputMode="numeric" value={f.accountNumber} onChange={(e) => setF((p) => ({ ...p, accountNumber: e.target.value.replace(/\D/g, "").slice(0, 10) }))} /></F>
                  <F label="Account name"><Input value={f.accountName} onChange={set("accountName")} maxLength={120} /></F>
                </div>

                <div className="space-y-3">
                  <p className="font-medium">Guarantors</p>
                  {guarantors.map((g, i) => (
                    <div key={i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                      <Input value={g.name} onChange={(e) => setGuarantors((l) => l.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} placeholder={`Guarantor ${i + 1}: full name`} maxLength={120} />
                      <Input type="tel" value={g.phone} onChange={(e) => setGuarantors((l) => l.map((x, n) => (n === i ? { ...x, phone: e.target.value } : x)))} placeholder="Phone" maxLength={25} />
                      <Input value={g.address} onChange={(e) => setGuarantors((l) => l.map((x, n) => (n === i ? { ...x, address: e.target.value } : x)))} placeholder="Address" maxLength={300} />
                      <Input value={g.occupation} onChange={(e) => setGuarantors((l) => l.map((x, n) => (n === i ? { ...x, occupation: e.target.value } : x)))} placeholder="Occupation" maxLength={120} />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="font-medium">Documents (PDF, JPG or PNG, 5 MB each)</p>
                  {o.onboarding.documents.length > 0 && <p className="text-xs text-muted-foreground">Already sent: {o.onboarding.documents.map((x) => `${x.kind} (${x.name})`).join(", ")}</p>}
                  <div className="flex flex-wrap gap-2">
                    {docKinds.map((k) => (
                      <label key={k.id} className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted/50">
                        <Upload className="h-4 w-4" />{k.label}
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={addDoc(k.id)} />
                      </label>
                    ))}
                  </div>
                  {docs.map((x, i) => (
                    <div key={i} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-1.5 text-sm">
                      <span><Badge variant="outline">{docKinds.find((k) => k.id === x.kind)?.label}</Badge> {x.file.name}</span>
                      <button type="button" onClick={() => setDocs((l) => l.filter((_, n) => n !== i))} aria-label="Remove"><X className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>

                <label className="flex items-start gap-3 text-sm">
                  <Checkbox checked={confirm} onCheckedChange={(v) => setConfirm(v === true)} className="mt-0.5" />
                  <span>I confirm these details are true, and agree that {business.name} keeps them for my employment.</span>
                </label>
                {msg && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
                <Button type="submit" disabled={!!busy}>{busy === "onboarding" && <Loader2 className="h-4 w-4 animate-spin" />}Send to HR</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </Shell>
  );
}

function F({ label, wide, children }) {
  return <div className={`space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}><Label>{label}</Label>{children}</div>;
}
