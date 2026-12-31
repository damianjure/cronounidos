import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { HomeBand } from "@/components/inicio/home-desk";
import { shortDayLabel } from "@/lib/home-emphasis";
import { StatusPill } from "@/components/status-pill";
import { TeamDot } from "@/components/team-dot";
import { dateLabel } from "@/lib/date-label";
import {
  areasReady,
  meetingPill,
  missingTeamsLine,
  type OverviewArea,
} from "@/lib/home-admin";
import { opensViewOnly } from "@/lib/meeting-nav-rules";
import type { homeNextCard } from "@/lib/home-next";
import {
  askedByLine,
  openPostHref,
  type OpenPost,
} from "@/lib/home-open-posts";
import {
  openPostsLine,
  steppedDownLine,
  type SteppedDown,
  type teamStaffing,
} from "@/lib/home-team";

type Meeting = { id: string; title: string; date: string; status: string };

export function NextMeetingCard({
  meeting,
  card,
  canEdit,
  areas,
  pendingTeamsHref,
}: {
  meeting: Meeting;
  card: ReturnType<typeof homeNextCard> & { canPublish?: boolean };
  canEdit: boolean;
  areas: OverviewArea[];
  pendingTeamsHref?: string;
}) {
  const published = card.live || meeting.status !== "draft";
  const { ready, total } = areasReady(areas);
  const missing = missingTeamsLine(areas);
  // Live: whoever edits opens the console, everyone else follows it.
  const href = card.live
    ? canEdit
      ? `/en-vivo/${meeting.id}`
      : `/cronograma/${meeting.id}/en-vivo`
    : canEdit &&
        !opensViewOnly({
          status: meeting.status,
          canPublish: card.canPublish,
        })
      ? `/cronograma/${meeting.id}`
      : `/cronograma/${meeting.id}/ver?volver=inicio`;
  return (
    <section
      className="home-next home-next-focus"
      aria-labelledby="next-meeting-title"
    >
      <p className="home-next-kicker">
        {card.kicker} · {shortDayLabel(meeting.date)}{" "}
        <StatusPill
          tone={published ? "ok" : "neutral"}
          icon={published ? "check" : "edit"}
        >
          {meetingPill({ status: meeting.status, live: card.live })}
        </StatusPill>
      </p>
      <h3 id="next-meeting-title">
        <Link href={href}>{meeting.title}</Link>
      </h3>
      {card.live && (
        <Link className="live-bar" href={href}>
          <span className="live-bar-pulse" aria-hidden="true" />
          <span>
            <strong>En vivo · {meeting.title}</strong>
            <small>{canEdit ? "Abrir en vivo" : "Ver en vivo"}</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
      <HomeBand meetingId={meeting.id} gaps={!card.live} />
      {/* During the live meeting the preparation is over: nothing to complete. */}
      {total > 0 && !card.live && (
        <>
          <p className="home-next-areas">
            <span>
              Equipos listos{ready < total && ` ${ready} de ${total}`}
            </span>
            {ready === 0 && <span>Sin empezar</span>}
            {ready === total && (
              <span className="home-teams-all">
                <Check size={16} aria-hidden="true" /> Todos
              </span>
            )}
          </p>
          <div
            className="home-teams"
            role="progressbar"
            aria-label="Equipos listos"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={ready}
          >
            {areas
              .filter((a) => a.state !== "not_involved")
              .map((a) => (
                <TeamDot
                  key={a.teamId}
                  team={a.name}
                  mine={a.state === "ready"}
                />
              ))}
          </div>
          {missing && <p className="home-teams-missing">{missing}</p>}
          {pendingTeamsHref && (
            <Link className="button button-primary" href={pendingTeamsHref}>
              Completar equipos pendientes
            </Link>
          )}
        </>
      )}
    </section>
  );
}

export function TeamStaffingCard({
  meeting,
  staffing,
  teamId,
  steppedDown = [],
}: {
  meeting: Meeting;
  staffing: NonNullable<ReturnType<typeof teamStaffing>>;
  teamId?: string;
  steppedDown?: SteppedDown;
}) {
  const stepped = steppedDownLine(steppedDown);
  const percent = (staffing.confirmed / staffing.total) * 100;
  const coverage = `${staffing.confirmed} de ${staffing.total}`;
  return (
    <section
      className="home-next home-next-focus"
      aria-labelledby="team-card-title"
    >
      <p className="home-next-kicker">{shortDayLabel(meeting.date)}</p>
      <div className="home-card-head">
        <h3 id="team-card-title">{meeting.title}</h3>
        <span className="st" data-tone="warn">
          {coverage}
        </span>
      </div>
      <div
        className="home-progress"
        role="progressbar"
        aria-label="Puestos confirmados"
        aria-valuemin={0}
        aria-valuemax={staffing.total}
        aria-valuenow={staffing.confirmed}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <p>{openPostsLine(staffing)}</p>
      {stepped && <p>{stepped}</p>}
      <HomeBand meetingId={meeting.id} />
      {staffing.missing.length > 0 && teamId && (
        <Link
          className="button button-primary"
          href={`/mi-area?area=${teamId}&meeting=${meeting.id}`}
        >
          {staffing.vacant.length > 0 ? "Completar puestos" : "Ver respuestas"}
        </Link>
      )}
    </section>
  );
}

/**
 * «Falta Guitarra»: a post of a draft that Coordinación asked the team for and
 * nobody holds. The first one is the card; «Elegir quién» opens the team's sheet
 * of that draft on the post, with the day, so no reason is asked.
 */
export function OpenPostsCard({ posts }: { posts: OpenPost[] }) {
  const first = posts[0];
  if (!first) return null;
  const asked = askedByLine(first);
  const rest = posts.length - 1;
  return (
    <section
      className="home-next home-next-focus"
      aria-labelledby="open-post-title"
    >
      <div className="home-card-head">
        <h3 id="open-post-title">Falta {first.role}</h3>
        <span className="st" data-tone="warn">
          {first.teamName}
        </span>
      </div>
      <p>
        {first.title} · {dateLabel(first.date)}
      </p>
      {asked && <p>{asked}</p>}
      {rest > 0 && (
        <p>{rest === 1 ? "Y 1 puesto más" : `Y ${rest} puestos más`}</p>
      )}
      <HomeBand meetingId={first.meetingId} />
      <Link className="button button-primary" href={openPostHref(first)}>
        Elegir quién
      </Link>
    </section>
  );
}
