import { ErrorState } from "@/components/error-state";
import {
  AttendanceHelp,
  TeamAttendanceForms,
} from "@/components/cierre/attendance";
import type { CierreTeamsData } from "@/lib/cierre-teams";

const STATUS = {
  confirmed: "Confirmado",
  pending: "Pendiente",
  unavailable: "No puede",
  unsure: "Aún no sabe",
} as const;
const PRIORITY = {
  critical: "crítico",
  required: "requerido",
  optional: "opcional",
} as const;

type Team = CierreTeamsData["teams"][number];

function hasContent(team: Team) {
  return (
    team.positions.length > 0 ||
    (team.tasks?.kind === "loaded" && team.tasks.data.tasks.length > 0) ||
    (team.attendance?.kind === "loaded" && team.attendance.data.length > 0) ||
    team.attendance?.kind === "failure"
  );
}

/**
 * «Por equipo»: puestos, tareas and participation of each team. Every part is
 * drawn only when its own read answered: a «Forbidden» is silence (never an
 * error and never «nadie asistió»), and the attendance form appears only after
 * its list was read, so the action is never offered blind.
 */
export function CierreTeams({
  id,
  data,
  team: scoped,
}: {
  id: string;
  data: CierreTeamsData;
  team: boolean;
}) {
  const shown = data.teams.filter(hasContent);
  if (!shown.length && !data.directoryFailed && !data.positionsFailed)
    return null;
  return (
    <section className="stack" aria-labelledby="cierre-teams">
      <h2 id="cierre-teams">
        {scoped ? "Participación de tu equipo" : "Por equipo"}
      </h2>
      {(data.directoryFailed || data.positionsFailed) && (
        <p className="notice error" role="alert">
          No se pudo cargar{" "}
          {data.directoryFailed
            ? "la lista de equipos"
            : "el detalle de puestos"}
          . Reintentá en un rato.
        </p>
      )}
      {shown.some(
        (team) =>
          team.attendance?.kind === "loaded" && team.attendance.data.length > 0,
      ) && (
        <details className="page-help">
          <summary>Cómo funciona</summary>
          <AttendanceHelp />
        </details>
      )}
      {shown.map((team) => (
        <section
          className="panel stack"
          key={team.id}
          aria-labelledby={`cierre-team-${team.id}`}
        >
          <h3 id={`cierre-team-${team.id}`}>{team.name}</h3>
          {team.positions.length > 0 && (
            <ul className="member-list" aria-label={`Puestos de ${team.name}`}>
              {team.positions.map((p) => (
                <li key={p.id}>
                  <strong>{p.role}</strong> ({PRIORITY[p.priority]}) ·{" "}
                  {p.assignment
                    ? `${p.assignment.personName} · ${STATUS[p.assignment.status]}`
                    : "Sin asignar"}
                </li>
              ))}
            </ul>
          )}
          {team.tasks?.kind === "loaded" &&
            team.tasks.data.tasks.length > 0 && (
              <ul className="member-list" aria-label={`Tareas de ${team.name}`}>
                {team.tasks.data.tasks.map((t) => (
                  <li key={t.id}>
                    {t.title} · {t.done ? "Hecha" : "Pendiente"}
                    {t.required ? " · necesaria" : ""}
                    {!t.assignees.some((a) => a.responsible) && !t.done
                      ? " · sin encargado"
                      : ""}
                  </li>
                ))}
              </ul>
            )}
          {team.attendance?.kind === "failure" && (
            <p className="notice error" role="alert">
              No se pudo cargar la participación de {team.name}.
            </p>
          )}
          {team.attendance?.kind === "loaded" &&
            team.attendance.data.length > 0 && (
              <TeamAttendanceForms
                id={id}
                teamId={team.id}
                rows={team.attendance.data}
              />
            )}
        </section>
      ))}
    </section>
  );
}

export function NonTeamFailure() {
  return (
    <ErrorState title="No se pudo cargar la participación de participantes e invitados" />
  );
}
