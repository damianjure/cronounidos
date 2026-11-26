import Link from "next/link";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { MeetingRecap } from "@/components/meeting/meeting-recap";
import { requireAccess } from "@/lib/auth";
import { liveSnapshot } from "@/lib/live/model";
import { meetingRecap, recapHeading } from "@/lib/live/recap";
import { withLoadPermission } from "@/lib/load-outcome";
import { loadMeetingNav, visibleMoments } from "@/lib/meeting-nav";
import { noteList } from "@/lib/team-notes";
export const metadata = { title: "Cierre de la reunión" };

// Cierre: Resumen for who plans, Participación once the meeting is over.
// Each screen behind keeps its own guard.
export default async function Cierre({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const outcome = withLoadPermission(await loadMeetingNav(id), (nav) =>
    visibleMoments(nav).includes("cierre"),
  );
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const recap = nav.status === "finished" ? await readRecap(id) : null;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">Cuando termina la reunión.</p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" />
      {recap && (
        <MeetingRecap
          heading={recapHeading(nav.date, nav.title)}
          recap={recap.recap}
          notes={recap.notes}
        />
      )}
      {nav.canPlan && (
        <Link className="reunion-row" href={`/cronograma/${id}/resumen`}>
          <span>
            Resumen
            <small>Puestos, tareas y lo que falta atender</small>
          </span>
          <span className="reunion-go" aria-hidden="true">
            ›
          </span>
        </Link>
      )}
      {nav.status === "finished" && (
        <Link className="reunion-row" href={`/cronograma/${id}/participacion`}>
          <span>
            Participación
            <small>Quién sirvió y en qué</small>
          </span>
          <span className="reunion-go" aria-hidden="true">
            ›
          </span>
        </Link>
      )}
    </>
  );
}

// The recap reads what En vivo and Notas already read: the live state of the
// meeting and the open notes linked to it. If either cannot be read the screen
// keeps its links and just does not draw that part.
async function readRecap(id: string) {
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return null;
    const [live, notes] = await Promise.all([
      access.client.rpc("get_live_snapshot", { p_meeting: id }),
      access.client.rpc("list_team_notes", { p_org: access.orgId }),
    ]);
    const snapshot = liveSnapshot.safeParse(live.data);
    const recap =
      !live.error && snapshot.success ? meetingRecap(snapshot.data) : null;
    if (!recap) return null;
    const parsed = notes.error ? null : noteList.safeParse(notes.data);
    return {
      recap,
      notes: (parsed?.success ? parsed.data : [])
        .filter((n) => n.meetingId === id && !n.archived)
        .map((n) => ({ id: n.id, body: n.body, teams: n.teams })),
    };
  } catch {
    return null;
  }
}
