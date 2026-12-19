"use client";

// A product's reviews and ratings, in one place:
//   - shoppers in the online store (backend lib/store/reviews.js); staff can hide one
//       GET   /api/products/:id/store-reviews
//       PATCH /api/products/:id/store-reviews/:reviewId { hidden }   (admins and product editors)
//     Reviews show in the store at once; a hidden one leaves the store page and the rating.
//   - the business's sales reps, from the Sales Portal (product.comments; read only, never shown in the store)

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import api from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const day = (d) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "");
const Stars = ({ value }) => (
  <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden="true" className={`h-4 w-4 ${n <= Math.round(value) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40"}`} />)}
  </span>
);

export default function StoreReviewsPanel({ productId, canHide, repReviews = [] }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let gone = false;
    api.get(`/api/products/${productId}/store-reviews`).then((r) => {
      if (!gone) setData(r.ok ? r.data : { error: r.data?.error || r.error });
    });
    return () => {
      gone = true;
    };
  }, [productId]);

  const toggle = async (review) => {
    setBusy(review.id);
    const r = await api.patch(`/api/products/${productId}/store-reviews/${review.id}`, { hidden: !review.hidden });
    setBusy("");
    if (!r.ok) return toast.error(r.data?.error || r.error || "That didn't work");
    setData(r.data);
    toast.success(review.hidden ? "The review shows in the store again." : "Hidden from the store.");
  };

  const reps = Array.isArray(repReviews) ? repReviews : [];
  return (
    <div className="space-y-4">
      <StoreSection data={data} busy={busy} canHide={canHide} toggle={toggle} />
      <RepSection reviews={reps} />
    </div>
  );
}

function StoreSection({ data, busy, canHide, toggle }) {
  if (!data) return <p className="text-sm text-muted-foreground">Loading reviews…</p>;
  if (data.error) return <p className="text-sm text-destructive">{data.error}</p>;
  const s = data.summary;
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">From shoppers in your store</h3>
        {s.count > 0 ? (
          <span className="flex items-center gap-2 text-sm"><Stars value={s.average} /> {s.average.toFixed(1)} from {s.count} shown review{s.count === 1 ? "" : "s"}</span>
        ) : (
          <span className="text-sm text-muted-foreground">No reviews shown yet</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Only shoppers whose order of this product you confirmed can review it. Reviews show in your store at once; hide any that break your rules.</p>
      {data.reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">No shopper has reviewed this product yet.</p>
      ) : (
        <ul className="divide-y">
          {data.reviews.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className={`min-w-0 ${r.hidden ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={r.rating} />
                  <span className="text-sm font-medium">{r.name}</span>
                  <span className="text-xs text-muted-foreground">{day(r.date)}</span>
                  {r.hidden && <Badge variant="secondary">Hidden{r.hiddenBy ? ` by ${r.hiddenBy}` : ""}</Badge>}
                </div>
                {r.text && <p className="mt-1 whitespace-pre-line break-words text-sm">{r.text}</p>}
              </div>
              {canHide && (
                <Button type="button" size="sm" variant="outline" disabled={busy !== ""} onClick={() => toggle(r)}>
                  {busy === r.id ? "…" : r.hidden ? "Show in store" : "Hide"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// sales reps' reviews from the Sales Portal: for the business only
function RepSection({ reviews }) {
  const rated = reviews.filter((c) => Number(c.rating) > 0);
  const average = rated.length ? rated.reduce((t, c) => t + Number(c.rating), 0) / rated.length : 0;
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">From your sales reps</h3>
        {rated.length > 0 ? (
          <span className="flex items-center gap-2 text-sm"><Stars value={average} /> {average.toFixed(1)} from {rated.length} review{rated.length === 1 ? "" : "s"}</span>
        ) : (
          <span className="text-sm text-muted-foreground">No reviews yet</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Left by your team in the Sales Portal. Only your business sees these; they never show in the store.</p>
      {reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sales rep has reviewed this product yet.</p>
      ) : (
        <ul className="max-h-96 divide-y overflow-y-auto">
          {reviews.map((c, i) => (
            <li key={c._id || i} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                {Number(c.rating) > 0 && <Stars value={Number(c.rating)} />}
                {c.userName && <span className="text-sm font-medium">{c.userName}</span>}
                <span className="text-xs text-muted-foreground">{day(c.createdAt)}</span>
              </div>
              {c.comment && <p className="mt-1 whitespace-pre-line break-words text-sm">{c.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
