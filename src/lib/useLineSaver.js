"use client";

// Background saves for the lines of a document page (purchase order, transfer, purchase request),
// the same way the sales draft page saves (owner, 23 Dec 2026):
//   - a change shows at once and is saved ~0.4 s after the last change; quick changes to one line go
//     in one request; a spinner shows on that line until it is saved
//   - every save and product add runs one after another, so two never clash
//   - the line's total and the grand total come from the server's answer
//   - a refused change puts the box back to the saved value and says why (toast)
//   - while anything is saving, `busy` is true: pages switch their action buttons off with it, and the
//     browser asks before leaving the page
//
//   const lines = useLineSaver({ doc, setDoc, fields: { Qty: "Qty", Pcs: "pcs" }, save, numbers: ["Qty", "Pcs"] });
//   lines.change(lineId, "Qty", 3)               // from an input's onBlur
//   lines.add({ label: "Test Juice", code, request: async () => newLine })
//   lines.savingLines.has(String(line._id)), lines.adding, lines.busy
//
// `save(lineId, changes)` calls the page's line route and returns its answer
// ({ line: { …fields, total }, grandTotal }); it throws an Error with the server's message on failure.

import { useEffect, useRef, useState } from "react";
import { toastError } from "@/lib/feedback";

const DELAY = 400;

export default function useLineSaver({ doc, setDoc, fields, save, numbers = [] }) {
  const [savingLines, setSavingLines] = useState(() => new Set());
  const [adding, setAdding] = useState([]);
  const busy = savingLines.size > 0 || adding.length > 0;

  const docRef = useRef(doc);
  docRef.current = doc;
  const pendingRef = useRef(new Map()); // lineId → { field: value }
  const savedRef = useRef(new Map()); // lineId → the line's last saved values (by line field)
  const chainRef = useRef(Promise.resolve());
  const timerRef = useRef(null);
  const addingRef = useRef(new Set()); // product codes on their way

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (!busy) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const same = (field, a, b) =>
    numbers.includes(field) ? (Number(a) || 0) === (Number(b) || 0) : String(a ?? "") === String(b ?? "");
  const valuesOf = (line) => Object.fromEntries(Object.values(fields).map((f) => [f, line[f]]));
  const setSaving = (key, on) =>
    setSavingLines((prev) => {
      if (on === prev.has(key)) return prev;
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const patchLine = (key, values) =>
    setDoc((prev) => ({
      ...prev,
      orders: (prev.orders || []).map((o) => (String(o._id) === key ? { ...o, ...values } : o)),
    }));
  const enqueue = (task) => {
    chainRef.current = chainRef.current.then(task).catch(() => {});
    return chainRef.current;
  };

  const saveOne = async (key, changes) => {
    try {
      const data = (await save(key, changes)) || {};
      const line = data.line || {};
      savedRef.current.set(key, valuesOf(line));
      // a change made while this one was on its way keeps what was typed (it is saved next)
      const newer = pendingRef.current.get(key) || {};
      const fromServer = { total: line.total };
      for (const [field, lineField] of Object.entries(fields)) {
        if (newer[field] === undefined && line[lineField] !== undefined) fromServer[lineField] = line[lineField];
      }
      setDoc((prev) => ({
        ...prev,
        ...(data.grandTotal !== undefined ? { grandTotal: data.grandTotal } : {}),
        orders: (prev.orders || []).map((o) => (String(o._id) === key ? { ...o, ...fromServer } : o)),
      }));
    } catch (err) {
      const saved = savedRef.current.get(key);
      const newer = pendingRef.current.get(key) || {};
      if (saved) {
        const back = {};
        for (const field of Object.keys(changes)) {
          if (newer[field] === undefined) back[fields[field]] = saved[fields[field]];
        }
        patchLine(key, back);
      }
      toastError(err?.message || "The change could not be saved.");
    }
  };

  const flush = async () => {
    const batch = [...pendingRef.current.entries()];
    pendingRef.current.clear();
    for (const [key, changes] of batch) {
      await saveOne(key, changes);
      if (!pendingRef.current.has(key)) setSaving(key, false);
    }
  };

  /** A line's field changed (value already checked by the page). */
  const change = (lineId, field, value) => {
    const lineField = fields[field];
    if (!lineField) return;
    const key = String(lineId);
    const line = (docRef.current?.orders || []).find((o) => String(o._id) === key);
    if (!line) return;
    const waiting = pendingRef.current.get(key);
    if (same(field, line[lineField], value) && waiting?.[field] === undefined) return; // nothing changed
    if (!savedRef.current.has(key)) savedRef.current.set(key, valuesOf(line));
    pendingRef.current.set(key, { ...(waiting || {}), [field]: value });
    patchLine(key, { [lineField]: value }); // shows at once
    setSaving(key, true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      enqueue(flush);
    }, DELAY);
  };

  /** Adds a product: an "Adding …" row until `request()` answers with the new line. */
  const add = ({ code, label, request }) => {
    const c = String(code || "");
    if (c && addingRef.current.has(c)) return; // the same product picked again while on its way
    if (c) addingRef.current.add(c);
    const key = `${c}-${Date.now()}`;
    setAdding((prev) => [...prev, { key, code: c, name: label || c }]);
    enqueue(async () => {
      try {
        const line = await request();
        if (line) setDoc((prev) => ({ ...prev, orders: [...(prev.orders || []), line] }));
      } catch (err) {
        toastError(err?.message || "The product could not be added.");
      } finally {
        addingRef.current.delete(c);
        setAdding((prev) => prev.filter((a) => a.key !== key));
      }
    });
  };

  return { change, add, enqueue, savingLines, adding, busy };
}
