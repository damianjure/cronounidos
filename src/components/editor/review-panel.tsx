"use client";
import { noteSaved } from "@/lib/remembered-screens";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { dateTimeLabel } from "@/lib/date-label";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import {
  returnReview,
  submitForReview,
} from "@/app/(interno)/cronograma/actions";
import {
  PENDING_LABEL,
  SENT_MESSAGE,
  reviewPanelState,
  runReviewCall,
  type MeetingReview,
} from "@/lib/editor/review";

// «Enviar a revisión» area of the editor. Publishing stays on «Publicar»
// (database-enforced: plan + publish); here whoever cannot publish sends the
// draft, and whoever can sees what is pending and may return it with a reason.
export function ReviewPanel({
  meetingId,
  version,
  review,
  onReview,
  canPublish,
  dirty,
  busy,
  blockCount,
  revisionId,
  publishedRevisionId,
  timezone,
}: {
  meetingId: string;
  version: number;
  review: MeetingReview;
  onReview: (review: MeetingReview) => void;
  canPublish: boolean;
  dirty: boolean;
  busy: boolean;
  blockCount: number;
  revisionId: string | null;
  publishedRevisionId: string | null;
  timezone: string;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [reasonDialog, askReason] = useReasonPrompt();
  const state = reviewPanelState({
    canPublish,
    review,
    dirty,
    busy,
    blockCount,
    revisionId,
    publishedRevisionId,
  });
  if (
    !state.showSubmit &&
    !state.showPending &&
    !state.showReturned &&
    !state.submitNote
  )
    return null;
  async function send() {
    setError("");
    const result = await runReviewCall(setWorking, () =>
      submitForReview(meetingId, version),
    );
    if (!result.ok) return setError(result.message);
    onReview(result.review);
    noteSaved();
    toast.success(SENT_MESSAGE);
  }
  async function giveBack() {
    const reason = await askReason({
      title: "Devolver el borrador",
      description:
        "Quien lo preparó va a ver este motivo. El cronograma publicado no cambia.",
      confirmLabel: "Devolver",
      cancelLabel: "Cancelar",
      minLength: 1,
      maxLength: 500,
    });
    if (!reason) return;
    setError("");
    const result = await runReviewCall(setWorking, () =>
      returnReview(meetingId, reason),
    );
    if (!result.ok) return setError(result.message);
    onReview(result.review);
    noteSaved();
    toast.success("Borrador devuelto.");
  }
  const sentAt = review?.submittedAt
    ? dateTimeLabel(review.submittedAt, timezone)
    : null;
  return (
    <section className="review-panel" aria-label="Revisión del borrador">
      {state.showPending && (
        <p className="review-status" role="status">
          <strong>{PENDING_LABEL}</strong>
          {state.showReview
            ? ` · Cambios pendientes de revisión${review?.submittedBy ? ` de ${review.submittedBy}` : ""}${sentAt ? `, enviados el ${sentAt}` : ""}.`
            : sentAt
              ? ` · Enviado el ${sentAt}.`
              : null}
        </p>
      )}
      {state.staleNote && <p className="review-note">{state.staleNote}</p>}
      {state.showReturned && (
        <p className="review-note" role="status">
          <strong>Devuelto.</strong> {review?.returnReason}
        </p>
      )}
      {state.showSubmit && (
        <>
          {/* The publisher's button is not shown: this is the main action. */}
          <Button
            data-tour="review"
            variant={state.submitDisabled ? "outline" : "default"}
            disabled={state.submitDisabled || working}
            onClick={() => void send()}
          >
            {state.resubmit ? "Reenviar a revisión" : "Enviar a revisión"}
          </Button>
        </>
      )}
      {state.submitNote && <p className="review-note">{state.submitNote}</p>}
      {state.showReview && (
        <Button
          variant="outline"
          disabled={working || busy}
          onClick={() => void giveBack()}
        >
          Devolver con motivo
        </Button>
      )}
      {error && (
        <p className="review-note" role="alert">
          {error}
        </p>
      )}
      {reasonDialog}
    </section>
  );
}
