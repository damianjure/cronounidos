import { z } from "zod";

/** The fields of a habitual meeting, read the same way wherever it is saved. */
export function meetingBaseInput(form: FormData) {
  const id = String(form.get("id") || "");
  const team = String(form.get("teamId") || "");
  return z
    .object({
      id: z.union([z.uuid(), z.literal("")]),
      team: z.union([z.uuid(), z.literal("")]),
      name: z.string().trim().min(1).max(120),
      weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1).max(7),
      start: z.string().regex(/^\d{2}:\d{2}$/),
    })
    .safeParse({
      id,
      team,
      name: form.get("name"),
      weekdays: form.getAll("weekday"),
      start: form.get("start"),
    });
}

export const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
