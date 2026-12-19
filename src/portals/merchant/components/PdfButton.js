"use client";

import { useState } from "react";
import { Download } from "lucide-react";

// "Download PDF" button: runs `make` (fetch + build the PDF), shows progress and errors.
export default function PdfButton({ make, label = "Download PDF", className = "" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      await make();
    } catch (e) {
      setError(e?.message || "The PDF could not be created.");
    }
    setBusy(false);
  };
  return (
    <span className={`inline-flex flex-col items-end gap-1 ${className}`}>
      <button
        onClick={run}
        disabled={busy}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-p-line bg-p-surface px-4 text-sm font-semibold text-p-ink hover:bg-p-bg disabled:opacity-50"
      >
        <Download className="h-4 w-4" /> {busy ? "Preparing…" : label}
      </button>
      {error && <span className="text-xs text-p-bad">{error}</span>}
    </span>
  );
}
