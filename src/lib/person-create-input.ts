import { z } from "zod";
import { contactInput } from "./contact-input";
import { personInput } from "./directory-input";
import { birthdayInput, noteInput } from "./person-private";
const unique = (values: string[]) => new Set(values).size === values.length;
export const accessSpecialRole = z.enum(["admin", "consulta"]);
export const accessLevel = z.enum(["responsible", "collaborator", "viewer"]);
export const personCreateInput = z
  .object({
    requestId: z.uuid(),
    firstName: personInput.shape.first_name,
    lastName: personInput.shape.last_name,
    active: z.boolean(),
    email: contactInput.shape.email,
    phone: contactInput.shape.phone,
    birthday: birthdayInput.nullable().default(null),
    note: noteInput.nullable().default(null),
    teams: z
      .array(
        z.object({
          teamId: z.uuid(),
          roleIds: z.array(z.uuid()).max(20).refine(unique),
        }),
      )
      .max(50)
      .refine((items) => unique(items.map((t) => t.teamId))),
    access: z
      .object({
        email: contactInput.shape.email,
        special: accessSpecialRole.nullable().default(null),
        levels: z
          .array(z.object({ teamId: z.uuid(), level: accessLevel }))
          .max(50)
          .default([]),
      })
      .strict()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    const levels = data.access?.levels ?? [];
    if (
      !unique(levels.map((l) => l.teamId)) ||
      levels.some((l) => !data.teams.some((t) => t.teamId === l.teamId))
    )
      ctx.addIssue({
        code: "custom",
        path: ["access"],
        message: "Elegí niveles solo en equipos de la persona, uno por equipo.",
      });
  });
export type PersonCreateResult = import("./ux-forms").FormResult & {
  personId?: string;
  requestId?: string;
};
