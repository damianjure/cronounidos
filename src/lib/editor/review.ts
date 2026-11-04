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

export const PENDING_LABEL = "En espera de aprobación";
export const SENT_MESSAGE =
  "Enviado. En espera de aprobación de Responsable de Programa.";

// What the review area of the editor shows. Whoever can publish reviews what
// is pending (publishing itself stays on the «Publicar» button); whoever
// cannot publish sends the draft. Sending needs the draft saved first.
export function reviewPanelState({
  canPublish,
  review,
  dirty,
  busy,
  blockCount,
}: {
  canPublish: boolean;
  review: MeetingReview;
  dirty: boolean;
  busy: boolean;
  blockCount: number;
}) {
  const pending = review?.status === "pending";
  const returned = review?.status === "returned";
  // The sender may resend a pending review whose draft changed since sending:
  // the database refreshes the covered version without repeating the notice.
  const resubmit = pending && Boolean(review?.stale);
  return {
    showSubmit: !canPublish && (!pending || resubmit),
    resubmit: !canPublish && resubmit,
    submitDisabled: busy || dirty || blockCount === 0,
    submitNote: dirty
      ? "Guardá el borrador antes de enviarlo a revisión."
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
