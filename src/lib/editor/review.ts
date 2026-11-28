import { z } from "zod";

// «Enviar a revisión» (roles-programa S6). The database owns the transitions;
// this module only parses the review the editor receives and decides what the
// editor offers. The review is about the whole draft: participants and
// assignments are not versioned apart.
export const reviewSchema = z
  .object({
    status: z.enum(["pending", "returned"]),
    submittedAt: z.string().nullable(),
    submittedBy: z.string().nullable(),
    stale: z.boolean(),
    returnReason: z.string().nullable(),
    returnedAt: z.string().nullable(),
  })
  .nullable();
export type MeetingReview = z.infer<typeof reviewSchema>;

export const DRAFT_REQUIRED_MESSAGE =
  "Primero editá el cronograma: no hay cambios para revisar.";

export const PENDING_LABEL = "En espera de aprobación";
export const SENT_MESSAGE =
  "Enviado. En espera de aprobación del Coordinador de reunión.";

// What the review area of the editor shows. Whoever can publish reviews what
// is pending (publishing itself stays on the «Publicar» button); whoever
// cannot publish sends the draft. Sending needs the draft saved first.
export function reviewPanelState({
  canPublish,
  review,
  dirty,
  busy,
  blockCount,
  revisionId,
  publishedRevisionId,
}: {
  canPublish: boolean;
  review: MeetingReview;
  dirty: boolean;
  busy: boolean;
  blockCount: number;
  revisionId: string | null;
  publishedRevisionId: string | null;
}) {
  // The snapshot falls back to the published revision when no draft exists.
  const hasSavedDraft =
    revisionId !== null && revisionId !== publishedRevisionId;
  const pending = review?.status === "pending";
  const returned = review?.status === "returned";
  // The sender may resend a pending review whose draft changed since sending:
  // the database refreshes the covered version without repeating the notice.
  const resubmit = pending && Boolean(review?.stale);
  const maySubmit = !canPublish && (!pending || resubmit);
  return {
    showSubmit: maySubmit && hasSavedDraft,
    resubmit: !canPublish && hasSavedDraft && resubmit,
    submitDisabled: busy || dirty || !hasSavedDraft || blockCount === 0,
    submitNote: maySubmit
      ? dirty
        ? "Guardá el borrador antes de enviarlo a revisión."
        : !hasSavedDraft
          ? DRAFT_REQUIRED_MESSAGE
          : null
      : null,
    showPending: pending,
    showReview: canPublish && pending,
    showReturned: !canPublish && returned,
    staleNote:
      pending && review?.stale
        ? "El borrador se editó después de enviarlo."
        : null,
  };
}

// A successful save increments the server version; a pending review now covers
// an older version, even if the editor stays open instead of reloading.
export function reviewAfterSave(review: MeetingReview): MeetingReview {
  return review?.status === "pending" ? { ...review, stale: true } : review;
}

// Runs a review call so the panel never stays locked: `working` is always
// released and a rejected action becomes a message instead of a silent hang.
export async function runReviewCall<T extends { ok: boolean }>(
  setWorking: (working: boolean) => void,
  call: () => Promise<T>,
): Promise<T | { ok: false; message: string }> {
  setWorking(true);
  try {
    return await call();
  } catch {
    return {
      ok: false,
      message: "No se pudo completar. Revisá tu conexión y probá de nuevo.",
    };
  } finally {
    setWorking(false);
  }
}
