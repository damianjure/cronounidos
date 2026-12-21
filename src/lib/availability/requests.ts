import { z } from "zod";

/** Rows of `list_my_availability_requests`. */
export const availabilityRequests = z.array(
  z.object({
    team_id: z.uuid(),
    team_name: z.string(),
    date: z.string(),
    answer: z.enum(["can", "cannot", "pending"]),
    auto_absence: z.boolean(),
    responded_at: z.string().nullable(),
    role_name: z.string().nullish(),
  }),
);
export type AvailabilityRequest = z.infer<typeof availabilityRequests>[number];

/** A team's question with every day still waiting (one item, not one per day). */
export type AvailabilityAskGroup = AvailabilityRequest & {
  days: AvailabilityRequest[];
};

/**
 * The days that still wait for an answer, one entry per team asking: the first
 * day leads and `days` holds all of them in date order. An answered day or an
 * absence already loaded is not asked again.
 */
export function pendingByTeam(rows: AvailabilityRequest[]) {
  const groups = new Map<string, AvailabilityRequest[]>();
  for (const r of rows) {
    if (r.answer !== "pending" || r.auto_absence) continue;
    groups.set(r.team_id, [...(groups.get(r.team_id) ?? []), r]);
  }
  return [...groups.values()].map((days) => {
    const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
    return { ...sorted[0], days: sorted } satisfies AvailabilityAskGroup;
  });
}
