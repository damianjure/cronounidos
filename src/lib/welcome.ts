import { z } from "zod";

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
  responsible: "Responsable",
  collaborator: "Colabora",
  viewer: "Solo ve",
} as const;
export const SPECIAL_LABEL = {
  production: "Producción",
  consulta: "Consulta",
  admin: "Admin",
} as const;

// Only worth showing when the person has never dismissed it and there is
// something to say.
export function showWelcome(w: Welcome | null) {
  return !!w && !w.seen && (!!w.special || w.areas.length > 0 || !!w.next);
}
