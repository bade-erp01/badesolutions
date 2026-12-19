"use client";

// Lead pipeline board (backend lib/crm/pipeline.js): Lead → Contacted → Qualified → Customer.
// Cards are dragged between columns (mouse, touch or keyboard); a move shows at once and is put
// back if the server refuses it (e.g. a customer who has already been billed can't go back to a
// lead stage). A lead's first invoice, POS sale, payment or debit/credit note moves it to
// Customer by itself. Admins can rename the stages (only the names shown change). Leads that won't buy are marked lost (with a reason) and can be reopened.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Loader2, Phone, Search, UserRound, XCircle, RotateCcw, GripVertical, Pencil } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Encrypt, ErrorMessage, SuccessToast } from "../../../../../../Functions/Mics";

const STAGES = ["Lead", "Contacted", "Qualified", "Customer"];
const OWN_NAMES = Object.fromEntries(STAGES.map((s) => [s, s]));
const STAGE_STYLE = {
  Lead: "border-t-slate-400",
  Contacted: "border-t-sky-500",
  Qualified: "border-t-amber-500",
  Customer: "border-t-emerald-500",
};
const naira = (n) => `₦${(Number(n) || 0).toLocaleString("en-NG")}`;
const repName = (p) => (p && typeof p === "object" ? [p.firstName, p.lastName].filter(Boolean).join(" ") : "");

