"use client";

// One job on a business's careers page and its application form (backend: controllers/recruitment.js
// publicJob / publicApply). CV: PDF or Word up to 3 MB (checked again on the server, by content).

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Briefcase, CheckCircle2, Clock, Loader2, MapPin, Upload } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Turnstile, { TURNSTILE_SITE_KEY } from "@/components/Turnstile";
import Shell from "../../Shell";
import { TYPE_LABEL, WORKPLACE_LABEL, fmtDate, readFile } from "../../shared";

const MAX_CV = 3 * 1024 * 1024;

export default function JobPage() {
  const { slug, jobId } = useParams();
  // where the applicant came from: ?src=job-board (feeds), talent-pool (invitations)
  const [src, setSrc] = useState("");
  useEffect(() => { setSrc(String(new URLSearchParams(window.location.search).get("src") || "").replace(/[^a-z-]/g, "").slice(0, 40)); }, []);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", location: "", coverNote: "" });
  const [answers, setAnswers] = useState({});
  const [cv, setCv] = useState(null);
  const [consent, setConsent] = useState(false);
  const [human, setHuman] = useState("");
  const [humanReset, setHumanReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(null);

  useEffect(() => {
    api.get(`/api/careers/b/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This job couldn't be loaded.");
    });
  }, [slug, jobId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pickCv = (e) => {
    const f = e.target.files && e.target.files[0];
    setFormError("");
    if (!f) return setCv(null);
    if (f.size > MAX_CV) { e.target.value = ""; setCv(null); return setFormError("Your CV must be smaller than 3 MB."); }
    if (!/\.(pdf|docx?)$/i.test(f.name)) { e.target.value = ""; setCv(null); return setFormError("Your CV must be a PDF or Word document."); }
    setCv(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!cv) return setFormError("Attach your CV.");
    if (!consent) return setFormError("Please agree to the use of your details for this application.");
    if (TURNSTILE_SITE_KEY && !human) return setFormError("Please complete the security check.");
    setBusy(true);
    try {
      const file = await readFile(cv);
      const r = await api.post(`/api/careers/b/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}/apply`, {
        ...form, answers, cv: file, consent: true, turnstileToken: human, source: src || "careers page",
      });
      if (!r.ok) {
        setFormError(r.data?.error || r.error || "Your application couldn't be sent. Please try again.");
        setHumanReset((n) => n + 1);
        return;
      }
      setDone(r.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <Shell><BackLink slug={slug} /><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;
  const { business, job } = data;

  if (done) {
    return (
      <Shell>
        <Card className="mt-10">
          <CardContent className="space-y-4 py-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
            <h1 className="text-2xl font-semibold">Application sent</h1>
            <p className="text-muted-foreground">{done.message} We&apos;ve emailed you a confirmation with a link to follow your application.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild><a href={done.statusUrl}>Follow my application</a></Button>
              <Button asChild variant="outline"><Link href={`/jobs/${slug}`}>See other jobs</Link></Button>
            </div>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      {/* Google for Jobs (schema.org JobPosting) */}
      {/* <, > and & written as \u escapes, so the text needs no HTML escaping */}
      {data.ld && <script type="application/ld+json">{JSON.stringify(data.ld).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")}</script>}
      <BackLink slug={slug} name={business.name} />
      <header className="space-y-3 pb-6">
        <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{business.name}</span>
          {job.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>}
          <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{TYPE_LABEL[job.type] || job.type} · {WORKPLACE_LABEL[job.workplace] || job.workplace}</span>
          {job.closingDate && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />Closes {fmtDate(job.closingDate)}</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          {job.department && <Badge variant="outline">{job.department}</Badge>}
          {job.salary && <Badge variant="secondary">{job.salary}</Badge>}
          {job.openings > 1 && <Badge variant="outline">{job.openings} openings</Badge>}
        </div>
      </header>

      <Card className="mb-6">
        <CardContent className="space-y-6 pt-6">
          <section className="space-y-2">
            <h2 className="font-semibold">About the role</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p>
          </section>
          {job.requirements && (
            <section className="space-y-2">
              <h2 className="font-semibold">What we&apos;re looking for</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed">{job.requirements}</p>
            </section>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Apply for this job</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required><Input value={form.name} onChange={set("name")} required maxLength={120} autoComplete="name" /></Field>
              <Field label="Email" required><Input type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" /></Field>
              <Field label="Phone number" required><Input type="tel" value={form.phone} onChange={set("phone")} required maxLength={25} autoComplete="tel" /></Field>
              <Field label="Where do you live?"><Input value={form.location} onChange={set("location")} maxLength={120} placeholder="e.g. Ikeja, Lagos" /></Field>
            </div>

            <Field label="CV (PDF or Word, up to 3 MB)" required>
              <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed p-4 text-sm hover:bg-muted/50">
                <Upload className="h-5 w-5 text-muted-foreground" />
                <span className={cv ? "font-medium" : "text-muted-foreground"}>{cv ? cv.name : "Choose your CV"}</span>
                <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={pickCv} />
              </label>
            </Field>

            {job.questions.map((q) => (
              <Field key={q.id} label={q.text} required={q.required}>
                {q.type === "yesno" ? (
                  <div className="flex gap-2">
                    {["yes", "no"].map((v) => (
                      <Button key={v} type="button" variant={answers[q.id] === v ? "default" : "outline"} size="sm" onClick={() => setAnswers((a) => ({ ...a, [q.id]: v }))}>
                        {v === "yes" ? "Yes" : "No"}
                      </Button>
                    ))}
                  </div>
                ) : q.type === "number" ? (
                  <Input type="number" min={0} value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} required={q.required} className="max-w-[12rem]" />
                ) : q.type === "choice" ? (
                  <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} required={q.required}>
                    <option value="">Choose…</option>
                    {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <Textarea value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} required={q.required} maxLength={1500} rows={3} />
                )}
              </Field>
            ))}

            <Field label="Cover note (optional)">
              <Textarea value={form.coverNote} onChange={set("coverNote")} maxLength={3000} rows={5} placeholder="Tell us why you're a good fit" />
            </Field>

            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
              <span className="text-muted-foreground">
                I agree that {business.name} may use my details and CV to consider me for this and similar roles, and keep them for a limited time, in line with the Nigeria Data Protection Act 2023. I can withdraw my application at any time.
              </span>
            </label>

            {TURNSTILE_SITE_KEY && <Turnstile onToken={setHuman} resetKey={humanReset} />}
            {formError && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send application
            </Button>
          </form>
        </CardContent>
      </Card>
    </Shell>
  );
}

function Field({ label, required, children }) {
  return (
    <div className="space-y-2">
      <Label>{label}{required && <span className="text-red-600"> *</span>}</Label>
      {children}
    </div>
  );
}

function BackLink({ slug, name }) {
  return (
    <Link href={`/jobs/${slug}`} className="inline-flex items-center gap-1 pt-8 pb-4 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> {name ? `All jobs at ${name}` : "All jobs"}
    </Link>
  );
}
