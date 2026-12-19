"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { MapPin } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { useLive, useReconnect } from "@/portals/merchant/lib/live";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import { invoicePdf } from "@/portals/merchant/lib/pdf";
import PdfButton from "@/portals/merchant/components/PdfButton";
import AppHeader from "@/portals/merchant/components/AppHeader";
import { Alert, Card, StatusBadge, day, qtyText, when } from "@/portals/merchant/components/ui";

const mapUrl = (loc) => (loc?.lat != null && loc?.lng != null ? `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}` : null);

function InvoiceDetail() {
  const { me } = useSession();
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState("");

  const load = () => api.get(`/invoices/${id}`).then((r) => (r.ok ? setInv(r.data.invoice) : setError(r.error)));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // live: this invoice's delivery moved on (assigned, out, delivered, failed)
  useLive("invoice:delivery", (e) => e.id === String(id) && load());
  useReconnect(load);

  const d = inv?.delivery || {};
  const proof = d.proof;

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <Link href="/merchant/invoices" className="text-sm font-medium text-p-muted hover:text-p-ink">
          ← All invoices
        </Link>
        {error && <Alert>{error}</Alert>}
        {!inv && !error && <p className="py-10 text-center text-sm text-p-muted">Loading…</p>}
        {inv && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">{inv.customerName}</h1>
              <StatusBadge status={d.status || "not_assigned"} />
              <PdfButton className="ml-auto" make={() => invoicePdf(inv, me)} />
            </div>
            <p className="text-sm text-p-muted">
              {inv.ref} · {day(inv.date)} · from {inv.warehouseName}
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <p className="border-b border-p-line px-4 py-3 text-sm font-semibold">Your products on this invoice</p>
                <ul className="divide-y divide-p-line">
                  {(Array.isArray(inv.lines) ? inv.lines : []).map((l, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="min-w-0 flex-1">{l.product}</span>
                      <span className="font-semibold tabular-nums">{qtyText(l)}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="space-y-3 p-4">
                <p className="text-sm font-semibold">Delivery</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt className="text-p-muted">Status</dt>
                  <dd>
                    <StatusBadge status={d.status || "not_assigned"} />
                  </dd>
                  {d.agentName && (
                    <>
                      <dt className="text-p-muted">Delivery agent</dt>
                      <dd>{d.agentName}</dd>
                    </>
                  )}
                  {d.assignedAt && (
                    <>
                      <dt className="text-p-muted">Assigned</dt>
                      <dd>{when(d.assignedAt)}</dd>
                    </>
                  )}
                  {d.deliveredAt && (
                    <>
                      <dt className="text-p-muted">Delivered</dt>
                      <dd>{when(d.deliveredAt)}</dd>
                    </>
                  )}
                  {d.failedAt && (
                    <>
                      <dt className="text-p-muted">Not delivered</dt>
                      <dd>
                        {when(d.failedAt)}
                        {d.failReason ? ` · ${d.failReason}` : ""}
                      </dd>
                    </>
                  )}
                </dl>

                {proof && (
                  <div className="space-y-2 border-t border-p-line pt-3">
                    <p className="text-sm font-semibold">Proof of delivery</p>
                    <div className="grid grid-cols-2 gap-2">
                      {proof.photoUrl && (
                        <a href={proof.photoUrl} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={proof.photoUrl} alt="Delivery photo" className="aspect-square w-full rounded-lg border border-p-line object-cover" />
                        </a>
                      )}
                      {proof.signatureUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={proof.signatureUrl} alt="Customer signature" className="aspect-square w-full rounded-lg border border-p-line bg-white object-contain p-2" />
                      )}
                    </div>
                    {mapUrl(proof.location) && (
                      <a href={mapUrl(proof.location)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-p-info">
                        <MapPin className="h-4 w-4" /> Where it was delivered
                      </a>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </main>
    </>
  );
}

export default function InvoicePage() {
  return (
    <RequireLogin>
      <InvoiceDetail />
    </RequireLogin>
  );
}
