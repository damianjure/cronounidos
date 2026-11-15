import { z } from "zod";
export const feedbackCategory = z.enum([
  "all_good",
  "problem",
  "pending",
  "suggestion",
]);
export const feedbackLabels: Record<
  z.infer<typeof feedbackCategory>,
  string
> = {
  all_good: "Todo bien",
  problem: "Hubo problema",
  pending: "Algo pendiente",
  suggestion: "Sugerencia",
};
export const feedbackSubmission = z.strictObject({
  requestId: z.uuid(),
  category: feedbackCategory,
  comment: z.string().trim().max(500).nullable(),
});
export const ownFeedbackRequests = z.array(
  z.strictObject({
    id: z.uuid(),
    meetingId: z.uuid(),
    title: z.string(),
    dueAt: z.iso.datetime({ offset: true }),
    submittedAt: z.iso.datetime({ offset: true }).nullable(),
    // D2: the author reads back what they sent (read-only).
    category: z.string().nullable().default(null),
    comment: z.string().nullable().default(null),
  }),
);
export const adminFeedbackRows = z.array(
  z.strictObject({
    requestId: z.uuid(),
    personId: z.uuid().nullable(),
    userId: z.uuid().nullable(),
    submittedAt: z.iso.datetime({ offset: true }).nullable(),
    category: feedbackCategory.nullable(),
    // PostgreSQL char_length counts Unicode code points, not UTF-16 units.
    comment: z
      .string()
      .refine((value) => [...value].length <= 500)
      .nullable(),
  }),
);
export function feedbackTotals(rows: z.infer<typeof adminFeedbackRows>) {
  return {
    requested: rows.length,
    submitted: rows.filter((r) => r.submittedAt !== null).length,
    categories: Object.fromEntries(
      feedbackCategory.options.map((category) => [
        category,
        rows.filter((r) => r.category === category).length,
      ]),
    ) as Record<z.infer<typeof feedbackCategory>, number>,
  };
}

// V2 E20 T2: menciones. `team:<id>` avisa y abre el envío a quienes de ese equipo
// trabajaron en la reunión; `responsible:<id>` al Responsable de ese equipo.
export type FeedbackMention = { kind: "team" | "responsible"; id: string };
export function mentionsFromForm(form: FormData): FeedbackMention[] {
  const seen = new Set<string>();
  const out: FeedbackMention[] = [];
  for (const raw of form.getAll("mention")) {
    const [kind, id] = String(raw).split(":");
    if (
      (kind !== "team" && kind !== "responsible") ||
      !z.uuid().safeParse(id).success ||
      seen.has(`${kind}:${id}`)
    )
      continue;
    seen.add(`${kind}:${id}`);
    out.push({ kind, id });
    if (out.length === 6) break;
  }
  return out;
}
export const mentionOptions = z.array(
  z.strictObject({ id: z.uuid(), name: z.string() }),
);
// Lo que leen quienes fueron mencionados (todo el envío, según P14).
export const mentionedFeedbackRows = z.array(
  z.strictObject({
    requestId: z.uuid(),
    meetingId: z.uuid(),
    title: z.string(),
    category: feedbackCategory,
    comment: z.string().nullable(),
    via: z.enum(["responsible", "team"]),
    submittedAt: z.iso.datetime({ offset: true }),
    author: z.string(),
  }),
);
