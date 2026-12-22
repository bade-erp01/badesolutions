"use client";

// Draws what src/lib/feedback.js asks for: the corner messages, the "please wait" screen and
// the confirm / notice / form / HTML pop-ups. Mounted once, in the root layout, so every page
// (the ERP, the Sales Portal, sign-in, the public pages) has it.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, Info, Loader2, XCircle } from "lucide-react";
import { Toaster } from "sonner";
import {
  TOASTER_ID,
  getServerSnapshot,
  getSnapshot,
  settle,
  subscribe,
} from "@/lib/feedback";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

// light or dark, as the page itself is: the ERP sets html.dark, the Sales Portal html.sp-dark
function usePageTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const read = () => setDark(html.classList.contains("dark") || html.classList.contains("sp-dark"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark ? "dark" : "light";
}

const ICONS = {
  warning: [AlertTriangle, "text-amber-500"],
  error: [XCircle, "text-destructive"],
  success: [CheckCircle2, "text-emerald-600"],
  info: [Info, "text-sky-600"],
  question: [CircleHelp, "text-muted-foreground"],
};
function TitleIcon({ icon }) {
  const found = ICONS[icon];
  if (!found) return null;
  const [Icon, color] = found;
  return <Icon className={`h-5 w-5 shrink-0 ${color}`} aria-hidden="true" />;
}

// a wide pop-up: the caller's width, never wider than the screen; tall content scrolls
const wide = (width) =>
  width
    ? { style: { width: typeof width === "number" ? `${width}px` : width, maxWidth: "calc(100vw - 1.5rem)" }, className: "sm:max-w-none" }
    : { style: undefined, className: "" };
const SCROLL = "max-h-[calc(100dvh-2rem)] overflow-y-auto";

function WaitScreen({ text }) {
  return (
    <div
      role="alertdialog"
      aria-busy="true"
      aria-live="assertive"
      aria-label={text}
      // pointer-events set here: an open dialog switches them off on the page behind it
      style={{ pointerEvents: "auto" }}
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4 animate-in fade-in-0 duration-150"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-background px-6 py-7 text-center shadow-lg">
        <Loader2 className="h-9 w-9 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground whitespace-pre-line break-words">{text}</p>
      </div>
    </div>
  );
}

function ConfirmDialog({ dialog }) {
  const { id, title, text, content, icon, width, confirmText = "Yes", cancelText = "Cancel", danger = false } = dialog;
  const w = wide(width);
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) settle(id, false); }}>
      <AlertDialogContent style={w.style} className={`${SCROLL} ${w.className}`}>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <TitleIcon icon={icon} />
            <span>{title || "Are you sure?"}</span>
          </AlertDialogTitle>
          {text ? (
            <AlertDialogDescription className="whitespace-pre-line">{text}</AlertDialogDescription>
          ) : (
            <AlertDialogDescription className="sr-only">Confirm or cancel.</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {content ? <div className="min-w-0 text-sm text-foreground">{content}</div> : null}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(id, false)}>{cancelText}</AlertDialogCancel>
          <AlertDialogAction variant={danger ? "destructive" : "default"} onClick={() => settle(id, true)}>
            {confirmText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function NoticeDialog({ dialog }) {
  const { id, title, text, content, icon, image, note, width, autoClose, closeText = "Close" } = dialog;
  const w = wide(width);
  useEffect(() => {
    if (!autoClose) return undefined;
    const timer = setTimeout(() => settle(id, undefined), autoClose);
    return () => clearTimeout(timer);
  }, [id, autoClose]);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) settle(id, undefined); }}>
      <DialogContent style={w.style} className={`${SCROLL} ${w.className}`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TitleIcon icon={icon} />
            <span>{title || "Notice"}</span>
          </DialogTitle>
          {text ? (
            <DialogDescription className="whitespace-pre-line">{text}</DialogDescription>
          ) : (
            <DialogDescription className="sr-only">Details</DialogDescription>
          )}
        </DialogHeader>
        {image ? (
          // an address the caller has already checked (safeUrl); a plain img: any host, any size
          <img src={image} alt="" className="mx-auto h-48 w-48 rounded-md object-cover" />
        ) : null}
        {content ? <div className="min-w-0 text-sm text-foreground">{content}</div> : null}
        {note ? <p className="text-sm font-semibold text-foreground">{note}</p> : null}
        <DialogFooter>
          <Button onClick={() => settle(id, undefined)}>{closeText}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const startValue = (field) => {
  if (field.type === "checkbox") return Boolean(field.value);
  if (field.type === "file") return [];
  return field.value ?? "";
};
const isEmpty = (value) => value === "" || value === false || (Array.isArray(value) && value.length === 0);

function FormDialog({ dialog }) {
  const { id, title, text, content, icon, width, fields = [], confirmText = "Continue", cancelText = "Cancel", danger = false, validate } = dialog;
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, startValue(f)])));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const w = wide(width);
  const change = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (error) setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    // text is trimmed; a password (an Ops Code) goes as typed, and so does a field with trim: false
    const cleaned = Object.fromEntries(
      fields.map((f) => {
        const value = values[f.name];
        const keep = typeof value !== "string" || f.type === "password" || f.trim === false;
        return [f.name, keep ? value : value.trim()];
      }),
    );
    const missing = fields.find((f) => f.required && isEmpty(cleaned[f.name]));
    if (missing) return setError(`${missing.label || "This field"} is required.`);
    if (validate) {
      setBusy(true);
      try {
        const problem = await validate(cleaned);
        if (problem) return setError(String(problem));
      } catch (err) {
        return setError(err?.message || "Please check what you entered.");
      } finally {
        setBusy(false);
      }
    }
    settle(id, cleaned);
  };

  const fieldClass =
    "w-full rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

  return (
    <Dialog open onOpenChange={(open) => { if (!open) settle(id, null); }}>
      <DialogContent style={w.style} className={`${SCROLL} ${w.className}`}>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TitleIcon icon={icon} />
              <span>{title || "Details"}</span>
            </DialogTitle>
            {text ? (
              <DialogDescription className="whitespace-pre-line">{text}</DialogDescription>
            ) : (
              <DialogDescription className="sr-only">Fill in the form.</DialogDescription>
            )}
          </DialogHeader>

          {content ? <div className="min-w-0 text-sm text-foreground">{content}</div> : null}

          {fields.map((f, index) => {
            const inputId = `feedback-${id}-${f.name}`;
            const common = {
              id: inputId,
              name: f.name,
              autoFocus: index === 0,
              placeholder: f.placeholder,
              maxLength: f.maxLength,
              "aria-invalid": Boolean(error) || undefined,
            };
            if (f.type === "checkbox") {
              return (
                <label key={f.name} htmlFor={inputId} className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    id={inputId}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={Boolean(values[f.name])}
                    onChange={(e) => change(f.name, e.target.checked)}
                  />
                  <span>{f.label}</span>
                </label>
              );
            }
            return (
              <div key={f.name} className="grid gap-1.5">
                {f.label ? <Label htmlFor={inputId}>{f.label}</Label> : null}
                {f.type === "textarea" ? (
                  <Textarea {...common} rows={3} value={values[f.name]} onChange={(e) => change(f.name, e.target.value)} />
                ) : f.type === "select" ? (
                  <select {...common} className={fieldClass} value={values[f.name]} onChange={(e) => change(f.name, e.target.value)}>
                    <option value="">{f.placeholder || "Choose…"}</option>
                    {(f.options || []).map((o) => (
                      <option key={String(o.value)} value={o.value}>{o.label ?? o.value}</option>
                    ))}
                  </select>
                ) : f.type === "file" ? (
                  // the files are kept as an array of File; a file input can't be given a value
                  <input
                    id={inputId}
                    name={f.name}
                    type="file"
                    accept={f.accept}
                    multiple={Boolean(f.multiple)}
                    className={`${fieldClass} file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1 file:text-sm`}
                    onChange={(e) => change(f.name, Array.from(e.target.files || []))}
                  />
                ) : (
                  <Input
                    {...common}
                    type={f.type || "text"}
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    autoComplete={f.type === "password" ? "off" : undefined}
                    value={values[f.name]}
                    onChange={(e) => change(f.name, e.target.value)}
                  />
                )}
                {f.hint ? <p className="text-xs text-muted-foreground">{f.hint}</p> : null}
              </div>
            );
          })}

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => settle(id, null)}>{cancelText}</Button>
            <Button type="submit" variant={danger ? "destructive" : "default"} disabled={busy}>{confirmText}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// A pop-up drawn from an HTML string the caller has escaped (the report viewers). The HTML is
