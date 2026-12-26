import Link from "next/link";
import {
  MeetingHeading,
  MeetingMore,
} from "@/components/meeting/meeting-heading";
import { unstable_rethrow } from "next/navigation";
import { CierreFeedback } from "@/components/cierre/feedback";
import { ReceivedObservations } from "@/components/cierre/observations";
import {
  SummaryAttention,
  SummaryLive,
  TeamRecap,
} from "@/components/cierre/summary";
import { CierreTeams, NonTeamFailure } from "@/components/cierre/teams";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { warmTabs } from "@/components/meeting/warm-tabs";
import { meetingOrigin } from "@/lib/meeting-origin";
import { MeetingRecap } from "@/components/meeting/meeting-recap";
import { requireAccess } from "@/lib/auth";
import { readMeetingObservations } from "@/lib/cierre-observations";
import { readNonTeamAttendance } from "@/lib/cierre-participation";
import { readRecap } from "@/lib/cierre-recap";
import { readCierreTeams } from "@/lib/cierre-teams";
import { recapHeading } from "@/lib/live/recap";
import { withLoadPermission } from "@/lib/load-outcome";
import { loadMeetingFacts } from "@/lib/meeting-facts";
import {
  cierreStarted,
  loadMeetingNav,
  visibleMoments,
} from "@/lib/meeting-nav";
import { loadAttentionRows } from "@/lib/meeting-summary-attention";
import { readOrgTeamTones } from "@/lib/meeting-summary-tones";
import { readMeetingSummary, summaryIsOver } from "@/lib/summary-meeting";
import {
  hasAdminFeedbackAccess,
  loadAdminFeedback,
} from "@/app/(interno)/feedback/admin/data";
export const metadata = { title: "Cierre de la reunión" };

type Access = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

// Feedback is Admin only, as `feedback/admin` was. A failed read is said, never
// shown as «no feedback»; a person without the permission sees nothing.
async function readFeedback(access: Access, id: string) {
  try {
    if (!(await hasAdminFeedbackAccess(access))) return null;
    return { data: await loadAdminFeedback(access, id) };
  } catch (error) {
    unstable_rethrow(error);
    return { failed: true as const };
  }
}

