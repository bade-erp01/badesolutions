"use client";

// Bank reconciliation of one bank account (backend lib/accounting/bankRec.js, docs/bank-reconciliation.md):
// its reconciliations, a new statement (Upload.js) and the work on one (Work.js, ?rec=<id>).

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, FileSpreadsheet, Loader2, Plus } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { day, naira } from "./shared";
import Upload from "./Upload";
import Work from "./Work";

export default function BankRec({ accountId, backHref }) {
  const router = useRouter();
  const path = usePathname();
  const recId = useSearchParams().get("rec");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const r = await api.get(`/api/bank-accounts/${accountId}/reconciliations`);
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, [accountId]);
  useEffect(() => {
    if (!recId) load();
  }, [load, recId]);
  const open = (id) => {
    setUploading(false);
    router.push(id ? `${path}?rec=${id}` : path);
  };

  if (recId) return <Work key={recId} id={recId} onBack={() => open(null)} />;
  if (error) return <p className="p-4 text-sm text-red-600">{error}</p>;
  if (!data) return <Loader2 className="m-10 h-5 w-5 animate-spin" />;
  const { account, reconciliations, last } = data;
  const inProgress = reconciliations.find((r) => r.status === "open");

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-1 sm:p-4">
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> Bank accounts
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Reconcile {account.NAME}</h1>
          <p className="text-sm text-muted-foreground">
            {[account.bankName, account.AccountNum].filter(Boolean).join(" · ")} · BADE shows {naira(account.Balance)}
          </p>
          <p className="mt-1 text-sm">{last ? `Reconciled up to ${day(last.to)}, at ${naira(last.closing)}.` : "Not reconciled yet."}</p>
        </div>
        {!uploading &&
          (inProgress ? (
            <Button onClick={() => open(inProgress.id)}>Continue</Button>
          ) : (
            <Button onClick={() => setUploading(true)}>
              <Plus className="mr-1 h-4 w-4" /> Upload a statement
            </Button>
          ))}
      </div>

      {uploading && <Upload accountId={accountId} last={last} onCancel={() => setUploading(false)} onStarted={open} />}

      {!uploading && reconciliations.length === 0 && (
        <div className="rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
          <FileSpreadsheet className="mb-2 h-7 w-7" />
          <p className="font-medium text-foreground">How it works</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Download the account&apos;s statement from your bank as Excel or CSV, and upload it here.</li>
            <li>BADE matches the bank&apos;s lines to its own. You check what is left.</li>
            <li>Record what only the bank has, such as charges.</li>
            <li>When both sides agree, the CFO signs it off.</li>
          </ol>
          <p className="mt-2">Uploading and matching never change a balance.</p>
        </div>
      )}

      {!uploading && reconciliations.length > 0 && (
        <div className="divide-y rounded-lg border">
          {reconciliations.map((r) => (
            <button key={r.id} type="button" onClick={() => open(r.id)} className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm hover:bg-muted/50">
              <span>
                <span className="font-medium">
                  {day(r.from)} to {day(r.to)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {r.status === "signed" ? `Signed off by ${r.signedBy?.name}` : `${r.matchedCount} of ${r.lineCount} lines done · started by ${r.startedBy?.name}`}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="tabular-nums">{naira(r.closing)}</span>
                <Badge variant={r.status === "signed" ? "default" : "outline"}>{r.status === "signed" ? "Signed off" : "In progress"}</Badge>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
