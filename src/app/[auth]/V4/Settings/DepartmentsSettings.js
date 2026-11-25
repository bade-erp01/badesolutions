"use client";

// Departments and job titles (backend lib/departments.js): admins and HR managers keep the
// business's list; a job title belongs to a department. A rename is carried to the employees who
// have it; something still on an employee can't be deleted.
//   GET /api/departments · POST /api/departments · PATCH|DELETE /api/departments/:id
//   POST /api/departments/:id/job-titles · PATCH|DELETE /api/job-titles/:id

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorMessage, SuccessToast } from "../../../../../Functions/Mics";

const key = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

/** One name that can be renamed in place and deleted. */
function NameRow({ name, count, onRename, onDelete, busy, small }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  const save = async () => {
    if (!value.trim() || value.trim() === name) return setEditing(false);
    if (await onRename(value.trim())) setEditing(false);
  };
  return (
    <div className={`flex items-center justify-between gap-2 ${small ? "py-1.5 pl-4" : "py-2"}`}>
      {editing ? (
        <div className="flex flex-1 items-center gap-2">
          <Input value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} autoFocus className="h-8" />
          <Button size="icon" variant="ghost" onClick={save} disabled={busy} aria-label="Save"><Check className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={() => { setValue(name); setEditing(false); }} aria-label="Cancel"><X className="h-4 w-4" /></Button>
        </div>
      ) : (
        <>
          <span className={small ? "text-sm" : "font-medium"}>
            {name}
            <Badge variant="secondary" className="ml-2 align-middle text-xs">{count} employee{count === 1 ? "" : "s"}</Badge>
          </span>
          <span className="flex shrink-0 gap-1">
            <Button size="icon" variant="ghost" onClick={() => setEditing(true)} disabled={busy} aria-label={`Rename ${name}`}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" onClick={onDelete} disabled={busy || count > 0} title={count > 0 ? "Still on employees: change it on them first" : undefined} aria-label={`Delete ${name}`}><Trash2 className="h-4 w-4" /></Button>
          </span>
        </>
      )}
    </div>
  );
}

export default function DepartmentsSettings() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [newDep, setNewDep] = useState("");
  const [newJob, setNewJob] = useState({}); // departmentId → name being typed

  const load = useCallback(async () => {
    const r = await api.get("/api/departments");
    if (r.ok) setData(r.data);
    else ErrorMessage(r.error || "Could not load the departments");
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, done) => {
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) throw new Error(r.error || r.data?.error || "Something went wrong");
      if (done) SuccessToast(typeof done === "function" ? done(r.data) : done);
      await load();
      return true;
    } catch (err) {
      ErrorMessage(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const moved = (d) => (d?.employeesUpdated ? ` (${d.employeesUpdated} employee${d.employeesUpdated === 1 ? "" : "s"} updated)` : "");

  const addDepartment = () => newDep.trim() && run(() => api.post("/api/departments", { name: newDep.trim() }, { headers: { "Idempotency-Key": key() } }), "Department added").then((ok) => ok && setNewDep(""));
  const addJob = (id) => (newJob[id] || "").trim() && run(() => api.post(`/api/departments/${id}/job-titles`, { name: newJob[id].trim() }, { headers: { "Idempotency-Key": key() } }), "Job title added").then((ok) => ok && setNewJob((j) => ({ ...j, [id]: "" })));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Departments &amp; job titles</CardTitle>
        <CardDescription>The lists your user pages pick from. Renaming one changes it on every employee who has it; something still on an employee can&apos;t be deleted.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="New department, e.g. Sales" value={newDep} maxLength={80} onChange={(e) => setNewDep(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addDepartment()} />
          <Button onClick={addDepartment} disabled={busy || !newDep.trim()}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Add department
          </Button>
        </div>

        {!data && <p className="text-sm text-muted-foreground">Loading…</p>}
        {data && data.departments.length === 0 && <p className="text-sm text-muted-foreground">No departments yet. Add your first one above.</p>}

        <div className="space-y-3">
          {(data?.departments || []).map((dep) => (
            <div key={dep.id} className="rounded-lg border px-3">
              <NameRow
                name={dep.name}
                count={dep.employees}
                busy={busy}
                onRename={(name) => run(() => api.patch(`/api/departments/${dep.id}`, { name }), (d) => `Department renamed${moved(d)}`)}
                onDelete={() => run(() => api.del(`/api/departments/${dep.id}`), "Department deleted")}
              />
              <div className="border-t pb-2">
                {dep.jobTitles.map((j) => (
                  <NameRow
                    key={j.id}
                    small
                    name={j.name}
                    count={j.employees}
                    busy={busy}
                    onRename={(name) => run(() => api.patch(`/api/job-titles/${j.id}`, { name }), (d) => `Job title renamed${moved(d)}`)}
                    onDelete={() => run(() => api.del(`/api/job-titles/${j.id}`), "Job title deleted")}
                  />
                ))}
                <div className="flex gap-2 pl-4 pt-2">
                  <Input className="h-8" placeholder={`New job title in ${dep.name}`} maxLength={80} value={newJob[dep.id] || ""} onChange={(e) => setNewJob((x) => ({ ...x, [dep.id]: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && addJob(dep.id)} />
                  <Button size="sm" variant="outline" onClick={() => addJob(dep.id)} disabled={busy || !(newJob[dep.id] || "").trim()}>
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
