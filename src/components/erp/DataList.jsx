// A list that is cards on phones and a table from tablets up. Works in server and client components.
//
//   <DataList
//     label="Stores"
//     rows={stores}
//     rowKey={(s) => s._id}
//     href={(s) => `${base}/store/store/${s._id}`}   the whole card / row's name opens this
//     columns={[
//       { key: "name", label: "Store", role: "title", render: (s) => s.WHName },
//       { key: "total", label: "Total", role: "value", align: "right", render: … },
//       { key: "place", label: "Location", role: "subtitle", render: … },
//       { key: "code", label: "Code", render: … },      no role: a "label: value" line on the card
//       { key: "sn", label: "S/N", phone: false, … },   left out of the card
//     ]}
//     empty="No stores yet."
//   />
//
// `cardsOnlyInV5`: for a component V4 also uses: V4 keeps the table at every size, V5 shows cards
// on phones.

import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const show = (v) => (v === null || v === undefined || v === "" ? "—" : v);

export default function DataList({ label, columns, rows, rowKey, href, actions, empty = "Nothing here yet.", className, cardsOnlyInV5 = false }) {
  const list = rows || [];
  if (!list.length) return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const by = (role) => columns.find((c) => c.role === role);
  const title = by("title") || columns[0];
  const subtitle = by("subtitle");
  const value = by("value");
  const rest = columns.filter((c) => c !== title && c !== subtitle && c !== value && c.phone !== false);
  const cell = (c, row) => (c.render ? c.render(row) : row[c.key]);

  return (
    <div className={className}>
      <ul aria-label={label} className={cn("space-y-2 md:hidden", cardsOnlyInV5 && "hidden v5:max-md:block")}>
        {list.map((row) => {
          const to = href?.(row);
          const top = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{show(cell(title, row))}</span>
                {subtitle && <span className="mt-0.5 block text-sm text-muted-foreground break-words">{show(cell(subtitle, row))}</span>}
              </span>
              {value && <span className="shrink-0 text-right font-semibold tabular-nums">{show(cell(value, row))}</span>}
            </>
          );
          return (
            // the title's link covers the card; buttons in `actions` stay above it
            <li key={rowKey(row)} className="relative rounded-xl border bg-card p-4 has-[a:active]:bg-muted">
              {to ? (
                <Link href={to} className="flex items-start justify-between gap-3 after:absolute after:inset-0 after:rounded-xl">
                  {top}
                </Link>
              ) : (
                <div className="flex items-start justify-between gap-3">{top}</div>
              )}
              {rest.length > 0 && (
                <dl className="mt-3 space-y-1.5 border-t pt-3 text-sm">
                  {rest.map((c) => (
                    <div key={c.key} className="flex items-baseline justify-between gap-4">
                      <dt className="shrink-0 text-muted-foreground">{c.label}</dt>
                      <dd className="min-w-0 text-right break-words">{show(cell(c, row))}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {actions && <div className="relative z-10 mt-3 flex flex-wrap gap-2">{actions(row)}</div>}
            </li>
          );
        })}
      </ul>

      <div className={cn("rounded-xl border bg-card", cardsOnlyInV5 ? "overflow-x-auto v5:max-md:hidden" : "max-md:hidden")}>
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} className={cn("px-4", c.align === "right" && "text-right")}>{c.label}</TableHead>
              ))}
              {actions && <TableHead className="px-4 text-right"><span className="sr-only">Actions</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((row) => {
              const to = href?.(row);
              return (
                <TableRow key={rowKey(row)}>
                  {columns.map((c) => (
                    <TableCell key={c.key} className={cn("px-4 py-3", c.align === "right" && "text-right tabular-nums", c === title && "font-medium")}>
                      {c === title && to ? <Link href={to} className="text-blue-600 hover:underline dark:text-blue-400">{show(cell(c, row))}</Link> : show(cell(c, row))}
                    </TableCell>
                  ))}
                  {actions && <TableCell className="px-4 py-3 text-right"><div className="flex justify-end gap-2">{actions(row)}</div></TableCell>}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
