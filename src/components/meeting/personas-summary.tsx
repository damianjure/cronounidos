import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import {
  coverageStateLabel,
  type coverageProgress,
} from "@/lib/staffing/coverage";
import {
  TALLY_LABEL,
  type TallyKey,
  type positionsSummary,
} from "@/lib/staffing/positions-summary";

type TeamRow = { id: string; name: string } & ReturnType<
  typeof coverageProgress
>;

const COUNTED: TallyKey[] = ["confirmed", "pending", "unavailable"];

/**
 * «5 de 7 confirmados», the three numbers (Confirman · Pendientes · No pueden)
 * that filter the list of posts, the posts nobody holds and the coverage of
 * each team. Coverage is the existing rule; it does not say a team is ready.
 */
export function PersonasSummary({
  summary,
  critical,
  tally,
  selected,
  hrefs,
  teams,
}: {
  summary: ReturnType<typeof positionsSummary>;
  critical: number;
  tally: Record<TallyKey, number>;
  selected: TallyKey | null;
  /** Where each number goes; the selected one goes back to the whole list. */
  hrefs: Record<TallyKey, string>;
  teams: TeamRow[];
}) {
  return (
    <>
      <section className="people-summary" aria-label="Resumen de puestos">
        <div>
          <strong>
            {summary ? summary.headline : "Sin puestos requeridos"}
          </strong>
          {summary?.missing && <small>{summary.missing}</small>}
        </div>
        {critical > 0 && (
          <StatusPill tone="bad" icon="alert">
            {critical === 1 ? "1 crítico" : `${critical} críticos`}
          </StatusPill>
        )}
      </section>
      <nav
        className="schedule-periods"
        id="personas-estado"
        aria-label="Filtrar puestos por respuesta"
      >
        {COUNTED.map((key) => (
          <Link
            key={key}
            className="button button-outline"
            href={hrefs[key]}
            aria-current={selected === key ? "page" : undefined}
          >
            {TALLY_LABEL[key]} <strong>{tally[key]}</strong>
          </Link>
        ))}
      </nav>
      {tally.vacant > 0 && (
        <p>
          <Link
            href={hrefs.vacant}
            aria-current={selected === "vacant" ? "page" : undefined}
          >
            {tally.vacant === 1
              ? "1 puesto sin asignar"
              : `${tally.vacant} puestos sin asignar`}
          </Link>
        </p>
      )}
      {teams.length > 0 && (
        <section aria-labelledby="personas-equipos">
          <h2 id="personas-equipos" className="reunion-kicker">
            Estado por equipo
          </h2>
          {teams.map((team) => (
            <a
              key={team.id}
              className="reunion-row"
              href={`#equipo-${team.id}`}
              data-state={team.color}
            >
              <span>
                {team.name}
                <small>
                  {team.confirmed} de {team.total} puestos requeridos
                  confirmados · {coverageStateLabel(team)}
                </small>
              </span>
              <span className="reunion-go" aria-hidden="true">
                ›
              </span>
            </a>
          ))}
        </section>
      )}
    </>
  );
}
