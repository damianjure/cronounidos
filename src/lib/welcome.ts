import { z } from "zod";
import { levelLabel } from "@/lib/area-roles";

// First entry (U14): how the account was set up and the next assignment.
export const welcome = z.object({
  seen: z.boolean(),
  special: z.enum(["production", "consulta", "admin"]).nullable(),
  areas: z.array(
    z.object({
      team: z.string(),
      level: z.enum(["responsible", "collaborator", "viewer"]),
    }),
  ),
  next: z
    .object({
      meetingId: z.uuid(),
      title: z.string(),
      date: z.string(),
      detail: z.string(),
    })
    .nullable(),
});
export type Welcome = z.infer<typeof welcome>;

export const LEVEL_LABEL = {
  responsible: levelLabel("responsible"),
  collaborator: levelLabel("collaborator"),
  viewer: levelLabel("viewer"),
} as const;
export const SPECIAL_LABEL = {
  production: "Producción",
  consulta: "Consulta",
  admin: "Admin",
} as const;

// Only worth showing when the person has never dismissed it and there is a
// role or an area to say. The next assignment lives in «Tu próximo paso», not
// here, so it alone does not warrant the card.
export function showWelcome(w: Welcome | null) {
  return !!w && !w.seen && (!!w.special || w.areas.length > 0);
}
