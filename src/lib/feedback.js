"use client";

// Messages and pop-ups for the whole app (they replaced SweetAlert in December 2026):
//
//   toastSuccess("Saved")              a message in the corner (Sonner)
//   toastError(err)                    the same, red; takes a string or an Error
//   wait("Saving…") / closeWait()      a "please wait" screen that blocks clicks
//   await confirm({ title, text })     Yes / No  → true | false
//   await notice({ title, text })      something to read, one Close button
//   await askFor({ title, fields })    a small form → { name: value, … } | null
//   await htmlDialog({ title, html })  a pop-up drawn from an HTML string (the report viewers)
//   closeDialogs() / closeAll()        close what is open from outside it
//
// Every pop-up also takes `content` (anything React can draw: JSX), `icon` ("warning" | "error" |
// "success" | "info" | "question") and `width` (a CSS width, for wide pop-ups).
//
// They can be called from anywhere (event handlers, helpers), not only from components:
// <FeedbackHost /> in the root layout (src/app/Components/FeedbackHost.js) draws them.

import { toast } from "sonner";

export const TOASTER_ID = "feedback";

// ── store ─────────────────────────────────────
let state = { wait: null, dialogs: [] };
const listeners = new Set();
let scheduled = false;

// Listeners hear about a change just after the current code finishes: some pages close the
// "please wait" screen while they render, and React refuses updates in the middle of a render.
function emit() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    listeners.forEach((l) => l());
  });
}
function set(next) {
  state = { ...state, ...next };
  emit();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const getSnapshot = () => state;
const EMPTY = { wait: null, dialogs: [] };
export const getServerSnapshot = () => EMPTY;

// ── text ──────────────────────────────────────
/** What to show for anything a caller hands over: a string, an Error, a reply with .error … */
export function messageOf(value, fallback = "") {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message || fallback;
  if (typeof value === "object") {
    const text = value.message || value.error;
    return typeof text === "string" && text ? text : fallback;
  }
  return String(value);
}

// ── toasts ────────────────────────────────────
export function toastSuccess(message, opts = {}) {
  closeWait();
  return toast.success(messageOf(message, "Done"), { toasterId: TOASTER_ID, ...opts });
}

/** toastError("Could not save") · toastError(error) · toastError("Upload failed:", error) */
export function toastError(message, detail, opts = {}) {
  closeWait();
  const main = messageOf(message, "Something went wrong");
  const more = messageOf(detail);
  return toast.error(more && more !== main ? `${main} ${more}` : main, { toasterId: TOASTER_ID, ...opts });
}

export function toastInfo(message, opts = {}) {
  return toast(messageOf(message), { toasterId: TOASTER_ID, ...opts });
}

// ── please wait ───────────────────────────────
/** A screen that blocks clicks until closeWait(), a toast from this file, or a dialog. */
export function wait(text = "") {
  set({ wait: { text: messageOf(text, "Please wait…") } });
}
export function closeWait() {
  if (state.wait) set({ wait: null });
}

// ── dialogs ───────────────────────────────────
let nextId = 1;
function open(dialog) {
  closeWait();
  return new Promise((resolve) => {
    set({ dialogs: [...state.dialogs, { ...dialog, id: nextId++, resolve }] });
  });
}
/**
 * Called by the host when a dialog is answered or dismissed. The caller gets its answer at once;
 * the pop-up leaves the screen a moment later, after the click that answered it has finished.
 * (A pop-up under ours, e.g. a side menu or a page's own dialog, decides during that same click
 * whether the press was "outside" it. If ours were already gone, it would close as well.)
 */
export function settle(id, value) {
  const dialog = state.dialogs.find((d) => d.id === id);
  if (!dialog || dialog.settled) return; // a second click on the same button answers nothing
  dialog.settled = true;
  dialog.resolve(value);
  setTimeout(() => set({ dialogs: state.dialogs.filter((d) => d.id !== id) }), 0);
}

/** Closes every open pop-up as if it was dismissed (false / null / not confirmed). */
export function closeDialogs() {
  const open = state.dialogs;
  if (!open.length) return;
  set({ dialogs: [] });
  open.forEach((d) => { if (!d.settled) { d.settled = true; d.resolve(DISMISSED[d.kind]); } });
}
const DISMISSED = { confirm: false, notice: undefined, form: null, html: { isConfirmed: false, isDismissed: true, value: undefined } };

/** The "please wait" screen and every pop-up. */
export function closeAll() {
  closeWait();
  closeDialogs();
}

/**
 * Yes / No. Resolves true only when the confirm button is pressed.
 * { title, text, content, icon, confirmText = "Yes", cancelText = "Cancel", danger = false }
 */
export function confirm(options = {}) {
  return open({ kind: "confirm", ...options });
}

/**
 * Something to read.
 * { title, text, content, icon, image, note, closeText = "Close", width, autoClose (ms) }
 */
export function notice(options = {}) {
  return open({ kind: "notice", ...options });
}

/**
 * A small form. Resolves the values by field name, or null when cancelled.
 * { title, text, content, icon, confirmText = "Continue", cancelText = "Cancel", danger, width,
 *   fields: [{ name, label, type = "text" | "password" | "email" | "number" | "date" | "time" |
 *              "textarea" | "select" | "checkbox" | "file", placeholder, value, required,
 *              options: [{ value, label }], hint, maxLength, min, max, step,
 *              accept, multiple (file: the value is an array of File),
 *              trim: false (text is trimmed unless this is set; a password never is) }],
 *   validate(values) → "what is wrong" | undefined   (may be async) }
 */
export function askFor(options = {}) {
  return open({ kind: "form", ...options });
}

/**
 * A pop-up whose body is an HTML string, for the report viewers that build their tables as
 * text and wire them up by hand. THE CALLER ESCAPES every value it puts in the HTML
 * (escapeHtml), exactly as it had to for SweetAlert.
 *
 * { title, html, width, confirmText = "OK", cancelText = "Cancel", showConfirm = true,
 *   showCancel = false, showClose = true, dismissable = true, danger,
 *   onOpen(root, { close, showError })     after it is drawn; root is the element holding the HTML
 *   preConfirm(root, { showError }) → value | false   false keeps it open (say why with showError)
 *   onClose() }
 * Resolves { isConfirmed, isDismissed, value }. CSS written for the HTML can target `.feedback-html`.
 */
export function htmlDialog(options = {}) {
  return open({ kind: "html", ...options });
}
