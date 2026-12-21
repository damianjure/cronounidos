import { Fragment } from "react";
import { unstable_rethrow } from "next/navigation";
import {
  MeetingHeading,
  MeetingMore,
} from "@/components/meeting/meeting-heading";
import { EnsayoInvitations } from "@/components/editor/ensayo-invitations";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingMissing } from "@/components/meeting/meeting-missing";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { meetingOrigin } from "@/lib/meeting-origin";
import {
  AutoLoadedCard,
  removedText,
} from "@/components/meeting/auto-loaded-card";
import { AskPeople } from "@/components/meeting/ask-people";
import { RetryNotice } from "@/components/retry-notice";
import { BackField } from "@/components/meeting/personas-back";
import { FoldPanel } from "@/components/meeting/fold-panel";
import { PeopleFree } from "@/components/meeting/people-free";
import { PersonasConfirmations } from "@/components/meeting/personas-confirmations";
import { PersonasParticipants } from "@/components/meeting/personas-participants";
import {
  PersonasSummary,
  TeamCoverageHead,
} from "@/components/meeting/personas-summary";
import { teamTone, teamTones } from "@/lib/team-tone";
import { PositionsLeaders } from "@/components/meeting/positions-leaders";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsReplacements } from "@/components/meeting/positions-replacements";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { SubmitButton } from "@/components/submit-button";
import { requireAccess } from "@/lib/auth";
import { withLoadPermission } from "@/lib/load-outcome";
import {
  hasPersonasScreen,
  loadConfirmationScope,
  loadPersonasNav,
  programaHref,
} from "@/lib/meeting-nav";
import { askCount, askLabels, loadAskStates } from "@/lib/staffing/asks";
import { loadPositionsBoard } from "@/lib/staffing/board";
import {
  loadCoordination,
  type TeamCoordination,
} from "@/lib/staffing/coordination";
import { loadParticipantsBoard } from "@/lib/staffing/participants-board";
import { peopleMatrix } from "@/lib/staffing/people-matrix";
import {
  loadRehearsalInfo,
  loadRehearsalInvitations,
} from "@/lib/rehearsal-meeting";
import {
  personasError,
  overlapNotice,
  personasSuccess,
} from "@/lib/staffing/personas-messages";
import {
  criticalOpen,
  parseTally,
  optionalPositions,
  positionTally,
  positionsSummary,
  isTeamComplete,
  teamCoverage,
  type TallyKey,
} from "@/lib/staffing/positions-summary";
import { loadReplacementProposals } from "@/lib/staffing/proposals";
import { replaceLinks } from "@/lib/staffing/replace-links";
import { countsState, countStatuses } from "@/lib/program/participants";
import { loadTeamReady } from "@/lib/team-ready";
import { StatusNotice } from "@/components/status-notice";
import { z } from "zod";
import { retryAvailabilityLink } from "@/lib/staffing-actions";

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
  /** Who was just assigned while busy in another meeting. */
  persona?: string;
  estado?: string;
  ver?: string;
  /** Plan 4.3: resultado de invitar, cancelar o retirar un equipo del ensayo. */
  ensayo?: string;
  volver?: string;
  /** Cuántas personas quitó «Deshacer». */
  quitadas?: string;
  /** Aviso de baja: la asignación cuyo puesto se abre para reemplazar. */
  asignar?: string;
  /** Overlap link: an activity to show unfolded. */
  actividad?: string;
  /** Abre la gestión de reemplazos desde la consola En vivo. */
  reemplazos?: string;
};