// written once, when it opens, so what the caller's own code changes in it afterwards stays.
function HtmlDialog({ dialog }) {
  const {
    id, title, html = "", icon, width, confirmText = "OK", cancelText = "Cancel",
    showConfirm = true, showCancel = false, showClose = true, dismissable = true, danger = false,
    onOpen, preConfirm, onClose,
  } = dialog;
  const rootRef = useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const w = wide(width);

  const done = (result) => {
    try { if (onClose) onClose(); } catch { /* the caller's own clean-up */ }
    settle(id, result);
  };
  const dismiss = () => done({ isConfirmed: false, isDismissed: true, value: undefined });

  // Radix mounts the content a moment after this component: wait for the element, then fill it
  const setRoot = (el) => {
    if (!el || rootRef.current === el) return;
    rootRef.current = el;
    // eslint-disable-next-line no-unsanitized/property -- the caller escapes every value in `html` (see feedback.js htmlDialog)
    el.innerHTML = html;
    // <script> is never run from innerHTML; anything interactive is wired up in onOpen
    if (onOpen) {
      try {
        onOpen(el, { close: (value) => done({ isConfirmed: value !== undefined, isDismissed: value === undefined, value }), showError: setError });
      } catch (err) {
        console.error("htmlDialog onOpen failed", err);
      }
    }
  };

  const confirm = async () => {
    if (busy) return;
    setError("");
    let value = true;
    if (preConfirm) {
      setBusy(true);
      try {
        value = await preConfirm(rootRef.current, { showError: setError });
      } catch (err) {
        setError(err?.message || "Please check what you entered.");
        value = false;
      } finally {
        setBusy(false);
      }
      if (value === false) return;
      if (value === undefined) value = true;
    }
    done({ isConfirmed: true, isDismissed: false, value });
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && dismissable) dismiss(); }}>
      <DialogContent
        style={w.style}
        className={`${SCROLL} ${w.className}`}
        showCloseButton={showClose && dismissable}
        onInteractOutside={(e) => { if (!dismissable) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (!dismissable) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle className={title ? "flex items-center gap-2" : "sr-only"}>
            <TitleIcon icon={icon} />
            <span>{title || "Details"}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">Details</DialogDescription>
        </DialogHeader>
        {/* min-w-0 + overflow-x-auto: a table wider than the pop-up (always, on a phone) scrolls
            sideways inside it instead of being cut off or stretching the pop-up */}
        {/* always a light "sheet of paper": the reports' HTML has its own light colours (header
            rows, totals, hover), which would be unreadable with a dark page's light text */}
        <div ref={setRoot} className="feedback-html min-w-0 max-w-full overflow-x-auto rounded-md bg-white text-sm text-gray-900 [color-scheme:light] dark:p-3" />
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {showConfirm || showCancel ? (
          <DialogFooter>
            {showCancel ? <Button type="button" variant="outline" onClick={dismiss}>{cancelText}</Button> : null}
            {showConfirm ? (
              <Button type="button" variant={danger ? "destructive" : "default"} disabled={busy} onClick={confirm}>{confirmText}</Button>
            ) : null}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const KINDS = { confirm: ConfirmDialog, notice: NoticeDialog, form: FormDialog, html: HtmlDialog };

export default function FeedbackHost() {
  const { wait, dialogs } = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const theme = usePageTheme();

  return (
    <>
      <Toaster id={TOASTER_ID} theme={theme} position="top-right" richColors closeButton duration={4000} />
      {dialogs.map((dialog) => {
        const Kind = KINDS[dialog.kind];
        return Kind ? <Kind key={dialog.id} dialog={dialog} /> : null;
      })}
      {wait ? <WaitScreen text={wait.text} /> : null}
    </>
  );
}
