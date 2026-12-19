"use client";

// Classic or new dashboard: each user chooses (backend lib/dashboard.js, GET/PUT /api/me/dashboard,
// saved on their account so it follows them; kept on this device too so the page opens on the
// right one at once). The classic dashboard (MainDash.js) is unchanged.

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import api from "@/lib/api";
import MainDash from "@/app/Components/MainDash";
import NewDash from "@/app/Components/NewDash";
import { ErrorMessage } from "../../../Functions/Mics";

const keyFor = (userId) => `bade.dashboard.${userId}`;

export default function DashboardVersion({ userData }) {
  const userId = userData?.user?._id;
  const [version, setVersion] = useState(null);

  useEffect(() => {
    let live = true;
    try {
      const saved = window.localStorage.getItem(keyFor(userId));
      if (saved === "classic" || saved === "new") setVersion(saved);
    } catch { /* private mode */ }
    api.get("/api/me/dashboard").then((r) => {
      if (!live) return;
      const v = r.ok && (r.data?.version === "new" || r.data?.version === "classic") ? r.data.version : null;
      if (v) {
        setVersion(v);
        try { window.localStorage.setItem(keyFor(userId), v); } catch { /* private mode */ }
      } else setVersion((cur) => cur || "classic");
    });
    return () => { live = false; };
  }, [userId]);

  const choose = async (v) => {
    if (v === version) return;
    setVersion(v);
    try { window.localStorage.setItem(keyFor(userId), v); } catch { /* private mode */ }
    const r = await api.put("/api/me/dashboard", { version: v });
    if (!r.ok) ErrorMessage(r.data?.error || "Your choice couldn't be saved on your account; it is kept on this device.");
  };

  if (!version) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border p-0.5" role="group" aria-label="Dashboard version">
          {[["classic", "Classic"], ["new", "New"]].map(([v, label]) => (
            <button key={v} type="button" onClick={() => choose(v)} aria-pressed={version === v}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition v5:max-md:min-h-11 ${version === v ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}>
              {v === "new" && <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
              {label}
              {v === "new" && <span className="rounded bg-emerald-600 px-1 text-[10px] font-semibold uppercase text-white">Beta</span>}
            </button>
          ))}
        </div>
        {version === "classic" && (
          <button type="button" onClick={() => choose("new")} className="text-left text-xs text-primary hover:underline v5:max-md:min-h-11">
            Try the new dashboard: one period for every figure, what needs attention, and faster loading
          </button>
        )}
      </div>
      {version === "new" ? <NewDash userData={userData} /> : <MainDash userData={userData} />}
    </div>
  );
}
