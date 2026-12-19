"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Search } from "lucide-react";
import api from "@/portals/merchant/lib/api";
import { RequireLogin, useSession } from "@/portals/merchant/lib/session";
import { inventoryPdf } from "@/portals/merchant/lib/pdf";
import PdfButton from "@/portals/merchant/components/PdfButton";
import AppHeader from "@/portals/merchant/components/AppHeader";
import ProductImage from "@/portals/merchant/components/ProductImage";
import { Alert, Card, Input, LevelBadge, qtyText } from "@/portals/merchant/components/ui";

const LIMIT = 25;

function Products() {
  const { me } = useSession();
  const params = useSearchParams();
  const levelFilter = params.get("level"); // low | out, from the overview tiles (filtered by the API)
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  // search after the user pauses typing
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const q = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (query) q.set("search", query);
    if (levelFilter === "low" || levelFilter === "out") q.set("level", levelFilter);
    const r = await api.get(`/products?${q}`);
    if (r.ok) {
      setData(r.data);
      setError("");
    } else setError(r.error);
  }, [page, query, levelFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items || [];

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-12 pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <PdfButton
            className="order-last"
            label="Download inventory"
            make={async () => {
              const r = await api.get(`/reports/inventory${levelFilter ? `?level=${levelFilter}` : ""}`);
              if (!r.ok) throw new Error(r.error);
              await inventoryPdf(r.data, me);
            }}
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight">Products</h1>
            <p className="text-sm text-p-muted">
              {levelFilter === "out" ? "Out of stock" : levelFilter === "low" ? "Running low" : "Everything you supply"}
              {data ? ` · ${data.total} in total` : ""}
              {levelFilter && (
                <>
                  {" · "}
                  <Link href="/merchant/products" className="font-medium text-p-info">
                    show all
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-p-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" style={{ paddingLeft: 36 }} aria-label="Search products" />
          </div>
        </div>

        {error && <Alert>{error}</Alert>}

        {!data ? (
          <p className="py-10 text-center text-sm text-p-muted">Loading…</p>
        ) : items.length === 0 ? (
          <Card className="px-6 py-12 text-center text-sm text-p-muted">{query ? `No products match “${query}”.` : "No products to show."}</Card>
        ) : (
          <Card>
            <ul className="divide-y divide-p-line">
              {items.map((p) => (
                <li key={p.id}>
                  <Link href={`/merchant/products/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-p-bg">
                    <ProductImage src={p.image} alt={p.name} className="h-11 w-11 shrink-0 rounded-lg border border-p-line" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="text-xs text-p-muted">
                        {p.piecesPerCarton ? `${p.piecesPerCarton} pcs per carton` : p.unit || ""}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="font-semibold tabular-nums">{qtyText(p.total || {})}</p>
                      <p className="text-xs text-p-muted">in stock</p>
                    </div>
                    <LevelBadge level={p.level} />
                    <ChevronRight className="h-4 w-4 shrink-0 text-p-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {data && data.pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-p-line bg-p-surface px-3 py-2 disabled:opacity-40">
              Previous
            </button>
            <span className="tabular-nums text-p-muted">
              Page {page} of {data.pages}
            </span>
            <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-p-line bg-p-surface px-3 py-2 disabled:opacity-40">
              Next
            </button>
          </div>
        )}
      </main>
    </>
  );
}

export default function ProductsPage() {
  return (
    <RequireLogin>
      <Suspense fallback={null}>
        <Products />
      </Suspense>
    </RequireLogin>
  );
}
