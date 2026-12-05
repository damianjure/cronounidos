import { unstable_rethrow } from "next/navigation";
import {
  AttendanceNotice,
  NonTeamAttendanceForms,
} from "@/components/cierre/attendance";
import { CierreFeedback } from "@/components/cierre/feedback";
import { ReceivedObservations } from "@/components/cierre/observations";
import {
  SummaryAttention,
  SummaryLive,
  TeamRecap,
} from "@/components/cierre/summary";
import { CierreTeams, NonTeamFailure } from "@/components/cierre/teams";
import { ErrorState } from "@/components/error-state";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { meetingOrigin } from "@/lib/meeting-origin";
import { MeetingRecap } from "@/components/meeting/meeting-recap";
import { requireAccess } from "@/lib/auth";
import { readMeetingObservations } from "@/lib/cierre-observations";
import { readNonTeamAttendance } from "@/lib/cierre-participation";
import { readRecap } from "@/lib/cierre-recap";
import { readCierreTeams } from "@/lib/cierre-teams";
import { recapHeading } from "@/lib/live/recap";
import { withLoadPermission } from "@/lib/load-outcome";
import { loadMeetingNav, visibleMoments } from "@/lib/meeting-nav";
import {
  readMeetingSummary,
  readMissingParticipationLeads,
  summaryIsOver,
} from "@/lib/summary-meeting";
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
  searchParams?: Promise<{ asistencia?: string; volver?: string }>;
}) {
  const { id } = await params;
  const query = (await searchParams) ?? {};
  const volver = await meetingOrigin(id, query.volver);
  const outcome = withLoadPermission(await loadMeetingNav(id), (nav) =>
    visibleMoments(nav).includes("cierre"),
  );
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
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
  const [recap, leads, teams, nonTeam, observations, feedback] =
    await Promise.all([
      finished && !scoped ? readRecap(access, id) : null,
      full && !over ? readMissingParticipationLeads(access, id) : [],
      readCierreTeams(access, id, {
        finished,
        full,
        teamIds: teamSummary?.teamIds,
      }),
      finished && !scoped ? readNonTeamAttendance(access, id) : null,
      full ? readMeetingObservations(access, id) : null,
      finished && full ? readFeedback(access, id) : null,
    ]);
  return (
    <>
      <MeetingBack id={id} volver={volver} date={nav.date} />
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">Cuando termina la reunión.</p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" volver={volver} />
      {query.asistencia && (
        <AttendanceNotice
          ok={query.asistencia === "ok"}
          error={query.asistencia}
        />
      )}
      {recap && (
        <MeetingRecap
          heading={recapHeading(nav.date, nav.title)}
          recap={recap.recap}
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
      {summary && <SummaryAttention summary={summary} missingLeads={leads} />}
      <CierreTeams id={id} data={teams} team={scoped} />
      {nonTeam?.kind === "loaded" && (
        <NonTeamAttendanceForms id={id} attendance={nonTeam.data} />
      )}
      {nonTeam?.kind === "failure" && <NonTeamFailure />}
      {fullSummary && (
        <section className="panel" aria-labelledby="cierre-live">
          <h2 id="cierre-live">Vivo</h2>
          <SummaryLive summary={fullSummary} href={`/en-vivo/${id}`} />
        </section>
      )}
      {observations?.kind === "loaded" && (
        <ReceivedObservations rows={observations.data} />
      )}
      {feedback?.data && <CierreFeedback data={feedback.data} />}
      {feedback?.failed && <ErrorState title="No se pudo cargar el feedback" />}
    </>
  );
}
