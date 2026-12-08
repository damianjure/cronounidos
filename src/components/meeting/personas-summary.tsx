import Link from "next/link";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/avatar";
import { StatusPill } from "@/components/status-pill";
import { initials } from "@/lib/avatar";
import { missingLine } from "@/lib/home-team";
import { teamTone } from "@/lib/team-tone";
import { readyLabel, readyPill, type TeamReadyRow } from "@/lib/team-ready";
import {
  coverageStateLabel,
  type coverageProgress,
} from "@/lib/staffing/coverage";
import {
  TALLY_LABEL,
  type TallyKey,
  type positionsSummary,
} from "@/lib/staffing/positions-summary";

type TeamRow = {
  id: string;
  name: string;
  /** Confirmed people (one face each) and the required places still open. */
  faces?: { id: string; name: string }[];
  open?: string[];
} & ReturnType<typeof coverageProgress>;

/** At most this many places (faces and holes) per row; the rest is «+N». */
const PLACES = 4;

/** What is still missing under the coverage words: nothing when complete. */
function missingDetail(team: TeamRow) {
  if (team.total === 0 || team.confirmed === team.total) return null;
  if (team.confirmed === 0) return "Nadie confirmó";
  return team.open?.length ? missingLine(team.open) : null;
}

/**
 * Option 7: a ring «n/m» in the team tone, the faces of who is confirmed and
 * one dashed hole per open place. The count is also said in words; the faces
 * are decorative because the line above already says what is missing.
 */
function CoverageRing({ team }: { team: TeamRow }) {
  return (
    <span
      className="coverage-ring"
      data-team={teamTone(team.id)}
      style={{ "--ring": `${team.percent}%` } as CSSProperties}
    >
      <span aria-hidden="true">
        {team.total ? `${team.confirmed}/${team.total}` : "–"}
      </span>
      <span className="visually-hidden">
        {team.confirmed} de {team.total} confirmados
      </span>
    </span>
  );
}

function CoverageFaces({ team }: { team: TeamRow }) {
  const faces = team.faces ?? [];
  const holes = Math.max(team.total - team.confirmed, 0);
  if (faces.length + holes === 0) return null;
  const shownFaces = faces.slice(0, PLACES);
  const shownHoles = Math.min(holes, PLACES - shownFaces.length);
  const rest = faces.length + holes - shownFaces.length - shownHoles;
  return (
    <span className="coverage-faces" aria-hidden="true">
      {shownFaces.map((face) => (
        <Avatar
          key={face.id}
          initials={initials("", "", face.name)}
          size="sm"
        />
      ))}
      {Array.from({ length: shownHoles }, (_, i) => (
        <span key={i} className="coverage-hole" />
      ))}
      {rest > 0 && <span className="coverage-more">+{rest}</span>}
    </span>
  );
}

/** Contenido del equipo (opción C): dos estados simples, sin contar de más. */
const contentLabel = (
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
  content,
  ready,
}: {
  summary: ReturnType<typeof positionsSummary>;
  critical: number;
  tally: Record<TallyKey, number>;
  selected: TallyKey | null;
  /** Where each number goes; the selected one goes back to the whole list. */
  hrefs: Record<TallyKey, string>;
  teams: TeamRow[];
  /** By team id; empty when this person cannot read the team's content. */
  content?: Map<string, { songs: number; material: string }>;
  /** «Equipo listo» by team: one pill per row instead of a second list. */
  ready?: TeamReadyRow[];
}) {
  const readyByTeam = new Map((ready ?? []).map((row) => [row.teamId, row]));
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
        className="filter-chips"
        id="personas-estado"
        aria-label="Filtrar puestos por respuesta"
      >
        {COUNTED.map((key) => (
          <Link
            key={key}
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
              className="reunion-row coverage-row"
              href={`#equipo-${team.id}`}
              data-state={team.color}
            >
              <CoverageRing team={team} />
              <span className="coverage-body">
                <span className="coverage-name">
                  {team.name}
                  {readyByTeam.get(team.id) && (
                    <>
                      {" "}
                      <StatusPill
                        tone={readyPill(readyByTeam.get(team.id)!.state).tone}
                        icon={readyPill(readyByTeam.get(team.id)!.state).icon}
                      >
                        {readyLabel(readyByTeam.get(team.id)!)}
                      </StatusPill>
                    </>
                  )}
                </span>
                {/* The coverage color always comes with its words. */}
                <span className="coverage-line">
                  {coverageStateLabel(team)}
                </span>
                {(missingDetail(team) ||
                  contentLabel(content?.get(team.id))) && (
                  <small>
                    {[missingDetail(team), contentLabel(content?.get(team.id))]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                )}
                <CoverageFaces team={team} />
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
