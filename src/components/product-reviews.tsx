"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type ReviewItem = {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  createdAt: string;
  reviewerName: string;
  verified: boolean;
};

type OwnReview = {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
};

type Props = {
  productId: string;
  productSlug: string;
  averageRating: number;
  approvedCount: number;
  reviews: ReviewItem[];
  currentUser: { id: string; name: string } | null;
  ownReview: OwnReview | null;
};

function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  const rounded = Math.round(rating);
  return (
    <span className={className} aria-label={`${rating} out of 5 stars`}>
      <span aria-hidden="true" className="text-[#C9A24B]">{"?".repeat(rounded)}</span>
      <span aria-hidden="true" className="text-stone-300">{"?".repeat(5 - rounded)}</span>
    </span>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? value;
  const labels = ["Terrible", "Poor", "Okay", "Good", "Excellent"];
  return (
    <div className="mt-1.5">
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(null)}
            onClick={() => onChange(n)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition hover:bg-[#FAF7F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/40"
          >
            <svg viewBox="0 0 24 24" className={`h-7 w-7 transition ${n <= active ? "text-[#C9A24B]" : "text-stone-300"}`} fill={n <= active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M12 3.8l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 18.87 6.1 21.98l1.13-6.58L2.45 10.74l6.6-.96L12 3.8Z" />
            </svg>
          </button>
        ))}
        <span className="ml-2 text-sm text-stone-600">{value} / 5 <span className="text-stone-400">�</span> {labels[value - 1]}</span>
      </div>
    </div>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeZone: "Africa/Kampala" }).format(d);
}

export function ProductReviews({ productId, productSlug, averageRating, approvedCount, reviews, currentUser, ownReview }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);
  const [rating, setRating] = useState(String(ownReview?.rating ?? 5));
  const [title, setTitle] = useState(ownReview?.title ?? "");
  const [comment, setComment] = useState(ownReview?.comment ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showForm = !!currentUser && (!ownReview || editing);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setNotice(null);
    const payload = {
      productId,
      rating: Number(rating),
      title: title.trim() || null,
      comment: comment.trim(),
    };

    setPending(true);
    try {
      const isEdit = !!ownReview && editing;
      const res = await fetch(isEdit ? `/api/reviews/${encodeURIComponent(ownReview!.id)}` : "/api/reviews", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not submit review.";
        setError(msg);
        return;
      }
      setNotice(isEdit ? "Your review was updated and is pending approval." : "Thanks! Your review was submitted and is pending approval.");
      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-16 border-t border-[#e7e1d8] pt-12 sm:mt-20" aria-labelledby="reviews-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Reviews</p>
          <h2 id="reviews-heading" className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A]">Customer reviews</h2>
          {approvedCount > 0 ? (
            <div className="mt-3 flex items-center gap-3 text-sm text-stone-700">
              <Stars rating={averageRating} className="text-base" />
              <span className="font-medium text-[#0A0A0A]">{averageRating.toFixed(1)} out of 5</span>
              <span className="text-stone-500">({approvedCount} {approvedCount === 1 ? "review" : "reviews"})</span>
            </div>
          ) : (
            <p className="mt-3 text-sm text-stone-600">No approved reviews yet. Be the first to share your experience.</p>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d8d0c2] bg-white px-6 py-10 text-center">
              <p className="font-serif text-xl text-[#0A0A0A]">No reviews yet</p>
              <p className="mt-2 text-sm text-stone-600">Approved customer reviews will appear here.</p>
            </div>
          ) : (
            <>
            <ul className="space-y-4">
              {reviews.slice(0, visibleCount).map((review) => (
                <li key={review.id} className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Stars rating={review.rating} className="text-sm" />
                      {review.title ? <p className="mt-2 font-medium text-[#0A0A0A]">{review.title}</p> : null}
                    </div>
                    <div className="text-right text-xs text-stone-500">
                      <p>{formatDate(review.createdAt)}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-stone-700 whitespace-pre-line">{review.comment}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-medium text-stone-700">{review.reviewerName}</span>
                    {review.verified ? (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 ring-1 ring-emerald-200">
                        Verified purchase
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {visibleCount < reviews.length ? (
              <button type="button" onClick={() => setVisibleCount((c) => c + 5)} className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-[#d8d0c2] px-5 text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A]">
                Show more reviews ({reviews.length - visibleCount} remaining)
              </button>
            ) : null}
            </>
          )}
        </div>

        <div className="h-fit rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6722]">Your review</p>
          {!currentUser ? (
            <div className="mt-4">
              <p className="text-sm leading-6 text-stone-600">Log in to leave a review for this product.</p>
              <Link href={`/login?next=${encodeURIComponent(`/product/${productSlug}`)}`} className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-[#0A0A0A] px-5 text-sm font-medium text-white hover:bg-[#2a2520]">
                Log in to review
              </Link>
            </div>
          ) : ownReview && !editing ? (
            <div className="mt-4">
              <div className="rounded-xl border border-[#efe9df] bg-[#FAF7F2] p-4">
                <div className="flex items-center justify-between gap-3">
                  <Stars rating={ownReview.rating} className="text-sm" />
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${ownReview.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : ownReview.status === "REJECTED" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                    {ownReview.status}
                  </span>
                </div>
                {ownReview.title ? <p className="mt-2 text-sm font-medium text-[#0A0A0A]">{ownReview.title}</p> : null}
                <p className="mt-2 text-sm leading-6 text-stone-700 whitespace-pre-line">{ownReview.comment}</p>
              </div>
              <p className="mt-3 text-xs text-stone-500">
                {ownReview.status === "PENDING" ? "Your review is pending approval." : ownReview.status === "REJECTED" ? "Your review was not approved. You can edit and resubmit it." : "Your review is live. Editing it will send it back for approval."}
              </p>
              <button type="button" onClick={() => { setEditing(true); setRating(String(ownReview.rating)); setTitle(ownReview.title ?? ""); setComment(ownReview.comment); setError(null); setNotice(null); }} className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-[#d8d0c2] px-5 text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A]">
                Edit your review
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
              {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
              <div>
                <p className="block text-sm font-medium text-stone-800">Rating</p>
                <StarPicker value={Number(rating)} onChange={(n) => setRating(String(n))} />
              </div>
              <div>
                <label htmlFor="review-title" className="block text-sm font-medium text-stone-800">Title <span className="font-normal text-stone-500">(optional)</span></label>
                <input id="review-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className="mt-1.5 h-11 w-full rounded-xl border border-[#d8d0c2] bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" placeholder="Short summary" />
              </div>
              <div>
                <label htmlFor="review-comment" className="block text-sm font-medium text-stone-800">Review</label>
                <textarea id="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} minLength={10} maxLength={1000} required rows={5} className="mt-1.5 w-full rounded-xl border border-[#d8d0c2] bg-white px-3 py-2.5 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" placeholder="What did you like? Fit, quality, delivery..." />
                <p className="mt-1 text-xs text-stone-500">10-1000 characters. Reviews are moderated before appearing publicly.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={pending} className="inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-5 text-sm font-semibold text-white hover:bg-[#2a2520] disabled:bg-stone-300">
                  {pending ? "Submitting..." : ownReview ? "Update review" : "Submit review"}
                </button>
                {ownReview && editing ? (
                  <button type="button" onClick={() => { setEditing(false); setError(null); }} className="inline-flex h-11 items-center justify-center rounded-full border border-[#d8d0c2] px-5 text-sm font-medium text-[#0A0A0A]">Cancel</button>
                ) : null}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

