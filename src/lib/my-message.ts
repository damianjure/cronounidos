import { z } from "zod";
import { safeUrl } from "@/lib/editor/model";

/** The messages the viewer preaches in one meeting (`my_meeting_messages`). */
export const myMessages = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    slidesUrl: z.string().nullable(),
    /** Also used in a closed or team meeting: only Coordinación changes it. */
    locked: z.boolean(),
  }),
);
export type MyMessage = z.infer<typeof myMessages>[number];

export const myMessageInput = z.object({
  meetingId: z.uuid(),
  messageId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  slidesUrl: z.union([
    z.literal(""),
    // The same shape the database accepts (`messages_slides_url_check`).
    safeUrl.regex(/^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#][^\s@]*)?$/),
  ]),
});