export default function PipelineBoard({ users = [], user }) {
  const params = useParams();
  const [columns, setColumns] = useState(null);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [rep, setRep] = useState("all");
  const [showLost, setShowLost] = useState(false);
  const [dragging, setDragging] = useState(null);
  const [loadingMore, setLoadingMore] = useState("");
  const [lostFor, setLostFor] = useState(null);
  const [names, setNames] = useState(OWN_NAMES); // what the business calls the stages
  const [canRename, setCanRename] = useState(false);
  const [renaming, setRenaming] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (rep !== "all") p.set("rep", rep);
    return p;
  }, [query, rep]);

  const load = useCallback(async () => {
    const p = new URLSearchParams(qs);
    if (showLost) p.set("lost", "1");
    const r = await api.get(`/api/crm/pipeline?${p.toString()}`);
    if (!r.ok) {
      ErrorMessage(r.error || "Could not load the pipeline");
      return;
    }
    setColumns(r.data.columns);
    setNames({ ...OWN_NAMES, ...r.data.names });
    setCanRename(r.data.canRename === true);
  }, [qs, showLost]);

  useEffect(() => {
    load();
  }, [load]);

  // search after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const findCard = (id) => {
    for (const s of STAGES) {
      const c = columns?.[s]?.cards.find((x) => String(x._id) === String(id));
      if (c) return { card: c, stage: s };
    }
    return null;
  };

  const moveLocally = (cols, id, from, to) => {
    const card = cols[from].cards.find((x) => String(x._id) === String(id));
    return {
      ...cols,
      [from]: { ...cols[from], cards: cols[from].cards.filter((x) => String(x._id) !== String(id)), count: (cols[from].count || 1) - 1 },
      [to]: { ...cols[to], cards: [{ ...card, stage: to }, ...cols[to].cards], count: (cols[to].count || 0) + 1 },
    };
  };

  const onDragEnd = async ({ active, over }) => {
    setDragging(null);
    if (!over || !columns) return;
    const found = findCard(active.id);
    const to = String(over.id);
    if (!found || found.stage === to || !STAGES.includes(to)) return;
    const before = columns;
    setColumns(moveLocally(columns, active.id, found.stage, to));
    const r = await api.patch(`/api/crm/pipeline/customer/${active.id}/stage`, { stage: to });
    if (!r.ok) {
      setColumns(before);
      ErrorMessage(r.error || "The card could not be moved");
    }
  };

  const loadMore = async (stage) => {
    const col = columns[stage];
    const last = col.cards[col.cards.length - 1];
    if (!last) return;
    setLoadingMore(stage);
    const p = new URLSearchParams(qs);
    p.set("before", last._id);
    const r = await api.get(`/api/crm/pipeline/${stage}?${p.toString()}`);
    setLoadingMore("");
    if (!r.ok) return ErrorMessage(r.error || "Could not load more");
    setColumns((cols) => ({ ...cols, [stage]: { ...cols[stage], cards: [...cols[stage].cards, ...r.data.cards], more: r.data.more } }));
  };

  const reopen = async (card) => {
    const r = await api.patch(`/api/crm/pipeline/customer/${card._id}/lost`, { reopen: true });
    if (!r.ok) return ErrorMessage(r.error || "Could not reopen");
    SuccessToast(`${card.Username} is back on the board`);
    load();
  };

  const customerHref = (id) => `/${params.auth}/V4/${params.Module}/${params.Module}/${Encrypt(id)}`;
  const dragCard = dragging ? findCard(dragging)?.card : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email, code" className="pl-8" />
        </div>
        <Select value={rep} onValueChange={setRep}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="All sales people" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sales people</SelectItem>
            {users.map((u) => (
              <SelectItem key={u._id} value={u._id}>
                {u.firstName} {u.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant={showLost ? "default" : "outline"} size="sm" onClick={() => setShowLost((v) => !v)}>
          <XCircle className="mr-1 h-4 w-4" />
          {showLost ? "Back to the board" : "Lost leads"}
        </Button>
        {canRename && !showLost && (
          <Button variant="outline" size="sm" onClick={() => setRenaming(true)}>
            <Pencil className="mr-1 h-4 w-4" />
            Rename stages
          </Button>
        )}
      </div>

      {!columns ? (
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : showLost ? (
        <LostList columns={columns} names={names} onReopen={reopen} href={customerHref} />
      ) : (
        <DndContext sensors={sensors} onDragStart={({ active }) => setDragging(active.id)} onDragCancel={() => setDragging(null)} onDragEnd={onDragEnd}>
          <div className="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-3 overflow-x-auto pb-2">
            {STAGES.map((stage) => (
              <Column
                key={stage}
                stage={stage}
                name={names[stage]}
                col={columns[stage]}
                onMore={() => loadMore(stage)}
                loadingMore={loadingMore === stage}
                href={customerHref}
                onLost={(card) => setLostFor(card)}
              />
            ))}
          </div>
          <DragOverlay>{dragCard ? <Card card={dragCard} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      <RenameDialog
        open={renaming}
        names={names}
        onClose={() => setRenaming(false)}
        onDone={(saved) => {
          setNames(saved);
          setRenaming(false);
        }}
      />
      <LostDialog
        card={lostFor}
        onClose={() => setLostFor(null)}
        onDone={() => {
          setLostFor(null);
          load();
        }}
      />
    </div>
  );
}

function Column({ stage, name, col, onMore, loadingMore, href, onLost }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const cards = col?.cards || [];
  return (
    <section
      ref={setNodeRef}
      aria-label={`${name} column`}
      className={cn("flex min-h-[60vh] flex-col rounded-lg border border-t-4 bg-muted/30 p-2 transition-colors", STAGE_STYLE[stage], isOver && "bg-primary/5 ring-2 ring-primary/40")}
    >
      <header className="mb-2 flex items-center justify-between px-1">
        <h3 className="truncate text-sm font-semibold">{name}</h3>
        <Badge variant="secondary">{col?.count ?? cards.length}</Badge>
      </header>
      <div className="flex flex-1 flex-col gap-2">
        {cards.length === 0 && <p className="px-1 py-6 text-center text-xs text-muted-foreground">Drop a card here</p>}
        {cards.map((c) => (
          <DraggableCard key={c._id} card={c} href={href} onLost={onLost} />
        ))}
        {col?.more && (
          <Button variant="ghost" size="sm" onClick={onMore} disabled={loadingMore}>
            {loadingMore && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Load more
          </Button>
        )}
      </div>
    </section>
  );
}

function DraggableCard({ card, href, onLost }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: String(card._id) });
  return (
    <div ref={setNodeRef} className={cn(isDragging && "opacity-40")}>
      <Card card={card} href={href} onLost={onLost} handle={{ ...attributes, ...listeners }} />
    </div>
  );
}

function Card({ card, href, onLost, handle, overlay }) {
  const isCustomer = card.stage === "Customer";
  return (
    <article className={cn("rounded-md border bg-background p-3 text-sm shadow-sm", overlay && "rotate-2 shadow-lg")}>
      <div className="flex items-start gap-2">
        <button type="button" aria-label={`Move ${card.Username}`} className="mt-0.5 cursor-grab touch-none text-muted-foreground active:cursor-grabbing" {...(handle || {})}>
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          {href ? (
            <Link href={href(card._id)} className="block truncate font-medium hover:underline">
              {card.Username}
            </Link>
          ) : (
            <p className="truncate font-medium">{card.Username}</p>
          )}
          <p className="text-xs text-muted-foreground">{card.CustomerCode}</p>
          {card.phone && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" />
              {card.phone}
            </p>
          )}
          {repName(card.salesPerson) && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <UserRound className="h-3 w-3" />
              {repName(card.salesPerson)}
            </p>
          )}
          {isCustomer && Number(card.Debt) !== 0 && <p className="mt-1 text-xs">Balance {naira(card.Debt)}</p>}
        </div>
        {!isCustomer && onLost && (
          <button type="button" onClick={() => onLost(card)} className="text-xs text-muted-foreground hover:text-red-600" title="Mark as lost">
            <XCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </article>
  );
}

function LostList({ columns, names, onReopen, href }) {
  const all = STAGES.flatMap((s) => (columns[s]?.cards || []).map((c) => ({ ...c, stage: s })));
  if (!all.length) return <p className="py-12 text-center text-sm text-muted-foreground">No lost leads.</p>;
  return (
    <div className="divide-y rounded-lg border">
      {all.map((c) => (
        <div key={c._id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
          <div className="min-w-0">
            <Link href={href(c._id)} className="font-medium hover:underline">
              {c.Username}
            </Link>
            <p className="text-xs text-muted-foreground">
              Lost at {names[c.stage]} · {c.lost?.reason} {c.lost?.by ? `· by ${c.lost.by}` : ""}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => onReopen(c)}>
            <RotateCcw className="mr-1 h-4 w-4" />
            Reopen
          </Button>
        </div>
      ))}
    </div>
  );
}

// the business's own names for the stages; an empty box goes back to the usual name
function RenameDialog({ open, names, onClose, onDone }) {
  const [form, setForm] = useState(names);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setForm(names);
  }, [open, names]);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api.put("/api/crm/pipeline/stage-names", form);
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not rename the stages");
    SuccessToast("Stages renamed");
    onDone(r.data.names);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Rename stages</DialogTitle>
          </DialogHeader>
          {STAGES.map((s, i) => (
            <label key={s} className="block space-y-1 text-sm">
              <span>
                Stage {i + 1}
                {s === "Customer" && <span className="text-muted-foreground"> (cards move here by themselves after a first sale)</span>}
              </span>
              <Input name={s} value={form[s]} placeholder={s} maxLength={30} onChange={(e) => setForm({ ...form, [s]: e.target.value })} />
            </label>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LostDialog({ card, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setReason(""), [card]);
  const save = async () => {
    setBusy(true);
    const r = await api.patch(`/api/crm/pipeline/customer/${card._id}/lost`, { reason });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || "Could not mark the lead as lost");
    SuccessToast(`${card.Username} marked as lost`);
    onDone();
  };
  return (
    <Dialog open={Boolean(card)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark {card?.Username} as lost</DialogTitle>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why? (e.g. wrong number, chose a competitor, not interested)" maxLength={300} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !reason.trim()}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Mark as lost
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
