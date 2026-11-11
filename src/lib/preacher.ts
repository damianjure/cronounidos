import { z } from "zod";

// One row of message_preachers(org): the database already removed the name
// when the caller may not see a hidden preacher.
export const preacherRows = z.array(
  z.object({
    messageId: z.uuid(),
    hidden: z.boolean(),
    personId: z.uuid().nullable(),
    name: z.string().nullable(),
  }),
);
export type PreacherEntry = z.infer<typeof preacherRows>[number];

/** Line shown under a Mensaje item: «Predicador: Ana» or just «Predicador». */
export function preacherText(entry: PreacherEntry | undefined) {
  if (!entry) return undefined;
  if (entry.name) return `Predicador: ${entry.name}`;
  return entry.hidden ? "Predicador" : undefined;
}
