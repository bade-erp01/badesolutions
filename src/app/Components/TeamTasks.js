"use client";

// Team tasks (backend lib/teamTasks.js), shared by the HR dashboard and the Tasks page.
//   GET    /api/tasks?scope=mine|team&status=open|done|cancelled|all
//   POST   /api/tasks                 HR / admins: { title, notes, assigneeId, dueDate, priority }
//   PATCH  /api/tasks/:id/status      { status, note }  the person it's assigned to, or HR
//   PATCH  /api/tasks/:id             HR: { title, notes, dueDate, priority, assigneeId }
//   DELETE /api/tasks/:id             HR (who assigned it) or an admin
// Each task carries what the signed-in user may do with it (canMove, canEdit).

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, CircleDot, Loader2, Pencil, PlayCircle, RotateCcw, Trash2, XCircle } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorMessage, SuccessToast } from "../../../Functions/Mics";

export const STATUS_LABEL = { open: "To do", in_progress: "In progress", done: "Done", cancelled: "Cancelled" };
const STATUS_STYLE = {
  open: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  in_progress: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};
const MOVE = {
  in_progress: { label: "Start", icon: PlayCircle },
  done: { label: "Mark done", icon: CheckCircle2 },
  open: { label: "Back to to-do", icon: RotateCcw },
  cancelled: { label: "Cancel task", icon: XCircle },
};
const PRIORITY_STYLE = { high: "border-rose-300 text-rose-700", normal: "border-slate-300 text-slate-600", low: "border-slate-200 text-slate-400" };
const idem = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
const fmt = (d) => (d ? new Date(`${d}T12:00:00+01:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");

/** The form HR uses to assign a task (also used to edit one). */
export function TaskForm({ people = [], initial, onSaved, submitLabel = "Assign task" }) {
  const [form, setForm] = useState(() => ({ title: "", notes: "", assigneeId: "", dueDate: "", priority: "normal", ...(initial || {}) }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.assigneeId) return;
    setBusy(true);
    const body = { title: form.title.trim(), notes: form.notes.trim(), assigneeId: form.assigneeId, dueDate: form.dueDate || null, priority: form.priority };
    const r = initial?._id ? await api.patch(`/api/tasks/${initial._id}`, body) : await api.post("/api/tasks", body, { headers: { "Idempotency-Key": idem() } });
    setBusy(false);
    if (!r.ok) return ErrorMessage(r.error || r.data?.error || "The task couldn't be saved");
    SuccessToast(initial?._id ? "Task updated" : "Task assigned");
    if (!initial?._id) setForm({ title: "", notes: "", assigneeId: "", dueDate: "", priority: "normal" });
    onSaved && onSaved(r.data);
  };
  return (
    <form className="space-y-3" onSubmit={submit}>
      <label className="block space-y-1 text-sm font-medium">
        Task
        <Input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={160} required placeholder="e.g. Submit the weekly sales report" />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        Assign to
        <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.assigneeId} onChange={(e) => set("assigneeId", e.target.value)} required>
          <option value="">{people.length ? "Choose a member of staff" : "No active staff"}</option>
          {people.map((p) => (
            <option key={p._id} value={p._id}>
              {[p.firstName, p.lastName].filter(Boolean).join(" ")}{p.department ? ` · ${p.department}` : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm font-medium">
          Due
          <Input type="date" value={form.dueDate || ""} onChange={(e) => set("dueDate", e.target.value)} />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          Priority
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.priority} onChange={(e) => set("priority", e.target.value)}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>
      </div>
      <label className="block space-y-1 text-sm font-medium">
        Notes <span className="font-normal text-muted-foreground">(optional)</span>
        <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} rows={3} placeholder="What's expected, links, context" />
      </label>
      <Button type="submit" className="w-full" disabled={busy || !people.length}>
        {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}

/** One task, with the actions the signed-in user may take. */
export function TaskRow({ task, people, onChanged, showAssignee = true }) {
  const [busy, setBusy] = useState("");
  const [moveTo, setMoveTo] = useState(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);

  const move = async () => {
    setBusy(moveTo);
    const r = await api.patch(`/api/tasks/${task._id}/status`, { status: moveTo, note: note.trim() });
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || r.data?.error || "The task couldn't be updated");
    SuccessToast(`Task: ${STATUS_LABEL[moveTo].toLowerCase()}`);
    setMoveTo(null);
    setNote("");
    onChanged && onChanged();
  };
  const remove = async () => {
    setBusy("delete");
    const r = await api.del(`/api/tasks/${task._id}`);
    setBusy("");
    if (!r.ok) return ErrorMessage(r.error || r.data?.error || "The task couldn't be deleted");
    SuccessToast("Task deleted");
    onChanged && onChanged();
  };

  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="break-words text-sm font-semibold">{task.title}</p>
          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[task.status]}`}>{STATUS_LABEL[task.status]}</span>
          {task.priority !== "normal" && <Badge variant="outline" className={`text-[11px] ${PRIORITY_STYLE[task.priority]}`}>{task.priority === "high" ? "High priority" : "Low priority"}</Badge>}
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {showAssignee && <span>{task.assignee?.name}</span>}
          {task.dueDate && (
            <span className={`inline-flex items-center gap-1 ${task.overdue ? "font-medium text-rose-600" : ""}`}>
              <CalendarClock className="h-3 w-3" /> {task.overdue ? "Overdue · " : "Due "}{fmt(task.dueDate)}
            </span>
          )}
          <span>from {task.createdBy?.name}</span>
        </p>
        {task.notes && <p className="whitespace-pre-line text-xs text-muted-foreground">{task.notes}</p>}
        {task.updates?.length > 1 && task.updates.at(-1)?.note && task.updates.at(-1).note !== "Assigned" && (
          <p className="text-xs italic text-muted-foreground">“{task.updates.at(-1).note}” · {task.updates.at(-1).by?.name}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-1.5">
        {(task.canMove || []).map((s) => {
          const M = MOVE[s];
          return (
            <Button key={s} size="sm" variant={s === "done" ? "default" : "outline"} className="h-8 gap-1" disabled={Boolean(busy)} onClick={() => setMoveTo(s)}>
              <M.icon className="h-3.5 w-3.5" /> {M.label}
            </Button>
          );
        })}
        {task.canEdit && (
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(true)} aria-label="Edit task"><Pencil className="h-3.5 w-3.5" /></Button>
        )}
        {task.canEdit !== undefined && people && (
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={remove} disabled={Boolean(busy)} aria-label="Delete task">
            {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>

      <Dialog open={Boolean(moveTo)} onOpenChange={(o) => !o && setMoveTo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{moveTo && MOVE[moveTo].label}: {task.title}</DialogTitle>
            <DialogDescription>Add a note if it helps (optional). {task.createdBy?.name} is told.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder="e.g. Sent to the client this morning" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveTo(null)} disabled={Boolean(busy)}>Back</Button>
            <Button onClick={move} disabled={Boolean(busy)}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
            <DialogDescription>Changing who it&apos;s for tells the new person.</DialogDescription>
          </DialogHeader>
          <TaskForm
            people={people || []}
            initial={{ _id: task._id, title: task.title, notes: task.notes, assigneeId: task.assignee?.id, dueDate: task.dueDate || "", priority: task.priority }}
            submitLabel="Save changes"
            onSaved={() => { setEditing(false); onChanged && onChanged(); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A list of tasks with a status filter. scope "mine" or "team" (HR). */
export function TaskList({ scope = "mine", people, refreshKey = 0, onChanged, limit, emptyText }) {
  const [status, setStatus] = useState("open");
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await api.get(`/api/tasks?scope=${scope}&status=${status}`);
    if (r.ok) { setTasks(r.data?.tasks || []); setError(""); }
    else setError(r.error || r.data?.error || "Could not load the tasks");
  }, [scope, status]);
  useEffect(() => { load(); }, [load, refreshKey]);
  const changed = () => { load(); onChanged && onChanged(); };
  const shown = limit ? (tasks || []).slice(0, limit) : tasks || [];
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1">
        {[["open", "Open"], ["done", "Done"], ["cancelled", "Cancelled"], ["all", "All"]].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setStatus(v)} className={`rounded-full px-3 py-1 text-xs ${status === v ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{l}</button>
        ))}
      </div>
      {error && <p className="py-4 text-sm text-rose-600">{error}</p>}
      {!tasks && !error && <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading tasks…</div>}
      {tasks && shown.length === 0 && (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><CircleDot className="h-4 w-4" /> {emptyText || (status === "open" ? "Nothing open." : "No tasks here.")}</p>
      )}
      <div className="divide-y">
        {shown.map((t) => (
          <TaskRow key={t._id} task={t} people={scope === "team" ? people : null} showAssignee={scope === "team"} onChanged={changed} />
        ))}
      </div>
      {limit && tasks && tasks.length > limit && <p className="pt-2 text-xs text-muted-foreground">{tasks.length - limit} more on the Tasks page.</p>}
    </div>
  );
}
