import Link from "next/link";
import { dateLabel } from "@/lib/date-label";
import { pendingReviewNote, type PendingReview } from "@/lib/review-inbox";

/** Drafts sent to review, for who can publish (Responsable de Programa, Admin). */
export function PendingReviews({ reviews }: { reviews: PendingReview[] }) {
  if (reviews.length === 0) return null;
  return (
    <section className="panel" aria-labelledby="pending-reviews-title">
      <h2 id="pending-reviews-title">Borradores esperando aprobación</h2>
      <ul className="member-list">
        {reviews.map((review) => {
          const note = pendingReviewNote(review);
          return (
            <li key={review.meetingId}>
              <h3>
                {review.title} · {dateLabel(review.date)}
              </h3>
              <p className="muted">
                Lo envió {review.submittedBy ?? "una persona sin nombre"}
                {note ? ` · ${note}` : ""}
              </p>
              <Link
                className="button button-outline"
                href={`/cronograma/${review.meetingId}`}
              >
                Abrir el editor
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
