import { z } from "zod";

// Individual faculties of an Integrante (V2 · S4): off by default, managed by the
// team Responsable or Administración. The database decides who may set them
// (`set_member_faculty`); this only names them and shapes the form.
export type Faculty = "assign" | "confirm" | "edit_roles" | "operate_live";

const all: { key: Faculty; label: string }[] = [
  { key: "assign", label: "Puede asignar" },
  { key: "confirm", label: "Puede confirmar a otros" },
  { key: "edit_roles", label: "Puede editar funciones" },
  { key: "operate_live", label: "Puede controlar el vivo" },
];

/** The live control exists only in the Programa team. */
export function facultiesFor(programTeam: boolean) {
  return all.filter((f) => programTeam || f.key !== "operate_live");
}

export function facultyLabel(key: string) {
  return all.find((f) => f.key === key)?.label ?? key;
}

/** One on/off per faculty of that team: unchecked means off. */
export function facultyChanges(checked: string[], programTeam: boolean) {
  return facultiesFor(programTeam).map((f) => ({
    faculty: f.key,
    enabled: checked.includes(f.key),
  }));
}

const help: Record<Faculty, string> = {
  assign:
    "Permite asignar personas a los puestos de las reuniones de este equipo.",
  confirm:
    "Permite confirmar o desconfirmar la participación de otras personas del equipo.",
  edit_roles: "Permite crear y editar las funciones (roles) del equipo.",
  operate_live:
    "Permite controlar el vivo de las reuniones: avanzar, pausar y cerrar.",
};

/** What a faculty allows, shown before turning it on. */
export function facultyHelp(key: string) {
  return help[key as Faculty] ?? "";
}

export const facultyHistorySchema = z.array(
  z.object({
    userId: z.uuid(),
    userName: z.string().nullable(),
    faculty: z.string(),
    action: z.enum(["enabled", "disabled"]),
    actorId: z.uuid().nullable(),
    actorName: z.string().nullable(),
    at: z.string(),
  }),
);
export type FacultyEvent = z.infer<typeof facultyHistorySchema>[number];

const dayFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** «Ana: se activó «Puede asignar» · Beto · 13/11/2026». */
export function facultyEventLine(e: FacultyEvent) {
  const who = e.userName ?? "Una persona";
  const verb = e.action === "enabled" ? "se activó" : "se desactivó";
  const author = e.actorName ?? "sin autor registrado";
  return `${who}: ${verb} «${facultyLabel(e.faculty)}» · ${author} · ${dayFormat.format(new Date(e.at))}`;
}
