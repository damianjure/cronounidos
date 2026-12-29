export type FirstMeetingInput = {
  /** Null when the read failed: the step is left out instead of guessing. */
  roles: { count: number; teams: number } | null;
  /** Teams without roles that this person cannot edit. */
  lockedTeams: string[];
  canEditRoles: boolean;
  people: number | null;
  canAddPeople: boolean;
  draft: { id: string; activities: number; positions: number } | null;
  date: string;
};

type FirstStep = { name: string; detail: string; done: boolean };

/** The Sunday after `today` (YYYY-MM-DD). */
export function nextSunday(today: string) {
  const day = new Date(`${today}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + (7 - day.getUTCDay() || 7));
  return day.toISOString().slice(0, 10);
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function joined(names: string[]) {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
}

/**
 * «Tu primera reunión»: the four steps with their state, and one button for
 * the first missing step this person can do.
 */
export function firstMeetingCard(input: FirstMeetingInput) {
  const { roles, people, draft, lockedTeams } = input;
  const steps: FirstStep[] = [];
  const rolesDone = !!roles && roles.count > 0;
  const peopleDone = people !== null && people > 1;
  if (roles)
    steps.push({
      name: "Funciones de los equipos",
      done: rolesDone,
      detail: rolesDone
        ? `${plural(roles.count, "función", "funciones")} en ${plural(roles.teams, "equipo", "equipos")}`
        : lockedTeams.length
          ? `${joined(lockedTeams)}: ${lockedTeams.length === 1 ? "la" : "las"} carga Admin o su responsable`
          : "Qué hace cada persona",
    });
  if (people !== null)
    steps.push({
      name: "Personas",
      done: peopleDone,
      detail: peopleDone ? `${people} cargadas` : "Solo vos por ahora",
    });
  steps.push({
    name: "Reunión",
    done: !!draft && draft.activities > 0,
    detail: draft
      ? `${plural(draft.activities, "actividad", "actividades")} · ${plural(draft.positions, "puesto", "puestos")}`
      : "Actividades y puestos",
  });
  steps.push({ name: "Publicar", done: false, detail: "Recién ahí se avisa" });
  const action =
    roles && !rolesDone && input.canEditRoles
      ? { label: "Cargar las funciones", href: "/personas/roles" }
      : people !== null && !peopleDone && input.canAddPeople
        ? { label: "Cargar personas", href: "/personas/cargar" }
        : draft
          ? { label: "Seguir armando", href: `/cronograma/${draft.id}` }
          : {
              label: "Armar la reunión",
              href: `/cronograma/nueva?date=${input.date}&volver=inicio`,
            };
  return { steps, action };
}
