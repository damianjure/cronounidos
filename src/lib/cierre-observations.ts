import { z } from "zod";
import { readCierreSection } from "@/lib/cierre-read";
import type { ApprovedAccess } from "@/lib/staffing/board";

const observations = z.array(
  z.object({
    id: z.uuid(),
    blockKey: z.string().nullable(),
    body: z.string(),
    createdAt: z.string(),
    author: z.string(),
  }),
);
export type MeetingObservations = z.infer<typeof observations>;

export function readMeetingObservations(access: ApprovedAccess, id: string) {
  return readCierreSection(
    () => access.client.rpc("list_meeting_observations", { p_meeting: id }),
    observations,
  );
}
