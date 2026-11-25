"use client";

// Tasks: everyone sees the tasks assigned to them and moves them along (start, done, reopen, with a
// note); HR managers and admins also see the whole team's tasks and assign new ones.
// Backend: lib/teamTasks.js (/api/tasks). Notifications link here (?task=<id>).

import { useEffect, useState } from "react";
import { ClipboardList, UserPlus } from "lucide-react";
import api from "@/lib/api";
import { useUser } from "@/components/UserProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskForm, TaskList } from "@/app/Components/TeamTasks";

export default function TasksPage() {
  // useUser() is { user: <the session: { user, business }> }
  const { user: session } = useUser() || {};
  const me = session?.user || {};
  const hr = me.isHRM === true || me.isAdmin === true;
  const [view, setView] = useState("mine");
  const [people, setPeople] = useState([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!hr) return;
    api.get("/api/HRM/dashboard").then((r) => r.ok && setPeople(r.data?.data?.activeUsers || []));
  }, [hr]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><ClipboardList className="h-6 w-6" /> Tasks</h1>
          <p className="text-sm text-muted-foreground">{hr ? "Your tasks and the team's. Assign new ones on the right." : "The tasks assigned to you. Start them, finish them, add a note."}</p>
        </div>
        {hr && (
          <div className="inline-flex rounded-md bg-muted p-1 text-sm">
            {[["mine", "My tasks"], ["team", "Team"]].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setView(v)} className={`rounded px-3 py-1.5 ${view === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{l}</button>
            ))}
          </div>
        )}
      </div>

      <div className={`grid gap-6 ${hr && view === "team" ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.9fr)]" : ""}`}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{view === "team" ? "The team's tasks" : "My tasks"}</CardTitle>
            <CardDescription>Overdue first, then by due date.</CardDescription>
          </CardHeader>
          <CardContent>
            <TaskList key={view} scope={view} people={people} refreshKey={refresh} emptyText={view === "mine" ? "No open tasks for you. Nice." : "No open team tasks."} />
          </CardContent>
        </Card>
        {hr && view === "team" && (
          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><UserPlus className="h-4 w-4" /> Assign a task</CardTitle>
              <CardDescription>The person is told straight away.</CardDescription>
            </CardHeader>
            <CardContent>
              <TaskForm people={people} onSaved={() => setRefresh((n) => n + 1)} />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
