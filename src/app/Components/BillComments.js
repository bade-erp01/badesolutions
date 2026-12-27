"use client";

// Staff comments on one sales bill, or one vendor bill with `vendor`, in the ERP. Only staff see them;
// they are never printed, emailed or shown to the customer or vendor. Logic: useBillComments.js.

import { MessageSquare, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { CommentText, MentionBox, useBillComments, when } from "./useBillComments";

export default function BillComments({ billId, vendor = false }) {
  const { at, data, error, retry, list, text, setText, pick, busy, add, remove } = useBillComments(billId, vendor);
  return (
    <Card id="comments" className="scroll-mt-20 print:hidden">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4" /> Comments{list.length > 0 && ` (${list.length})`}
        </CardTitle>
        <p className="text-xs text-muted-foreground">{vendor ? "Only your team sees these. The vendor never does." : "Only your team sees these, including the bill's sales rep. The customer never does."}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && !data ? (
          <p className="text-sm text-muted-foreground">
            The comments couldn&apos;t be loaded. <button type="button" className="font-medium text-primary underline" onClick={retry}>Try again</button>
          </p>
        ) : !data ? (
          <div className="h-16 animate-pulse rounded-md bg-muted" aria-label="Loading comments" />
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : (
          <ul className="divide-y rounded-md border text-sm">
            {list.map((c, i) => (
              <li key={c.id || i} className="p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{c.mine ? "You" : c.by}</span>
                    {when(c.at) && ` · ${when(c.at)}`}
                  </p>
                  {c.canRemove && (
                    <Button type="button" size="icon" variant="ghost" className="-mr-1 -mt-1 h-8 w-8 shrink-0" disabled={Boolean(busy)} onClick={() => remove(c)} aria-label="Remove this comment">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <p className="whitespace-pre-line wrap-break-word"><CommentText comment={c} className="font-semibold text-sky-700 dark:text-sky-400" /></p>
              </li>
            ))}
          </ul>
        )}
        {data && data.left > 0 && (
          <form onSubmit={add} className="space-y-2">
            <MentionBox
              as={Textarea} at={at} value={text} onChange={setText} onPick={pick}
              listClass="overflow-hidden rounded-md border bg-popover text-sm shadow-sm" activeClass="bg-muted" mutedClass="text-muted-foreground"
            />
            <Button type="submit" size="sm" disabled={Boolean(busy) || !text.trim()}>{busy === "add" ? "Adding…" : "Add comment"}</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
