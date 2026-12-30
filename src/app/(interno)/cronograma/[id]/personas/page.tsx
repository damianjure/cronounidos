import { KeepForm } from "@/components/keep-form";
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
import { warmTabs } from "@/components/meeting/warm-tabs";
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
import {
  AnsweredPeople,
  MissingList,
  ReplacementProposals,
  WaitingList,
} from "@/components/meeting/personas-lists";
import { PersonasParticipants } from "@/components/meeting/personas-participants";
import {
  PersonasSummary,
  TeamCoverageHead,
  contentLabel,
} from "@/components/meeting/personas-summary";
import { assignKey } from "@/components/meeting/person-sheet";
import {
  personasSheets,
  replaceKey,
} from "@/components/meeting/personas-sheets";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsReplacements } from "@/components/meeting/positions-replacements";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { SheetHost } from "@/components/meeting/sheet-host";
import { SubmitButton } from "@/components/submit-button";
import { requireAccess } from "@/lib/auth";
import { withLoadPermission } from "@/lib/load-outcome";
import { loadMeetingFacts, loadRevisionDuration } from "@/lib/meeting-facts";
import { draftSchedule } from "@/lib/meeting-title";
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
  positionState,
  positionTally,
  teamCoverage,
} from "@/lib/staffing/positions-summary";
import { loadReplacementProposals } from "@/lib/staffing/proposals";
import {
  missingPlaces,
  peoplePlaces,
  teamPeople,
  waitingPeople,
} from "@/lib/staffing/people-places";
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
  if (!mine.length) return rows.length ? [{ title: "Equipos", rows }] : [];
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
  // Out now, read when the card is drawn: it adds no wait of its own.
  const facts = loadMeetingFacts(id);
  const query: Query = (await searchParams) ?? {};
  // Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): la
  // invitación de equipos de un ensayo es una sección de «Personas», así que la
  // pantalla se abre también para el Responsable del equipo dueño.
  // Una lectura fallida del ensayo no se disfraza de «no es un ensayo», pero
  // tampoco tumba la pantalla: el resto de «Personas» sigue su curso.
  const [rehearsal, navRead] = await Promise.all([
    loadRehearsalInfo(id).catch(() => null),
    loadPersonasNav(id),
  ]);
  const outcome = withLoadPermission(
    navRead,
    (value) => hasPersonasScreen(value) || Boolean(rehearsal?.manages),
  );
  // «No encontramos» como elemento: un `notFound()` aquí llega tarde (hidrata).
  if (outcome.kind === "not-found") return <MeetingMissing noindex />;
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const draftLength = nav.draft ? loadRevisionDuration(nav.draft.id) : null;
  // Only for a meeting this person can see: another one asks nothing else.
  warmTabs(id);
  const access = await requireAccess();
  const volver = await meetingOrigin(id, query.volver);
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
    chosenRead,
    loadedRead,
    freeRead,
    contentRows,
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
    // Estado de contenido por equipo (opción C). Si la lectura falla o esta
    // persona no puede ver contenido, la fila simplemente no lo dice.
    // Staffing-only never had this line: it is not asked for.
    nav.staffingOnly
      ? null
      : access.client.rpc("meeting_content_by_team", { p_meeting: id }),
  ]);
  const contentByTeam = new Map<string, { songs: number; material: string }>();
  if (Array.isArray(contentRows?.data))
    for (const row of contentRows.data as {
      teamId: string;
      songs: number;
      material: string;
    }[])
      contentByTeam.set(row.teamId, {
        songs: row.songs,
        material: row.material,
      });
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
  const [asksRead, coordination] = await Promise.all([
    board && !board.view.closed && access.client
      ? loadAskStates(access.client, id)
      : [],
    // Who plans sees what each Responsable still has to do, instead of loading
    // people into their teams.
    board && nav.canPlan && !nav.staffingOnly && access.client
      ? loadCoordination(access, board.view)
      : new Map<string, TeamCoordination>(),
  ]);
  const asks = asksRead ?? [];
  const askable = askCount(asks);
  const asking = askLabels(asks);
  const readyByTeam = new Map(ready.map((row) => [row.teamId, row]));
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
  const places = peoplePlaces(
    board,
    confirmations?.manages ? (confirmations.snapshot?.assignments ?? []) : [],
  );
  const waiting = waitingPeople(places);
  const peopleByTeam = teamPeople(places);
  const answered = places.filter((person) => !waiting.includes(person));
  const missing = missingPlaces(board, places);
  const sheets = personasSheets({
    id,
    board,
    people: places,
    asking,
    published: nav.published,
    coordination,
    meeting: { title: nav.title, date: nav.date, time: nav.time },
  });
  // A notice or a link arrives with its post or person already open.
  const linkedPost = query.asignar
    ? board?.view.teams
        .flatMap((team) => team.positions)
        .find((p) => p.assignment?.id === query.asignar)
    : undefined;
  const linkedPerson =
    linkedPost?.assignment?.personId ??
    board?.blockPeople.find((a) => a.id === query.actividad)?.personId ??
    savedPerson;
  const initial = [
    linkedPost && assignKey(linkedPost),
    linkedPerson && `persona:${linkedPerson}`,
  ].find((key) => key && sheets[key]);
  const participantsState = countStatuses(
    (participants?.rows ?? []).map((r) => r.status),
  );
  const error = personasError(query.error);
  const success = query.ok && !savedPerson ? personasSuccess(query.ok) : null;
  const clash =
    query.ok === "cruce" && query.persona && board
      ? overlapNotice(board.overlaps, query.persona)
      : null;
  const tally = board ? positionTally(board.view) : null;
  const requiredPosts = tally
    ? tally.confirmed + tally.pending + tally.unavailable + tally.vacant
    : 0;
  const optionalPosts = board ? optionalPositions(board.view) : 0;
  const unlinked = board?.unlinkedAvailability ?? 0;
  const openReplacements = (board?.replacements ?? []).some(
    (r) => r.status !== "accepted",
  );
  const groups = board
    ? teamGroups(teamCoverage(board.view, id, !nav.canPlan), chosen)
    : [];
  // «?estado=» arrives from Inicio with the anchor of a post: its team opens.
  const linkedTeams = new Set(
    board?.view.teams
      .filter((team) =>
        team.positions.some(
          (p) =>
            p === linkedPost || (selected && positionState(p) === selected),
        ),
      )
      .map((team) => team.id),
  );
  // This screen shows what is published and «Programa» the draft: said here, or
  // the same meeting seems to have two times.
  const draftWhen = nav.draft
    ? draftSchedule(
        { ...nav.draft, durationSeconds: await draftLength },
        {
          date: nav.date,
          time: nav.time,
          durationSeconds: (await facts).durationSeconds,
        },
      )
    : null;
  const onlyTeam = groups.length === 1 && groups[0].rows.length === 1;
  return (
    <div className="vista-personas-reunion">
      <SheetHost
        sheets={sheets}
        initial={initial}
        result={
          error
            ? { kind: "error", text: error }
            : savedPerson
              ? { kind: "saved" }
              : success
                ? { kind: "ok", text: clash ?? success }
                : undefined
        }
      >
        <MeetingHeading
          back={<MeetingBack id={id} volver={volver} date={nav.date} />}
          nav={nav}
          facts={await facts}
          actions={<MeetingMore id={id} nav={nav} />}
        />
        <MeetingNav
          id={id}
          moment="preparar"
          sub="personas"
          volver={volver}
          bare
        />
        {nav.draft && (
          <p className="notice">
            Hay cambios sin publicar.
            {draftWhen && ` En Programa figura ${draftWhen}.`}
          </p>
        )}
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
            No se pudo cargar {failed.join(", ")}. Reintentá.
          </p>
        )}
        {success && <StatusNotice>{clash ?? success}</StatusNotice>}
        {removed > 0 && <p role="status">{removedText(removed)}</p>}
        {query.disp === "ok" && (
          <p role="status">Disponibilidad actualizada.</p>
        )}
        {board?.view.closed && (
          <p className="notice">
            <strong>Reunión cerrada · solo lectura.</strong> Se muestran las
            asignaciones finales; ya no admiten cambios.
          </p>
        )}
        {board && tally && (
          <>
            {/* Totals come from the teams this person sees: with no post among
            them, someone who does not plan would read «none» of the meeting.
            With people only in activities it would say there is nothing to
            cover right above the ones who have not answered. */}
            {(requiredPosts > 0 ||
              optionalPosts > 0 ||
              (nav.canPlan && places.length === 0)) && (
              <PersonasSummary
                confirmed={tally.confirmed}
                total={requiredPosts}
                critical={criticalOpen(board.view)}
                optional={optionalPosts}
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
                  Hay {unlinked} respuesta{unlinked === 1 ? "" : "s"} de este
                  día sin cargar. Te lo recordamos al publicar.
                </p>
                <KeepForm action={retryAvailabilityLink}>
                  <input name="meetingId" type="hidden" value={id} />
                  <BackField back={back} />
                  <SubmitButton>Reintentar carga</SubmitButton>
                </KeepForm>
              </div>
            )}
            {(openReplacements || query.reemplazos === "1") && (
              <PositionsReplacements
                id={id}
                board={board}
                back={back}
                open={query.reemplazos === "1"}
                folded
              />
            )}
          </>
        )}
        <ReplacementProposals id={id} proposals={proposals} />
        <MissingList
          missing={missing}
          assign={(place) => replaceKey(board, place)}
        />
        <WaitingList people={waiting} asking={asking} showAll={showAll} />
        {places.length > 0 && missing.length === 0 && waiting.length === 0 && (
          <p className="panel">
            Todo confirmado. No queda nadie por responder.
          </p>
        )}
        {board &&
          groups.map((group, index) => (
            <Fragment key={group.title}>
              <h2
                id={index === 0 ? "puestos" : undefined}
                className="reunion-kicker"
              >
                {group.title}
              </h2>
              <div className="fold-list">
                {group.rows.map((row) =>
                  row.waitingPosts && !peopleByTeam.has(row.id) ? (
                    <p key={row.id} className="team-empty">
                      <strong>{row.name}</strong> · Sin puestos en esta reunión.
                      Los carga Coordinación.
                    </p>
                  ) : (
                    <PositionsTeam
                      key={row.id}
                      id={id}
                      coordination={coordination.get(row.id)}
                      asking={asking}
                      board={board}
                      teamId={row.id}
                      back={back}
                      open={onlyTeam || linkedTeams.has(row.id)}
                      content={contentLabel(contentByTeam.get(row.id))}
                      head={
                        <TeamCoverageHead
                          team={row}
                          ready={readyByTeam.get(row.id)}
                          people={peopleByTeam.get(row.id)}
                        />
                      }
                    />
                  ),
                )}
              </div>
            </Fragment>
          ))}
        {nothingToSee && (
          <p className="notice">
            Los puestos y las respuestas de esta reunión los ven Coordinación y
            los Responsables de equipo.
          </p>
        )}
        {(board || participants || free || answered.length > 0) && (
          <>
            <h2 className="reunion-kicker">Más</h2>
            <div className="fold-list">
              {answered.length > 0 && (
                <FoldPanel
                  row
                  id="ya-respondieron"
                  title="Ya respondieron"
                  tone="neutral"
                  state={`${answered.length} ${answered.length === 1 ? "persona" : "personas"}`}
                  open={showAll}
                >
                  <AnsweredPeople people={answered} />
                </FoldPanel>
              )}
              {board && (
                <PositionsOverlaps
                  id={id}
                  board={board}
                  back={back}
                  programHref={programaHref(id, nav)}
                  folded
                  row
                />
              )}
              {participants && (
                <FoldPanel
                  row
                  id="reunion-participantes"
                  title="Participantes y grupos"
                  tone="neutral"
                  state={countsState(participantsState, "Ninguno todavía")}
                >
                  <PersonasParticipants
                    id={id}
                    board={participants}
                    back={back}
                  />
                </FoldPanel>
              )}
              {free && <PeopleFree people={free} />}
              {board && (
                <FoldPanel
                  row
                  title="Cómo funciona"
                  tone="neutral"
                  state="Qué cambia al instante y qué no"
                >
                  <p>
                    Los cambios de puestos se ven al instante. El contenido de
                    cada equipo, en cambio, se ve al publicar. Un reemplazo
                    empieza como pendiente.
                  </p>
                  {rehearsal && rehearsalInvites && (
                    <p>
                      La invitación a otro equipo la responde su Responsable.
                    </p>
                  )}
                </FoldPanel>
              )}
            </div>
          </>
        )}
      </SheetHost>
    </div>
  );
}
