"use client";

import { useState } from "react";

// A code sample with a Copy button. The page itself is server-rendered; only this is client-side.
export default function CodeBlock({ code, title }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the text can still be selected */
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2 text-xs text-zinc-400">
        <span className="font-mono">{title || "JavaScript"}</span>
        <button
          type="button"
          onClick={copy}
          className="rounded px-2 py-0.5 hover:bg-zinc-800 hover:text-white"
          aria-label={`Copy ${title || "code"}`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}