// Cierre: the whole closing of one meeting on one screen. Every section keeps
// the guard of the read behind it; one that does not answer for this person is
// simply not drawn. A Responsable gets the summary of their team only.
export default async function Cierre({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ volver?: string }>;
}) {
  const { id } = await params;
  // Out now, read when the card is drawn: it adds no wait of its own.
  const facts = loadMeetingFacts(id);
  warmTabs(id, "cierre");
  const query = (await searchParams) ?? {};
  const volver = await meetingOrigin(id, query.volver);
  const outcome = withLoadPermission(await loadMeetingNav(id), (nav) =>
    visibleMoments(nav).includes("cierre"),
  );
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  // Before the meeting starts there is nothing to close: the tab is not even in
  // the row, and a direct link says so instead of repeating other screens.
  if (!cierreStarted(nav))
    return (
      <>
        <MeetingHeading
          back={<MeetingBack id={id} volver={volver} date={nav.date} />}
          nav={nav}
          facts={await facts}
          actions={<MeetingMore id={id} nav={nav} />}
        />
        <MeetingNav id={id} moment="cierre" volver={volver} bare />
        <EmptyState
          framed
          title="Todavía no hay nada para cerrar"
          hint="El cierre se arma cuando la reunión empieza."
          action={
            <Link
              className="button button-outline"
              href={`/cronograma/${id}/personas`}
            >
              Ir a Personas
            </Link>
          }
        />
      </>
    );
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const finished = nav.status === "finished";
  const summaryRead = await readMeetingSummary(access, id);
  const summary = summaryRead.kind === "loaded" ? summaryRead.data : null;
  const teamSummary = summary?.scope === "team" ? summary : null;
  const fullSummary = summary && !teamSummary ? summary : null;
  const scoped = teamSummary !== null;
  const full = fullSummary !== null;
  const over = summary ? summaryIsOver(summary.status) : finished;
  const [recap, attention, teams, nonTeam, observations, feedback, tones] =
    await Promise.all([
      finished && !scoped ? readRecap(access, id) : null,
      summary && !over
        ? loadAttentionRows(access, id, summary, { leads: full })
        : [],
      readCierreTeams(access, id, {
        finished,
        full,
        teamIds: teamSummary?.teamIds,
      }),
      finished && !scoped ? readNonTeamAttendance(access, id) : null,
      full ? readMeetingObservations(access, id) : null,
      finished && full ? readFeedback(access, id) : null,
      readOrgTeamTones(access),
    ]);
  const others = nonTeam?.kind === "loaded" ? nonTeam.data : null;
  const received =
    observations?.kind === "loaded" && observations.data.length > 0
      ? observations.data
      : null;
  const recorded =
    Boolean(others?.participants.length || others?.guests.length) ||
    teams.teams.some(
      (team) =>
        team.attendance?.kind === "loaded" && team.attendance.data.length > 0,
    );
  // Never a bare title: a person with nothing to read here is told so.
  const nothing =
    !recap &&
    !teamSummary &&
    !(summary && !over) &&
    !recorded &&
    !teams.teams.some(
      (team) =>
        team.positions.length > 0 ||
        (team.tasks?.kind === "loaded" && team.tasks.data.tasks.length > 0),
    ) &&
    !received &&
    !feedback &&
    summaryRead.kind !== "failure" &&
    nonTeam?.kind !== "failure" &&
    !teams.directoryFailed &&
    !teams.teams.some((team) => team.attendance?.kind === "failure");
  return (
    <>
      <MeetingHeading
        back={<MeetingBack id={id} volver={volver} date={nav.date} />}
        nav={nav}
        facts={await facts}
        actions={<MeetingMore id={id} nav={nav} />}
      >
        {fullSummary?.closedBy && (
          <p className="muted">Cerró {fullSummary.closedBy}</p>
        )}
      </MeetingHeading>
      <MeetingNav id={id} moment="cierre" volver={volver} bare />
      {recap && (
        <MeetingRecap
          heading={recapHeading(nav.date, nav.title)}
          // Only who reads the whole meeting reads every name: for anyone
          // else the count would be of the names they happen to see.
          recap={full ? recap.recap : { ...recap.recap, people: 0 }}
          notes={recap.notes}
        />
      )}
      {summaryRead.kind === "failure" && (
        <ErrorState
          title={
            nav.canPlan
              ? "No se pudo cargar el resumen"
              : "No se pudo cargar el resumen del equipo"
          }
        />
      )}
      {teamSummary && <TeamRecap summary={teamSummary} />}
      {summary && !over && (
        <SummaryAttention summary={summary} rows={attention} />
      )}
      <CierreTeams
        id={id}
        data={teams}
        team={scoped}
        finished={finished}
        nonTeam={others}
        tones={tones}
      />
      {nonTeam?.kind === "failure" && <NonTeamFailure />}
      {fullSummary && !over && (
        <section className="panel" aria-labelledby="cierre-live">
          <h2 id="cierre-live">En vivo</h2>
          <SummaryLive summary={fullSummary} href={`/en-vivo/${id}`} />
        </section>
      )}
      {received && <ReceivedObservations rows={received} />}
      {feedback?.data && <CierreFeedback data={feedback.data} />}
      {feedback?.failed && <ErrorState title="No se pudo cargar el feedback" />}
      {recorded && (
        <details className="page-help">
          <summary>Cómo funciona</summary>
          <p className="muted">
            Quien trabajó parte de la reunión también recibe el pedido de
            feedback. Se puede corregir después del cierre.
          </p>
        </details>
      )}
      {nothing && (
        <EmptyState
          framed
          title="No hay datos de cierre para mostrar"
          action={
            <Link
              className="button button-outline"
              href={`/cronograma/${id}/ver`}
            >
              Ver el programa
            </Link>
          }
        />
      )}
    </>
  );
}
