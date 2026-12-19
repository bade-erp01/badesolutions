"use client";

// Turns on the `v5:` classes (globals.css) for everything inside, and for pop-ups, which React puts
// straight under <body>.

import { useEffect } from "react";

export default function V5Scope({ children }) {
  useEffect(() => {
    document.body.dataset.erp = "5";
    return () => {
      delete document.body.dataset.erp;
    };
  }, []);
  return (
    <div data-erp="5" className="contents">
      {children}
    </div>
  );
}
