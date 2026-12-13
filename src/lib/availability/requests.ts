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
