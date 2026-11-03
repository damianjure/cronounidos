import { z } from "zod";
import { contactInput } from "./contact-input";
import { personInput } from "./directory-input";
import { birthdayInput, noteInput } from "./person-private";
const unique = (values: string[]) => new Set(values).size === values.length;
export const requestedRole = z.enum([
  "member",
  "leader",
  "editor",
  "planner",
  "admin",
]);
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
        role: requestedRole,
        email: contactInput.shape.email,
        teamId: z.uuid().nullable(),
      })
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      data.access?.role === "leader" &&
      !data.teams.some((t) => t.teamId === data.access?.teamId)
    )
      ctx.addIssue({
        code: "custom",
        path: ["access"],
        message: "Elegí un equipo de la persona para el responsable.",
      });
  });
export type PersonCreateResult = import("./ux-forms").FormResult & {
  personId?: string;
  requestId?: string;
};
