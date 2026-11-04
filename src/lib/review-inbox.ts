import { z } from "zod";

// Rows of list_pending_reviews: drafts a Colabora sent that wait for whoever
// holds `publish`. Title and date only; the draft itself is read in the editor.
export const pendingReviewsSchema = z.array(
  z.object({
    meetingId: z.uuid(),
    title: z.string(),
    date: z.string(),
    submittedAt: z.string(),
    submittedBy: z.string().nullable(),
    stale: z.boolean(),
  }),
);
export type PendingReview = z.infer<typeof pendingReviewsSchema>[number];

export const pendingReviewNote = (review: Pick<PendingReview, "stale">) =>
  review.stale ? "Se editó después de enviarlo" : null;
