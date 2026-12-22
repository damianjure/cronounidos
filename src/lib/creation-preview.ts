import { minutesLabel } from "@/lib/live/model";
// «Se va a crear» (boceto H, 13/12/2026): what «Crear borrador» is about to make.
export type CreationPreview = {
  activities: number;
  minutes: number;
  posts: number;
  teamIds: string[];
  people: number;
  /** Who came in the copied meeting and cannot that day. */
  cannot: number;
};

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const list = (names: string[]) =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;

export function previewRows(
  preview: CreationPreview,
  teams: { id: string; name: string }[],
): [string, string][] {
  const { activities, minutes, posts, teamIds, people, cannot } = preview;
  const names = teams.filter((t) => teamIds.includes(t.id)).map((t) => t.name);
  const summary = [
    names.length ? count(names.length, "equipo", "equipos") : "",
    posts ? count(posts, "puesto", "puestos") : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return [
    activities
      ? [
          count(activities, "actividad", "actividades"),
          minutesLabel(minutes * 60),
        ]
      : ["Sin actividades", "Se arman después"],
    summary
      ? [summary, list(names) || "Sin equipos elegidos"]
      : ["Sin equipos ni puestos", "Se suman después"],
    [
      people
        ? count(people, "persona pendiente", "personas pendientes")
        : "Sin personas",
      cannot
        ? cannot === 1
          ? "1 no puede ese día: su puesto queda libre"
          : `${cannot} no pueden ese día: sus puestos quedan libres`
        : people
          ? "Se les pide confirmar"
          : "Se asignan después",
    ],
  ];
}
