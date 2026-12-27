"use client";

// Staff comments on one sales bill, in the Sales Portal. The backend shows a rep only the bills they
// raised, their own customers' and those where they were named. Logic: Components/useBillComments.js.

import { Trash2 } from "lucide-react";
import { CommentText, MentionBox, useBillComments, when } from "@/app/Components/useBillComments";
import { Button, Card, CardTitle, Textarea } from "./ui";

export default function BillComments({ billId }) {
  const { at, data, error, retry, list, text, setText, pick, busy, add, remove } = useBillComments(billId);
  if (error && !data && /not found/i.test(error.message)) return null; // not one of the rep's bills
  return (
    <Card id="comments" className="scroll-mt-20">
      <CardTitle>Comments{list.length > 0 && ` (${list.length})`}</CardTitle>
      <div className="space-y-3 p-4 text-sm">
        <p className="text-xs text-sp-muted">Only your team sees these. The customer never does.</p>
        {error && !data ? (
          <p className="text-sp-muted">
            The comments couldn&apos;t be loaded. <button type="button" className="font-medium text-sp-info underline" onClick={retry}>Try again</button>
          </p>
        ) : !data ? (
          <div className="h-16 animate-pulse rounded-xl bg-sp-bg" aria-label="Loading comments" />
        ) : list.length === 0 ? (
          <p className="text-sp-muted">No comments yet.</p>
        ) : (
          <ul className="divide-y divide-sp-line rounded-xl border border-sp-line">
            {list.map((c, i) => (
              <li key={c.id || i} className="p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs text-sp-muted">
                    <span className="font-semibold text-sp-ink">{c.mine ? "You" : c.by}</span>
                    {when(c.at) && ` · ${when(c.at)}`}
                  </p>
                  {c.canRemove && (
                    <button type="button" className="-m-2 rounded-lg p-2 text-sp-muted hover:text-sp-bad disabled:opacity-50" disabled={Boolean(busy)} onClick={() => remove(c)} aria-label="Remove this comment">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="mt-0.5 whitespace-pre-line wrap-break-word"><CommentText comment={c} className="font-semibold text-sp-info" /></p>
              </li>
            ))}
          </ul>
        )}
        {data && data.left > 0 && (
          <form onSubmit={add} className="space-y-2">
            <MentionBox
              as={Textarea} at={at} value={text} onChange={setText} onPick={pick}
              listClass="overflow-hidden rounded-xl border border-sp-line bg-sp-surface" activeClass="bg-sp-bg" mutedClass="text-sp-muted"
            />
            <Button type="submit" size="sm" busy={busy === "add"} disabled={Boolean(busy) || !text.trim()}>Add comment</Button>
          </form>
        )}
      </div>
    </Card>
  );
}
