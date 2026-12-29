import { cache } from "react";
import Link from "next/link";
import { TeamDot } from "@/components/team-dot";
import { ChevronRight } from "lucide-react";
import { originQuery } from "@/lib/back-to";
import { requireAccess } from "@/lib/auth";
import { loadPersonasNav } from "@/lib/meeting-nav";
import { loadTeamNotes } from "@/lib/staffing/team-notes-board";

/**
 * «Contenido por equipo» on the Programa tabs (editor and consult view): one row
 * per team of this person with its blocks, linking to the team's own page where
 * notes, fields, links and responsibles are edited. Teams without blocks stay
 * folded so the list is only as long as the content. Moved from Personas
 * (02/12/2026): it is about the content of the meeting, not about who serves.
 * A read that does not answer for a team leaves that row out.
 */
type TeamContentRow = { team: { id: string; name: string }; blocks: number };

/**
 * The rows of the section, once per request: the editor starts it before its
 * own reads so it does not wait for them (only read during render, never in
 * an action, so it cannot hold a value from before a write).
 */
export const loadTeamContentRows = cache(
  async (id: string): Promise<TeamContentRow[]> => {
    const outcome = await loadPersonasNav(id);
    if (outcome.kind !== "loaded" || outcome.data.teams.length === 0) return [];
    const access = await requireAccess();
    if (access.state !== "approved") return [];
    return (
      await Promise.all(
        outcome.data.teams.map(async (team) => {
          const notes = await loadTeamNotes(access, id, team.id).catch(
            () => null,
          );
          return notes ? { team, blocks: notes.snapshot.blocks.length } : null;
        }),
      )
    ).filter((row): row is TeamContentRow => row !== null);
  },
);

export async function ProgramaTeamContent({
  id,
  volver,
}: {
  id: string;
  /** Where the meeting was opened from: kept on the team's page. */
  volver?: string;
}) {
  const origin = originQuery(volver);
  const rows = await loadTeamContentRows(id);
  if (rows.length === 0) return null;
  const filled = rows.filter((row) => row.blocks > 0);
  const empty = rows.filter((row) => row.blocks === 0);
  const list = (items: typeof rows) => (
    <ul className="team-content-list">
      {items.map(({ team, blocks }) => (
        <li key={team.id}>
          <Link
            className="team-content-link"
            href={`/cronograma/${id}/equipos/${team.id}${origin}`}
          >
            <TeamDot team={team.name} />
            <span className="tap-row-text">
              <strong>{team.name}</strong>
              <small>
                {blocks} {blocks === 1 ? "actividad" : "actividades"}
              </small>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
  const foldTitle = filled.length
    ? empty.length === 1
      ? "Ver el otro equipo"
      : `Ver los otros ${empty.length} equipos`
    : empty.length === 1
      ? "Ver el equipo"
      : `Ver los ${empty.length} equipos`;
  return (
    <section className="panel" aria-labelledby="programa-contenido-equipo">
      <h2 id="programa-contenido-equipo">Contenido por equipo</h2>
      {filled.length > 0 && list(filled)}
      {empty.length > 0 && (
        <details className="team-content-more">
          <summary>{foldTitle}</summary>
          {list(empty)}
        </details>
      )}
    </section>
  );
}
