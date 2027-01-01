import { ForceDarkTheme } from "@/components/force-dark-theme";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  MeetingHeading,
  MeetingMore,
} from "@/components/meeting/meeting-heading";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { warmTabs } from "@/components/meeting/warm-tabs";
import { meetingOrigin } from "@/lib/meeting-origin";
import { readLive } from "@/lib/live-actions";
import { followSource } from "@/lib/live/follow-source";
import { integranteView } from "@/lib/live/now-next";
import {
  loadBlockSongTitles,
  loadMyLiveBlocks,
  loadTeamNames,
} from "@/lib/live/mine";
import { LiveFollow } from "@/components/live/live-follow";
import { withLoadPermission } from "@/lib/load-outcome";
import { loadMeetingFacts } from "@/lib/meeting-facts";
import { requireAccess } from "@/lib/auth";
import { parentProgram } from "@/lib/parallel";
import {
  canSendObservation,
  loadMeetingNav,
  visibleMoments,
} from "@/lib/meeting-nav";
export const metadata = { title: "Reunión en vivo" };

// En vivo for someone who follows the meeting: what is on now, when it is
// their turn and the whole program. The console and the observation page keep
// their own guards; nothing here grants anything.
export default async function EnVivo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ volver?: string }>;
}) {
  const { id } = await params;
  // Out now, read when the card is drawn: it adds no wait of its own.
  const facts = loadMeetingFacts(id);
  warmTabs(id, "envivo");
  const query = (await searchParams) ?? {};
  const volver = await meetingOrigin(id, query.volver);
  const outcome = withLoadPermission(await loadMeetingNav(id), (nav) =>
    visibleMoments(nav).includes("envivo"),
  );
  if (outcome.kind === "not-found") {
    // «Reunión» in the console of a parallel program: it has no tabs, so its
    // own page is the way back.
    const access = await requireAccess();
    if (access.state === "approved" && (await parentProgram(access, id)))
      redirect(`/cronograma/${id}`);
  }
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const [live, mine, teamNames] = nav.published
    ? await Promise.all([
        readLive(id),
        loadMyLiveBlocks(id),
        nav.canPlan ? loadTeamNames() : null,
      ])
    : [null, null, null];
  const snapshot = live?.ok ? live.snapshot : null;
  const view =
    snapshot && mine
      ? integranteView(snapshot, mine, undefined, teamNames)
      : null;
  const songs = view?.turn ? await loadBlockSongTitles(view.turn.id, id) : [];
  // A closed meeting says so, whatever the live read answers (no false error).
  const finished = view?.status === "finished" || nav.status === "finished";
  return (
    <>
      <ForceDarkTheme />
      <MeetingHeading
        back={<MeetingBack id={id} volver={volver} date={nav.date} />}
        nav={nav}
        facts={await facts}
        actions={<MeetingMore id={id} nav={nav} />}
      />
      <MeetingNav id={id} moment="envivo" bare />
      {!nav.published && (
        <p className="notice" role="status">
          Esta reunión todavía es un borrador. El modo en vivo se activa cuando
          la publicás.
        </p>
      )}
      <LiveFollow
        meetingId={id}
        view={view}
        source={
          snapshot && mine ? followSource(snapshot, mine, teamNames) : null
        }
        finished={finished}
        closedAt={snapshot?.closedAt ?? null}
        timezone={snapshot?.timezone ?? "America/Argentina/Buenos_Aires"}
        songs={songs}
        showSummary={visibleMoments(nav).includes("cierre")}
      />
      {live && !live.ok && !live.denied && !finished && (
        <p className="notice" role="status">
          {live.message}
        </p>
      )}
      {canSendObservation(nav) && !finished && (
        <>
          <Link
            className="button button-primary reunion-observe"
            href={`/cronograma/${id}/observacion`}
          >
            Enviar una observación
          </Link>
          <p className="muted reunion-hint">
            La observación queda registrada con la hora y la ven Coordinación y
            Admin.
          </p>
        </>
      )}
      {nav.canPlan && !finished && (
        <Link
          className="button button-outline reunion-observe"
          href={`/cronograma/${id}/observacion`}
        >
          Ver observaciones recibidas
        </Link>
      )}
    </>
  );
}
