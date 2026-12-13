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

/** What the usual meeting brings, when the screen asks for it. */
export function meetingBaseDefaults(form: FormData) {
  if (!form.get("defaults")) return null;
  const optional = z.union([z.uuid(), z.literal("")]);
  return z
    .object({
      title: z.string().trim().max(200),
      type: optional,
      template: optional,
      teams: z.array(z.uuid()).max(200),
    })
    .safeParse({
      title: form.get("meetingTitle") ?? "",
      type: form.get("meetingTypeId") ?? "",
      template: form.get("templateId") ?? "",
      teams: form.getAll("teamIds"),
    });
}

/** What to tell the person about the first field that failed. */
export function meetingBaseProblem(input: ReturnType<typeof meetingBaseInput>) {
  const field = input.error?.issues[0]?.path[0];
  if (field === "name") return "Escribí un nombre.";
  if (field === "weekdays") return "Elegí al menos un día.";
  if (field === "start") return "Elegí una hora de inicio.";
  return "Los datos enviados no son válidos.";
}

export const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
