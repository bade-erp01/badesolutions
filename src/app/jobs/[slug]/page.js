"use client";

// A business's careers page (backend: controllers/recruitment.js publicBoard,
// GET /api/careers/b/:slug). Its open jobs; each opens /jobs/<slug>/<jobId> to apply.

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Briefcase, Clock, Loader2, MapPin } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TYPE_LABEL, WORKPLACE_LABEL, fmtDate } from "../shared";
import Shell from "../Shell";

export default function CareersPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/api/careers/b/${encodeURIComponent(slug)}`).then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.data?.error || r.error || "This careers page couldn't be loaded.");
    });
  }, [slug]);

  if (error) return <Shell><p className="py-20 text-center text-muted-foreground">{error}</p></Shell>;
  if (!data) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></Shell>;

  const { business, jobs } = data;
  const departments = [...new Set(jobs.map((j) => j.department).filter(Boolean))];
  return (
    <Shell>
      <header className="flex flex-col items-center gap-3 py-10 text-center">
        {business.logo && (
          <img src={business.logo} alt="" className="h-16 w-16 rounded-lg object-contain" />
        )}
        <h1 className="text-3xl font-bold tracking-tight">Careers at {business.name}</h1>
        {business.intro && <p className="max-w-2xl whitespace-pre-line text-muted-foreground">{business.intro}</p>}
      </header>

      {jobs.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">There are no open positions right now. Please check back later.</CardContent></Card>
      ) : (
        <div className="space-y-8">
          <p className="text-sm text-muted-foreground">{jobs.length} open position{jobs.length === 1 ? "" : "s"}</p>
          {(departments.length > 1 ? departments : [null]).map((dep) => (
            <section key={dep || "all"} className="space-y-3">
              {dep && <h2 className="text-lg font-semibold">{dep}</h2>}
              {jobs.filter((j) => !dep || j.department === dep).map((j) => (
                <Link key={j._id} href={`/jobs/${slug}/${j._id}`} className="block">
                  <Card className="transition hover:border-primary hover:shadow-sm">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                      <div className="space-y-1">
                        <p className="font-semibold">{j.title}</p>
                        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          {j.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{j.location}</span>}
                          <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{TYPE_LABEL[j.type] || j.type} · {WORKPLACE_LABEL[j.workplace] || j.workplace}</span>
                          {j.closingDate && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />Closes {fmtDate(j.closingDate)}</span>}
                        </p>
                      </div>
                      {j.salary && <Badge variant="secondary">{j.salary}</Badge>}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}
