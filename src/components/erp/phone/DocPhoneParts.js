"use client";

// Pieces shared by the phone layouts of the stock documents (purchase order, transfer, purchase
// request): the Sales Portal's phone design, the same as the sales draft page (DraftPhone.js).
// They only show values and call what the page hands them; no API calls of their own.

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2, Minus, Plus, Search, Trash2 } from "lucide-react";
import { Button, Card, Empty, Input, Row, Sheet } from "@/app/SalesPortal/_ui/ui";
import { money2 } from "@/app/SalesPortal/_ui/format";

export const WAIT = "Wait until the changes are saved";

// the page's root on phones (dark mode: html.dark .erp-sp in globals.css)
export function PhoneRoot({ children }) {
  return (
    <div className="erp-sp sales-app space-y-4 bg-sp-bg px-3 pb-28 pt-3 text-sp-ink">{children}</div>
  );
}

export function TotalLine({ label, value, strong = false }) {
  return (
    <div className={`flex items-center justify-between gap-4 px-4 ${strong ? "py-4" : "py-3 text-[15px]"}`}>
      <span className={strong ? "font-semibold" : "text-sp-muted"}>{label}</span>
      <span className={strong ? "text-xl font-bold tabular-nums" : "tabular-nums"}>{value}</span>
    </div>
  );
}

// A number with - and + buttons. Typing a number and leaving the box saves it too.
// `emptyIgnored`: an empty box is left alone (the transfer page's rule); otherwise it counts as 0.
export function Stepper({ label, value, onSave, step = 1, ariaName, disabled = false, emptyIgnored = false }) {
  const current = Number(value) || 0;
  const save = (v) => {
    if (emptyIgnored && String(v).trim() === "") return;
    const n = parseFloat(v);
    const val = Number.isNaN(n) || n < 0 ? 0 : n;
    if (val === current) return;
    onSave(val);
  };
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <span className="text-xs font-medium text-sp-muted">{label}</span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="!h-10 !w-10"
          disabled={disabled || current - step < 0}
          onClick={() => save(current - step)}
          aria-label={`Less ${ariaName}`}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Input
          key={current}
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          defaultValue={current}
          disabled={disabled}
          onBlur={(e) => save(e.target.value)}
          className="!h-10 min-w-0 !px-1 text-center"
          aria-label={ariaName}
        />
        <Button
          variant="outline"
          size="icon"
          className="!h-10 !w-10"
          disabled={disabled}
          onClick={() => save(current + step)}
          aria-label={`More ${ariaName}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function ReadOnly({ label, value }) {
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <span className="text-xs font-medium text-sp-muted">{label}</span>
      <p className="flex h-10 items-center justify-center rounded-xl bg-sp-bg px-2 font-medium tabular-nums">
        <span className="truncate">{value}</span>
      </p>
    </div>
  );
}

// One line of the document: photo, name (linked as on the computer layout), code and price,
// the line total (a spinner while it saves), then whatever the page puts under it.
export function LineCard({ image, name, href, meta, price, total, currency, saving, removing, canRemove, busy, onRemove, children }) {
  return (
    <li className={`space-y-3 px-4 py-3 ${removing ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <Image
          src={image || "/preview.png"}
          width={44}
          height={44}
          alt=""
          className="h-11 w-11 shrink-0 rounded-xl border border-sp-line bg-white object-cover"
        />
        <div className="min-w-0 flex-1">
          {href ? (
            <Link href={href} className="break-words font-medium text-sp-info">
              {name}
            </Link>
          ) : (
            <p className="break-words font-medium">{name}</p>
          )}
          {meta && <p className="text-xs text-sp-muted">{meta}</p>}
          <p className="text-xs text-sp-muted">{money2(price, currency)} per case</p>
        </div>
        {saving ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-sp-muted" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Saving…
          </span>
        ) : (
          <span className="shrink-0 font-semibold tabular-nums">{money2(total, currency)}</span>
        )}
      </div>
      {children}
      {canRemove && (
        <div className="flex justify-end">
          <Button variant="danger" size="sm" onClick={onRemove} disabled={busy} aria-label={`Remove ${name}`}>
            {removing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Remove
          </Button>
        </div>
      )}
    </li>
  );
}

export function AddingRows({ adding }) {
  return adding.map((a) => (
    <li key={a.key} className="flex items-center gap-2 px-4 py-3 text-sm text-sp-muted" role="status">
      <Loader2 className="h-4 w-4 animate-spin" /> Adding {a.name}…
    </li>
  ));
}

// A row of the "More actions" sheet that is off while anything is saving (Row has no disabled state).
export function BusyRow({ busy, onClick, icon: Icon, title, meta }) {
  return (
    <Row
      onClick={busy ? undefined : onClick}
      leading={<Icon className="h-5 w-5 text-sp-muted" />}
      title={title}
      meta={busy ? WAIT : meta}
    />
  );
}

// The slide-up product list with a search box. `items`: [{ key, code, name, meta }].
export function ProductPicker({ open, onClose, items, onPick }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = (items || []).filter((p) => p.code);
    if (!s) return all.slice(0, 60);
    return all.filter((p) => `${p.name || ""} ${p.code || ""}`.toLowerCase().includes(s)).slice(0, 60);
  }, [items, q]);

  return (
    <Sheet open={open} onClose={onClose} title="Add a product">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sp-muted" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${(items || []).length} products`}
          className="pl-10"
        />
      </div>
      {list.length === 0 ? (
        <Empty title="No product found" text="Try another name or code." />
      ) : (
        <ul className="-mx-5 divide-y divide-sp-line border-y border-sp-line">
          {list.map((p) => (
            <li key={p.key}>
              <button
                type="button"
                onClick={() => onPick(p.code)}
                className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-sp-bg"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name || "Unnamed"}</p>
                  <p className="truncate text-xs text-sp-muted">
                    {p.code}
                    {p.meta ? ` · ${p.meta}` : ""}
                  </p>
                </div>
                <Plus className="h-5 w-5 shrink-0 text-sp-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

// The document's activity log (it comes with the page's data; nothing is fetched).
export function ActivitySheet({ open, onClose, logs }) {
  const list = Array.isArray(logs) ? logs : [];
  return (
    <Sheet open={open} onClose={onClose} title="Activity">
      {list.length === 0 ? (
        <Empty title="No activity yet" />
      ) : (
        <Card className="divide-y divide-sp-line">
          {list.map((log, i) => (
            <p key={i} className="px-4 py-3 text-sm">
              {log?.logMsg}
            </p>
          ))}
        </Card>
      )}
    </Sheet>
  );
}