/** The teams chosen for the meeting first; with none, one list as before. */
function teamGroups<T extends { id: string }>(rows: T[], chosen: Set<string>) {
  const mine = rows.filter((row) => chosen.has(row.id));
  if (!mine.length) return [{ title: "Equipos", rows }];
  const others = rows.filter((row) => !chosen.has(row.id));
  return [
    { title: "Equipos de esta reunión", rows: mine },
    ...(others.length ? [{ title: "Otros equipos", rows: others }] : []),
  ];
}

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
  // «No encontramos» como elemento: un `notFound()` aquí llega tarde (hidrata).
  if (outcome.kind === "not-found") return <MeetingMissing noindex />;
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const access = await requireAccess();
  const volver = await meetingOrigin(id, query.volver);
  // Estado de contenido por equipo (opción C). Si la lectura falla o esta persona
  // no puede ver contenido, la fila simplemente no lo dice.
  // Se reusa el cliente de la sesión: sin sesión no hay nada que preguntar.
  // Staffing-only never had this line: it is not asked for.
  const contentRows =
    access.client && !nav.staffingOnly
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
  const planClient = nav.canPlan ? access.client : null;
  const [
    boardRead,
    participantsRead,
    confirmationsRead,
    proposals,
    rehearsalInvitesRead,
    readyRead,
    orgTeamsRead,
    chosenRead,
    loadedRead,
    freeRead,
  ] = await Promise.all([
    nav.canStaff ? attempt(() => loadPositionsBoard(access, id, day)) : null,
    // Without the meeting there are no blocks to read: an empty list would
    // claim there are no participants, so the section is not drawn.
    nav.staffingOnly
      ? null
      : attempt(() =>
          loadParticipantsBoard(access, id, async () => ({
            revisionId: nav.revisionId,
            time: nav.time,
          })),
        ),
    nav.canConfirm ? attempt(() => loadConfirmationScope(id)) : null,
    nav.canConfirm ? loadReplacementProposals(access) : [],
    rehearsal ? attempt(() => loadRehearsalInvitations(id)) : null,
    // Plan 6.1: «Equipo listo» arriba del resumen. Es un complemento: si falla,
    // el resto de la pantalla sigue igual.
    nav.canStaff ? attempt(() => loadTeamReady(access, id)) : null,
    // 08/12/2026: the tone of a team follows the order of all the church's
    // teams, so it is the same on every meeting. If it fails, the hash tone.
    nav.canStaff && access.client
      ? access.client
          .from("teams")
          .select("id, name")
          .eq("org_id", access.orgId)
      : null,
    // Which teams take part; a failed read keeps the single list.
    nav.canStaff && access.client
      ? access.client
          .from("meeting_teams")
          .select("team_id")
          .eq("meeting_id", id)
      : null,
    // Only a draft can be undone; if the count fails the line is not drawn.
    nav.canStaff && !nav.published && access.client
      ? access.client.rpc("auto_loaded_count", { p_meeting: id })
      : null,
    // «Quién está libre»: only whoever plans (the gate of `people_matrix`). A
    // read that fails or is forbidden leaves the fold out, nothing else.
    planClient
      ? attempt(async () => {
          const read = await planClient.rpc("people_matrix", {
            p_meeting: id,
          });
          if (read.error) throw read.error;
          return peopleMatrix.parse(read.data);
        })
      : null,
  ]);
  const chosen = new Set(
    ((chosenRead?.data ?? []) as { team_id: string }[]).map((t) => t.team_id),
  );
  const loaded = typeof loadedRead?.data === "number" ? loadedRead.data : 0;
  const removed = Number(query.quitadas) || 0;
  const board = valueOf(boardRead);
  const participants = valueOf(participantsRead);
  const free = valueOf(freeRead);
  const confirmations = valueOf(confirmationsRead);
  const rehearsalInvites = valueOf(rehearsalInvitesRead);
  const ready = valueOf(readyRead) ?? [];
  const tones = orgTeamsRead?.data?.length
    ? teamTones(orgTeamsRead.data)
    : null;
  const asksRead =
    board && !board.view.closed && access.client
      ? await loadAskStates(access.client, id)
      : [];
  const asks = asksRead ?? [];
  const askable = askCount(asks);
  const asking = askLabels(asks);
  const readyByTeam = new Map(ready.map((row) => [row.teamId, row]));
  // Who plans sees what each Responsable still has to do, instead of loading
  // people into their teams.
  const coordination =
    board && nav.canPlan && !nav.staffingOnly && access.client
      ? await loadCoordination(access, board.view)
      : new Map<string, TeamCoordination>();
  const failed = [
    boardRead && "failed" in boardRead && "los puestos",
    participantsRead && "failed" in participantsRead && "los participantes",
    confirmationsRead && "failed" in confirmationsRead && "las respuestas",
    rehearsalInvitesRead &&
      "failed" in rehearsalInvitesRead &&
      "las invitaciones del ensayo",
  ].filter((name): name is string => typeof name === "string");
  // Who plans without assigning or answering for others has no section here:
  // the screen says so instead of staying blank.
  const nothingToSee =
    !board &&
    !participants &&
    !(confirmations?.snapshot && confirmations.manages) &&
    !rehearsalInvites &&
    failed.length === 0;
  const selected = parseTally(query.estado);
  const showAll = query.ver === "todos";
  const savedPerson =
    query.ok && z.uuid().safeParse(query.guardada).success
      ? query.guardada
      : undefined;
  const base = `/cronograma/${id}/personas`;
  const href = (estado: TallyKey | null, ver = showAll) => {
    const params = new URLSearchParams();
    if (volver) params.set("volver", volver);
    if (estado) params.set("estado", estado);
    if (ver) params.set("ver", "todos");
    const text = params.toString();
    return `${base}${text ? `?${text}` : ""}`;
  };
  // An assigned responsible is a participant too: same people, same count.
  const participantsState = countStatuses([
    ...(participants?.rows ?? []).map((r) => r.status),
    ...(board?.blockPeople ?? []).map((a) => a.status),
  ]);
  const error = personasError(query.error);
  const success = query.ok && !savedPerson ? personasSuccess(query.ok) : null;
  const clash =
    query.ok === "cruce" && query.persona && board
      ? overlapNotice(board.overlaps, query.persona)
      : null;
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
      <MeetingBack id={id} volver={volver} date={nav.date} />
      <MeetingHeading nav={nav} actions={<MeetingMore id={id} nav={nav} />} />
      <MeetingNav
        id={id}
        moment="preparar"
        sub="personas"
        volver={volver}
        bare
      />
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
      {success && <StatusNotice>{clash ?? success}</StatusNotice>}
      {removed > 0 && <p role="status">{removedText(removed)}</p>}
      {query.disp === "ok" && <p role="status">Disponibilidad actualizada.</p>}
      {board?.view.closed && (
        <p className="notice">
          <strong>Reunión cerrada · solo lectura.</strong> Se muestran las
          asignaciones finales; ya no admiten cambios.
        </p>
      )}
      {board && tally && (
        <>
          {/* Totals come from the teams this person sees: with no post among
            them, someone who does not plan would read «none» of the meeting. */}
          {(nav.canPlan ||
            board.view.teams.some((team) => team.positions.length > 0)) && (
            <PersonasSummary
              summary={positionsSummary(board.view)}
              critical={criticalOpen(board.view)}
              tally={tally}
              optional={optionalPositions(board.view)}
              selected={selected}
              hrefs={{
                confirmed: href(selected === "confirmed" ? null : "confirmed"),
                pending: href(selected === "pending" ? null : "pending"),
                unavailable: href(
                  selected === "unavailable" ? null : "unavailable",
                ),
                vacant: href(selected === "vacant" ? null : "vacant"),
              }}
            />
          )}
          {asksRead === null && (
            <RetryNotice text="No pudimos cargar a quién falta preguntarle." />
          )}
          {askable > 0 && <AskPeople meetingId={id} count={askable} />}
          {loaded > 0 && !board.view.closed && (
            <AutoLoadedCard meetingId={id} count={loaded} />
          )}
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
          {/* 08/12/2026 (owner): one list of teams. Each folded row is the
            team's coverage; opening it shows its posts. */}
          {teamGroups(teamCoverage(board.view, id, !nav.canPlan), chosen).map(
            (group, index) => (
              <Fragment key={group.title}>
                <h2
                  id={index === 0 ? "puestos" : undefined}
                  className="reunion-kicker"
                >
                  {group.title}
                </h2>
                {(() => {
                  const drawTeam = (row: (typeof group.rows)[number]) =>
                    row.waitingPosts ? (
                      <p key={row.id} className="panel">
                        <strong>{row.name}</strong> · Sin puestos en esta
                        reunión. Los carga Coordinación.
                      </p>
                    ) : (
                      <PositionsTeam
                        key={row.id}
                        id={id}
                        published={nav.published}
                        coordination={coordination.get(row.id)}
                        assigning={query.asignar}
                        asking={asking}
                        board={board}
                        teamId={row.id}
                        back={back}
                        only={selected}
                        expanded={row.id === firstOpenTeamId}
                        head={
                          <TeamCoverageHead
                            team={row}
                            tone={tones?.get(row.id) ?? teamTone(row.id)}
                            ready={readyByTeam.get(row.id)}
                            content={contentByTeam.get(row.id)}
                          />
                        }
                      />
                    );
                  const done = group.rows.filter((row) =>
                    isTeamComplete(row, readyByTeam.get(row.id)),
                  );
                  const open = group.rows.filter((row) => !done.includes(row));
                  // Teams that need nothing fold into one row; with all of
                  // them complete there is nothing to tuck away.
                  if (done.length === 0 || open.length === 0)
                    return group.rows.map(drawTeam);
                  return (
                    <>
                      {open.map(drawTeam)}
                      <details className="panel">
                        <summary>Equipos completos ({done.length})</summary>
                        {done.map(drawTeam)}
                      </details>
                    </>
                  );
                })()}
              </Fragment>
            ),
          )}
          <PositionsReplacements
            id={id}
            board={board}
            back={back}
            open={query.reemplazos === "1"}
            folded
          />
          <div className="fold-list">
            <PositionsLeaders
              id={id}
              board={board}
              back={back}
              activityId={query.actividad}
              asking={asking}
              folded
              row
            />
            <PositionsOverlaps
              id={id}
              board={board}
              back={back}
              programHref={programaHref(id, nav)}
              folded
              row
            />
          </div>
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <p>
              Los puestos y su cobertura son operativos: se actualizan
              inmediatamente. No modifican las actividades publicadas. Cada
              reemplazo comienza pendiente y conserva el historial anterior.
            </p>
          </details>
        </>
      )}
      {confirmations?.snapshot && confirmations.manages && (
        <PersonasConfirmations
          id={id}
          snapshot={confirmations.snapshot}
          proposals={proposals}
          showAll={showAll}
          savedPerson={savedPerson}
          replace={replaceLinks(id, board)}
          hrefs={{
            pending: `${href(selected, false)}#respuestas`,
            all: `${href(selected, true)}#respuestas`,
          }}
        />
      )}
      {nothingToSee && (
        <p className="notice">
          Los puestos y las respuestas de esta reunión los ven Coordinación y
          los Responsables de equipo.
        </p>
      )}
      {participants && (
        <FoldPanel
          id="reunion-participantes"
          title="Participantes"
          tone={
            !participantsState.total
              ? "neutral"
              : participantsState.confirmed < participantsState.total
                ? "pending"
                : "success"
          }
          state={countsState(participantsState, "ninguno todavía")}
        >
          <PersonasParticipants id={id} board={participants} back={back} />
        </FoldPanel>
      )}
      {free && <PeopleFree people={free} />}
    </div>
  );
}
