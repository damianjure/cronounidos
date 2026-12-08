import type { ReactNode } from "react";
import { ErrorState } from "@/components/error-state";
import { AttendanceRow } from "@/components/cierre/attendance-row";
import type { NonTeamAttendance } from "@/lib/cierre-participation";
import type { CierreTeamsData } from "@/lib/cierre-teams";
import { teamTone } from "@/lib/team-tone";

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

const attendanceOf = (team: Team) =>
  team.attendance?.kind === "loaded" ? team.attendance.data : [];
const tasksOf = (team: Team) =>
  team.tasks?.kind === "loaded" ? team.tasks.data.tasks : [];

function hasContent(team: Team) {
  return (
    team.positions.length > 0 ||
    tasksOf(team).length > 0 ||
    attendanceOf(team).length > 0 ||
    team.attendance?.kind === "failure"
  );
}

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function summaryLabel(
  rows: { state: string | null }[],
  positions: number,
  tasks: number,
) {
  if (rows.length) {
    const corrected = rows.filter((row) => row.state).length;
    const people = count(rows.length, "persona", "personas");
    const fixed = count(corrected, "corregida", "corregidas");
    // With a correction the words «persona(s)» go, so it fits on one line;
    // screen readers still get the full wording.
    return corrected
      ? { short: `${rows.length} · ${fixed}`, full: `${people}, ${fixed}` }
      : { short: people };
  }
  return {
    short: positions
      ? count(positions, "puesto", "puestos")
      : count(tasks, "tarea", "tareas"),
  };
}

function Fold({
  id,
  title,
  state,
  tone,
  open,
  children,
}: {
  id: string;
  title: string;
  state: { short: string; full?: string };
  /** The team's tone; none (guests and participants) is a neutral pill. */
  tone?: number;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-labelledby={id}>
      <details className="team-accordion person-row" open={open}>
        <summary>
          <h3 className="team-tone-pill" data-team={tone} id={id}>
            {title}
          </h3>
          <span className="muted">
            {state.full ? (
              <>
                <span aria-hidden="true">{state.short}</span>
                <span className="sr-only">{state.full}</span>
              </>
            ) : (
              state.short
            )}
          </span>
        </summary>
        {children}
      </details>
    </section>
  );
}

function TeamFold({
  id,
  team,
  tone,
  open,
}: {
  id: string;
  team: Team;
  tone: number;
  open: boolean;
}) {
  const rows = attendanceOf(team);
  const tasks = tasksOf(team);
  const roles = new Map<string, string[]>();
  for (const p of team.positions)
    if (p.assignment)
      roles.set(p.assignment.personId, [
        ...(roles.get(p.assignment.personId) ?? []),
        p.role,
      ]);
  const uncovered = team.positions.filter((p) => !p.assignment).length;
  return (
    <Fold
      id={`cierre-team-${team.id}`}
      title={team.name}
      tone={tone}
      state={summaryLabel(rows, team.positions.length, tasks.length)}
      open={open || team.attendance?.kind === "failure"}
    >
      {team.attendance?.kind === "failure" && (
        <p className="notice error" role="alert">
          No se pudo cargar la participación de {team.name}.
        </p>
      )}
      {rows.length > 0 ? (
        <>
          <ul className="tap-list" aria-label={`Participación de ${team.name}`}>
            {rows.map((row) => (
              <AttendanceRow
                key={row.personId}
                row={row}
                lead={roles.get(row.personId)?.join(", ")}
                target={{
                  meetingId: id,
                  teamId: team.id,
                  personId: row.personId,
                }}
              />
            ))}
          </ul>
          {uncovered > 0 && (
            <p className="muted">
              {count(
                uncovered,
                "puesto quedó sin cubrir",
                "puestos quedaron sin cubrir",
              )}
            </p>
          )}
        </>
      ) : (
        team.positions.length > 0 && (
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
        )
      )}
      {tasks.length > 0 && (
        <ul className="member-list" aria-label={`Tareas de ${team.name}`}>
          {tasks.map((t) => (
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
    </Fold>
  );
}

const NON_TEAM = [
  ["participant", "participants", "Participantes"],
  ["guest", "guests", "Invitados"],
] as const;

/**
 * Once the meeting is over this is «Participación»: one closed fold per team
 * (and one for guests and participants), one row per person. Before that it
 * lists puestos and tareas. Every part is drawn only when its own read
 * answered: a «Forbidden» is silence (never an error and never «nadie
 * asistió»), and the form is offered only for a row that was read.
 */
export function CierreTeams({
  id,
  data,
  team: scoped,
  finished,
  nonTeam,
  tones,
}: {
  id: string;
  data: CierreTeamsData;
  team: boolean;
  finished: boolean;
  nonTeam?: NonTeamAttendance | null;
  /** Tone of every team of the church (as in Personas); null falls back to the id's. */
  tones?: Map<string, number> | null;
}) {
  const shown = data.teams.filter(hasContent);
  const others = NON_TEAM.filter(([, key]) => nonTeam?.[key].length);
  const failed = data.directoryFailed || data.positionsFailed;
  if (!shown.length && !others.length && !failed) return null;
  const canRecord =
    others.length > 0 || shown.some((team) => attendanceOf(team).length > 0);
  return (
    <section className="stack cierre-teams" aria-labelledby="cierre-teams">
      <h2 id="cierre-teams">
        {scoped
          ? "Participación de tu equipo"
          : finished
            ? "Participación"
            : "Por equipo"}
      </h2>
      {canRecord && (
        <p className="muted">
          Los confirmados cuentan como presentes. Corregí lo que fue distinto.
        </p>
      )}
      {failed && (
        <p className="notice error" role="alert">
          No se pudo cargar{" "}
          {data.directoryFailed
            ? "la lista de equipos"
            : "el detalle de puestos"}
          . Reintentá en un rato.
        </p>
      )}
      {shown.map((team) => (
        <TeamFold
          key={team.id}
          id={id}
          team={team}
          tone={tones?.get(team.id) ?? teamTone(team.id)}
          open={scoped && shown.length === 1}
        />
      ))}
      {others.map(([kind, key, title]) => {
        const rows = nonTeam![key];
        return (
          <Fold
            key={kind}
            id={`cierre-${kind}`}
            title={title}
            state={summaryLabel(rows, 0, 0)}
          >
            <ul className="tap-list" aria-label={title}>
              {rows.map((row) => (
                <AttendanceRow
                  key={row.id}
                  row={row}
                  lead={row.kind === "group" ? "Grupo" : undefined}
                  target={{ meetingId: id, kind, attendeeId: row.id }}
                />
              ))}
            </ul>
          </Fold>
        );
      })}
    </section>
  );
}

export function NonTeamFailure() {
  return (
    <ErrorState title="No se pudo cargar la participación de participantes e invitados" />
  );
}
