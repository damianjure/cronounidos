import { unstable_rethrow } from "next/navigation";
import { EnsayoInvitations } from "@/components/editor/ensayo-invitations";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { BackField } from "@/components/meeting/personas-back";
import { PersonasConfirmations } from "@/components/meeting/personas-confirmations";
import { PersonasParticipants } from "@/components/meeting/personas-participants";
import { PersonasSummary } from "@/components/meeting/personas-summary";
import { PersonasTeamNotes } from "@/components/meeting/personas-team-notes";
import { PositionsLeaders } from "@/components/meeting/positions-leaders";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsReplacements } from "@/components/meeting/positions-replacements";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { TeamReadyStrip } from "@/components/team/team-ready";
import { SubmitButton } from "@/components/submit-button";
import { requireAccess } from "@/lib/auth";
import { compactDate } from "@/lib/editor/presentation";
import { withLoadPermission } from "@/lib/load-outcome";
import {
  hasPersonasScreen,
  loadConfirmationScope,
  loadPersonasNav,
} from "@/lib/meeting-nav";
import { loadPositionsBoard } from "@/lib/staffing/board";
import { loadParticipantsBoard } from "@/lib/staffing/participants-board";
import {
  loadRehearsalInfo,
  loadRehearsalInvitations,
} from "@/lib/rehearsal-meeting";
import {
  personasError,
  personasSuccess,
} from "@/lib/staffing/personas-messages";
import {
  criticalOpen,
  parseTally,
  positionTally,
  positionsSummary,
  teamCoverage,
  type TallyKey,
} from "@/lib/staffing/positions-summary";
import { loadReplacementProposals } from "@/lib/staffing/proposals";
import { loadTeamNotes } from "@/lib/staffing/team-notes-board";
import { loadTeamReady } from "@/lib/team-ready";
import { z } from "zod";
import { retryAvailabilityLink } from "../puestos/actions";

export const metadata = { title: "Personas de la reunión" };

// A section that cannot be read says so; it never reads as «no access» and it
// does not take the other sections down with it.
type Attempt<T> = { value: T } | { failed: true };
async function attempt<T>(read: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { value: await read() };
  } catch (error) {
    unstable_rethrow(error);
    return { failed: true };
  }
}
const valueOf = <T,>(result: Attempt<T> | null): T | null =>
  result && "value" in result ? result.value : null;

type Query = {
  error?: string;
  ok?: string;
  disp?: string;
  guardada?: string;
  estado?: string;
  ver?: string;
  /** Plan 4.3: resultado de invitar, cancelar o retirar un equipo del ensayo. */
  ensayo?: string;
};

