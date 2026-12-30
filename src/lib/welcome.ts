import { z } from "zod";
import { levelLabel, specialRoles } from "@/lib/area-roles";

// First entry (U14): how the account was set up and the next assignment.
export const welcome = z.object({
  seen: z.boolean(),
  special: z.enum(specialRoles).nullable(),
  areas: z.array(
    z.object({
      team: z.string(),
      level: z.enum(["responsible", "collaborator"]),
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

const LEVEL_LABEL = {
  responsible: levelLabel("responsible"),
  collaborator: levelLabel("collaborator"),
} as const;
const SPECIAL_LABEL = {
  consulta: "Pastor",
  admin: "Admin",
} as const;

const list = new Intl.ListFormat("es", { type: "conjunction" });

/** «Entrás como Responsable de Música e Integrante de Sonido.» */
export function welcomeLine(w: Welcome) {
  const as = (["responsible", "collaborator"] as const).flatMap((level) => {
    const teams = w.areas.filter((a) => a.level === level).map((a) => a.team);
    return teams.length ? `${LEVEL_LABEL[level]} de ${list.format(teams)}` : [];
  });
  return `Entrás como ${list.format([...(w.special ? [SPECIAL_LABEL[w.special]] : []), ...as])}.`;
}

// Only worth showing when the person has never dismissed it and there is a
// role or an area to say. The next assignment lives in «Tu próximo paso», not
// here, so it alone does not warrant the card.
export function showWelcome(w: Welcome | null) {
  return !!w && !w.seen && (!!w.special || w.areas.length > 0);
}
