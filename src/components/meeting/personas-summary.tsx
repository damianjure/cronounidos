import { TeamDot } from "@/components/team-dot";
import { StatusPill } from "@/components/status-pill";
import { missingLine } from "@/lib/home-team";
import type { teamCoverage } from "@/lib/staffing/positions-summary";
import type { TeamReadyRow } from "@/lib/team-ready";

type TeamRow = ReturnType<typeof teamCoverage>[number];

/** Contenido del equipo (opción C): dos estados simples, sin contar de más. */
export const contentLabel = (
  content: { songs: number; material: string } | undefined,
) => {
  if (!content) return null;
  const songs = content.songs > 0 ? "Con canciones" : "Sin canciones";
  const material =
    content.material === "prepared"
      ? "Material preparado"
      : content.material === "pending"
        ? "Material pendiente"
        : "Sin material";
  return `${songs} · ${material}`;
};

/** The one total of the screen: required posts confirmed, and what is urgent. */
export function PersonasSummary({
  confirmed,
  total,
  critical,
  optional = 0,
}: {
  confirmed: number;
  total: number;
  critical: number;
  /** Optional posts: they do not count, so they are said apart. */
  optional?: number;
}) {
  return (
    <section
      className="people-summary people-total"
      aria-label="Resumen de puestos"
    >
      <div className="people-total-head">
        <strong>
          {total
            ? `${confirmed} de ${total} puestos confirmados`
            : "Sin puestos requeridos"}
        </strong>
        {critical > 0 && (
          <StatusPill tone="bad" icon="alert">
            {critical === 1 ? "1 crítico" : `${critical} críticos`}
          </StatusPill>
        )}
      </div>
      {total > 0 && (
        <div className="home-progress team-progress" aria-hidden="true">
          <span style={{ width: `${(confirmed / total) * 100}%` }} />
        </div>
      )}
      {optional > 0 && (
        <small>
          {optional === 1
            ? "Y 1 puesto opcional, que no cuenta."
            : `Y ${optional} puestos opcionales, que no cuentan.`}
        </small>
      )}
    </section>
  );
}

const NOBODY = "Nadie confirmó";

type TeamPeople = { assigned: number; waiting: number };

/** Without required posts, its people in the activities say how it stands. */
function peopleLine(team: TeamRow, people?: TeamPeople) {
  if (people?.waiting) return `${people.waiting} sin responder`;
  if (people?.assigned) return "Todos respondieron";
  return team.posts ? "Sin puestos requeridos" : "Nadie asignado";
}

/** What a team still needs, in one line. */
function teamLine(team: TeamRow, ready?: TeamReadyRow, people?: TeamPeople) {
  if (team.total === 0) return peopleLine(team, people);
  if (team.open.length > 0)
    return team.confirmed === 0 && team.total > 1
      ? NOBODY
      : missingLine(team.open);
  if (ready?.state === "ready") return "Equipo listo";
  return ready ? "Falta marcar «Listo»" : "Todos confirmados";
}

/** The folded row of a team: its mark, what is missing, «n de m». */
export function TeamCoverageHead({
  team,
  ready,
  people,
}: {
  team: TeamRow;
  ready?: TeamReadyRow;
  people?: TeamPeople;
}) {
  const line = teamLine(team, ready, people);
  return (
    <>
      <TeamDot team={team.name} />
      <span className="place-text">
        <strong>{team.name}</strong>
        <small>{line}</small>
      </span>
      <span
        className="st"
        data-tone={
          !team.total ? "neutral" : team.open.length === 0 ? "ok" : "warn"
        }
      >
        {team.total ? (
          <>
            {team.confirmed} de {team.total}
            {/* The line already says it: not read twice. */}
            {line !== NOBODY && (
              <span className="visually-hidden"> confirmados</span>
            )}
          </>
        ) : (
          <span aria-hidden="true">—</span>
        )}
      </span>
    </>
  );
}