// Preparar · Personas: the whole staffing of one meeting in one screen.
// Resumen and state by team, posts by team (assign and replace in the same
// row), answers, the content of each team and the participants. Every section
// keeps the guard of the screen it came from; one that does not answer for this
// person is simply not drawn.
export default async function Personas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Query>;
}) {
  const { id } = await params;
  const query: Query = (await searchParams) ?? {};
  // Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): la
  // invitación de equipos de un ensayo es una sección de «Personas», así que la
  // pantalla se abre también para el Responsable del equipo dueño.
  // Una lectura fallida del ensayo no se disfraza de «no es un ensayo», pero
  // tampoco tumba la pantalla: el resto de «Personas» sigue su curso.
  const rehearsal = await loadRehearsalInfo(id).catch(() => null);
  const navRead = await loadPersonasNav(id);
  const outcome = withLoadPermission(
    navRead,
    (value) => hasPersonasScreen(value) || Boolean(rehearsal?.manages),
  );
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const access = await requireAccess();
  // Estado de contenido por equipo (opción C). Si la lectura falla o esta persona
  // no puede ver contenido, la fila simplemente no lo dice.
  // Se reusa el cliente de la sesión: sin sesión no hay nada que preguntar.
  const contentRows = access.client
    ? await access.client.rpc("meeting_content_by_team", { p_meeting: id })
    : { data: [] as unknown };
  const contentByTeam = new Map<string, { songs: number; material: string }>();
  if (Array.isArray(contentRows.data))
    for (const row of contentRows.data as {
      teamId: string;
      songs: number;
      material: string;
    }[])
      contentByTeam.set(row.teamId, {
        songs: row.songs,
        material: row.material,
      });
  if (access.state !== "approved") return null;
  const back = "personas" as const;
  const day = nav.day ?? undefined;
  const [
    boardRead,
    participantsRead,
    teamReads,
    confirmationsRead,
    proposals,
    rehearsalInvitesRead,
    readyRead,
  ] = await Promise.all([
    nav.canStaff ? attempt(() => loadPositionsBoard(access, id, day)) : null,
    attempt(() =>
      loadParticipantsBoard(access, id, async () => ({
        revisionId: nav.revisionId,
      })),
    ),
    Promise.all(
      nav.teams.map(async (team) => ({
        team,
        read: await attempt(() => loadTeamNotes(access, id, team.id)),
      })),
    ),
    nav.canConfirm ? attempt(() => loadConfirmationScope(id)) : null,
    nav.canConfirm ? loadReplacementProposals(access) : [],
    rehearsal ? attempt(() => loadRehearsalInvitations(id)) : null,
    // Plan 6.1: «Equipo listo» arriba del resumen. Es un complemento: si falla,
    // el resto de la pantalla sigue igual.
    nav.canStaff ? attempt(() => loadTeamReady(access, id)) : null,
  ]);
  const board = valueOf(boardRead);
  const participants = valueOf(participantsRead);
  const confirmations = valueOf(confirmationsRead);
  const rehearsalInvites = valueOf(rehearsalInvitesRead);
  const ready = valueOf(readyRead) ?? [];
  const teamContent = teamReads.map(({ team, read }) => ({
    team,
    notes: valueOf(read),
  }));
  const failed = [
    boardRead && "failed" in boardRead && "los puestos",
    "failed" in participantsRead && "los participantes",
    confirmationsRead && "failed" in confirmationsRead && "las respuestas",
    rehearsalInvitesRead &&
      "failed" in rehearsalInvitesRead &&
      "las invitaciones del ensayo",
    ...teamReads.map(
      ({ team, read }) => "failed" in read && `el contenido de ${team.name}`,
    ),
  ].filter((name): name is string => typeof name === "string");
  const selected = parseTally(query.estado);
  const showAll = query.ver === "todos";
  const savedPerson =
    query.ok && z.uuid().safeParse(query.guardada).success
      ? query.guardada
      : undefined;
  const base = `/cronograma/${id}/personas`;
  const href = (estado: TallyKey | null, ver = showAll) => {
    const params = new URLSearchParams();
    if (estado) params.set("estado", estado);
    if (ver) params.set("ver", "todos");
    const text = params.toString();
    return `${base}${text ? `?${text}` : ""}`;
  };
  const error = personasError(query.error);
  const success = query.ok && !savedPerson ? personasSuccess(query.ok) : null;
  const tally = board ? positionTally(board.view) : null;
  const unlinked = board?.unlinkedAvailability ?? 0;
  // Accordion: only the first team with unconfirmed required posts starts open.
  const firstOpenTeamId = board?.view.teams.find((t) =>
    t.positions.some(
      (p) => p.priority !== "optional" && p.assignment?.status !== "confirmed",
    ),
  )?.id;
  return (
    <div className="vista-personas-reunion">
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">
            {nav.date ? compactDate(nav.date) : "Quién sirve en esta reunión."}
          </p>
        </div>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      {rehearsal && rehearsalInvites && (
        <EnsayoInvitations
          meetingId={id}
          ownerTeamName={rehearsalInvites.ownerTeamName}
          invitations={rehearsalInvites.invitations}
          teams={rehearsalInvites.teams}
          manages={rehearsal.manages}
          closed={rehearsal.closed}
          result={query.ensayo}
        />
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {failed.length > 0 && (
        <p role="alert" className="error">
          No se pudo cargar {failed.join(", ")}. Probá de nuevo en un rato.
        </p>
      )}
      {success && <p role="status">{success}</p>}
      {query.disp === "ok" && <p role="status">Disponibilidad actualizada.</p>}
      {board && tally && (
        <>
          <TeamReadyStrip rows={ready} />
          <PersonasSummary
            summary={positionsSummary(board.view)}
            critical={criticalOpen(board.view)}
            tally={tally}
            selected={selected}
            hrefs={{
              confirmed: href(selected === "confirmed" ? null : "confirmed"),
              pending: href(selected === "pending" ? null : "pending"),
              unavailable: href(
                selected === "unavailable" ? null : "unavailable",
              ),
              vacant: href(selected === "vacant" ? null : "vacant"),
            }}
            teams={teamCoverage(board.view, id)}
            content={contentByTeam}
          />
          <details className="page-help">
            <summary>Cómo se actualizan los puestos y su cobertura</summary>
            <p>
              Los puestos y su cobertura son operativos: se actualizan
              inmediatamente. No modifican las actividades publicadas. Cada
              reemplazo comienza pendiente y conserva el historial anterior.
            </p>
          </details>
          {unlinked > 0 && !board.view.closed && (
            <div className="notice" role="status">
              <p>
                Hay {unlinked} respuesta{unlinked === 1 ? "" : "s"} de
                disponibilidad de este día sin cargar en la reunión. Podés
                seguir trabajando; al publicar se te va a advertir.
              </p>
              <form action={retryAvailabilityLink}>
                <input name="meetingId" type="hidden" value={id} />
                <BackField back={back} />
                <SubmitButton>Reintentar carga</SubmitButton>
              </form>
            </div>
          )}
          {board.view.closed && (
            <p className="notice">
              <strong>Reunión cerrada · solo lectura.</strong> Se muestran las
              asignaciones finales; ya no admiten cambios.
            </p>
          )}
          <h2 id="puestos" className="reunion-kicker">
            Puestos por equipo
          </h2>
          {board.view.teams.map((team) => (
            <PositionsTeam
              key={team.id}
              id={id}
              board={board}
              teamId={team.id}
              back={back}
              only={selected}
              expanded={team.id === firstOpenTeamId}
            />
          ))}
          <PositionsReplacements id={id} board={board} back={back} />
          <PositionsOverlaps id={id} board={board} back={back} />
          <PositionsLeaders id={id} board={board} back={back} />
        </>
      )}
      {confirmations?.snapshot && confirmations.manages && (
        <PersonasConfirmations
          id={id}
          snapshot={confirmations.snapshot}
          proposals={proposals}
          showAll={showAll}
          savedPerson={savedPerson}
          hrefs={{
            pending: `${href(selected, false)}#respuestas`,
            all: `${href(selected, true)}#respuestas`,
          }}
        />
      )}
      {teamContent.some((entry) => entry.notes) && (
        <section aria-labelledby="reunion-equipos">
          <h2 id="reunion-equipos" className="reunion-kicker">
            Contenido por equipo
          </h2>
          {teamContent.map(
            ({ team, notes }) =>
              notes && (
                <PersonasTeamNotes
                  key={team.id}
                  id={id}
                  teamId={team.id}
                  notes={notes}
                  heading={team.name}
                  level={3}
                  availabilityException={query.error === "disponibilidad"}
                  back={back}
                />
              ),
          )}
        </section>
      )}
      {participants && (
        <section aria-labelledby="reunion-participantes">
          <h2 id="reunion-participantes" className="reunion-kicker">
            Participantes
          </h2>
          <PersonasParticipants id={id} board={participants} back={back} />
        </section>
      )}
    </div>
  );
}
