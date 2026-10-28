import { z } from "zod";

// «Ahora» on the anonymous agenda (U12): the server returns four columns and
// nothing else, so there is nothing to filter here, only to match.
export const publicNowRows = z.array(
  z.object({
    meeting_id: z.uuid(),
    activity: z.string(),
    sort_order: z.number().int(),
    is_free: z.boolean().optional(),
  }),
);
export type PublicNow = z.infer<typeof publicNowRows>;

export const nowKey = (meetingId: string, sortOrder: number) =>
  `${meetingId}:${sortOrder}`;

export function nowKeys(rows: PublicNow) {
  return new Set(rows.map((r) => nowKey(r.meeting_id, r.sort_order)));
}

// A failed or malformed response simply shows no «Ahora»: the agenda stays.
export function parsePublicNow(data: unknown) {
  const parsed = publicNowRows.safeParse(data);
  return parsed.success ? nowKeys(parsed.data) : new Set<string>();
}
