import Link from "next/link";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/avatar";
import { StatusPill } from "@/components/status-pill";
import { initials } from "@/lib/avatar";
import { missingLine } from "@/lib/home-team";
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
  if (team.confirmed === 0) return "Sin confirmados";
  return team.open?.length ? missingLine(team.open) : null;
}

/**
 * Option 7: a ring «n/m» in the team tone, the faces of who is confirmed and
 * one dashed hole per open place. The count is also said in words; the faces
 * are decorative because the line above already says what is missing.
 */
function CoverageRing({ team, tone }: { team: TeamRow; tone: number }) {
  return (
    <span
      className="coverage-ring"
      data-team={tone}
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
 * that filter the list of posts (the same required posts as the headline), the
 * posts nobody holds and the coverage of each team. Coverage is the existing rule; it does not say a team is ready.
 */
export function PersonasSummary({
  summary,
  critical,
  tally,
  optional = 0,
  selected,
  hrefs,
}: {
  summary: ReturnType<typeof positionsSummary>;
  critical: number;
  tally: Record<TallyKey, number>;
  /** Optional posts: they are in none of the numbers, so they are said apart. */
  optional?: number;
  selected: TallyKey | null;
  /** Where each number goes; the selected one goes back to the whole list. */
  hrefs: Record<TallyKey, string>;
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
      {optional > 0 && (
        <p className="muted">
          {optional === 1
            ? "Y 1 puesto opcional, que no cuenta."
            : `Y ${optional} puestos opcionales, que no cuentan.`}
        </p>
      )}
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
    </>
  );
}

/**
 * Personas, 08/12/2026 (owner): one list of teams. This is the folded row of a
 * team: the ring, the name as a pill in the team tone, «Equipo listo», the
 * coverage in words, what is missing and the faces. Opening it shows the posts.
 */
export function TeamCoverageHead({
  team,
  tone,
  ready,
  content,
}: {
  team: TeamRow;
  tone: number;
  ready?: TeamReadyRow;
  content?: { songs: number; material: string };
}) {
  const detail = [missingDetail(team), contentLabel(content)].filter(Boolean);
  return (
    <div className="coverage-row" data-state={team.color}>
      <CoverageRing team={team} tone={tone} />
      <div className="coverage-body">
        <div className="coverage-name">
          <h2 className="team-tone-pill" data-team={tone}>
            {team.name}
          </h2>
          {ready && (
            <StatusPill
              tone={readyPill(ready.state).tone}
              icon={readyPill(ready.state).icon}
            >
              {readyLabel(ready)}
            </StatusPill>
          )}
        </div>
        {/* The coverage color always comes with its words. */}
        <span className="coverage-line">{coverageStateLabel(team)}</span>
        {detail.length > 0 && <small>{detail.join(" · ")}</small>}
        <CoverageFaces team={team} />
      </div>
    </div>
  );
}
