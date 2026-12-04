import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DateTile } from "@/components/date-tile";
import { StatusPill } from "@/components/status-pill";
import { dateLabel } from "@/lib/date-label";
import { meetingPill } from "@/lib/home-admin";
import type { homeNextCard } from "@/lib/home-next";
import { missingLine, type teamStaffing } from "@/lib/home-team";

type Meeting = { id: string; title: string; date: string; status: string };

export function NextMeetingCard({
  meeting,
  card,
  canEdit,
  readyAreas,
  totalAreas,
  firstPendingTeamId,
}: {
  meeting: Meeting;
  card: ReturnType<typeof homeNextCard>;
  canEdit: boolean;
  readyAreas: number;
  totalAreas: number;
  firstPendingTeamId?: string;
}) {
  const focused = firstPendingTeamId && totalAreas > 0 && !card.live;
  const published = card.live || meeting.status !== "draft";
  const coverage = `Equipos listos ${readyAreas} de ${totalAreas}`;
  const buttonClass = card.live
    ? "button button-outline"
    : "button button-primary";
  // Live: whoever edits opens the console, everyone else follows it.
  const href = card.live
    ? canEdit
      ? `/en-vivo/${meeting.id}`
      : `/cronograma/${meeting.id}/en-vivo`
    : canEdit
      ? `/cronograma/${meeting.id}`
      : `/cronograma/${meeting.id}/ver?volver=inicio`;
  return (
    <section
      className={focused ? "home-next home-next-focus" : "home-next"}
      aria-labelledby="next-meeting-title"
    >
      <p className="home-next-kicker">{card.kicker}</p>
      <p>
        <StatusPill
          tone={published ? "ok" : "neutral"}
          icon={published ? "check" : "edit"}
        >
          {meetingPill({ status: meeting.status, live: card.live })}
        </StatusPill>
      </p>
      <div className="home-card-head">
        <DateTile date={meeting.date} kind="weekday" />
        <h3 id="next-meeting-title">
          <Link href={href}>{meeting.title}</Link>
        </h3>
      </div>
      {/* The tile shows the day; the full date is read once, not drawn twice. */}
      <time className="visually-hidden" dateTime={meeting.date}>
        {dateLabel(meeting.date)}
      </time>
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
      {totalAreas > 0 && (
        <>
          <p className="home-next-areas">
            <span>{coverage}</span>
            {readyAreas === 0 && <span>Sin empezar</span>}
          </p>
          <div
            className="home-progress"
            role="progressbar"
            aria-label="Equipos listos"
            aria-valuemin={0}
            aria-valuemax={totalAreas}
            aria-valuenow={readyAreas}
          >
            <span style={{ width: `${(readyAreas / totalAreas) * 100}%` }} />
          </div>
          {firstPendingTeamId && (
            <Link
              className={buttonClass}
              href={`/mi-area?area=${firstPendingTeamId}&meeting=${meeting.id}`}
            >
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
}: {
  meeting: Meeting;
  staffing: NonNullable<ReturnType<typeof teamStaffing>>;
  teamId?: string;
}) {
  const percent = (staffing.confirmed / staffing.total) * 100;
  const coverage = `${staffing.confirmed} de ${staffing.total}`;
  return (
    <section
      className="home-next home-next-focus"
      aria-labelledby="team-card-title"
    >
      <div className="home-card-head">
        <DateTile date={meeting.date} kind="weekday" />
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
      <p>{missingLine(staffing.missing)}</p>
      {staffing.missing.length > 0 && teamId && (
        <Link
          className="button button-primary"
          href={`/mi-area?area=${teamId}&meeting=${meeting.id}`}
        >
          Completar puestos
        </Link>
      )}
    </section>
  );
}
