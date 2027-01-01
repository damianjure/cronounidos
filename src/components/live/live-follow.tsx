"use client";
import { minutesLabel } from "@/lib/live/model";
import Link from "next/link";
import { useActivityTone } from "@/components/activity-capsule";
import { timeLabel } from "@/lib/date-label";
import { useLiveFollowRefresh } from "@/components/live/use-live-follow-refresh";
import { LiveOwnPosts } from "@/components/live/live-own-posts";
import { LiveAnnouncer } from "@/components/live/live-announcer";
import { liveAnnouncement } from "@/lib/live/announcement";
import { NoteList, TeamNoteFold } from "@/components/live/live-notes";
import { integranteView, songsSummary } from "@/lib/live/now-next";
import type { FollowSource } from "@/lib/live/follow-source";

type LiveFollowProps = {
  meetingId: string;
  view: ReturnType<typeof integranteView> | null;
  /** What the page read, to redraw from a newer live; null without a live. */
  source: FollowSource | null;
  finished: boolean;
  closedAt: string | null;
  timezone: string;
  songs: string[];
  showSummary: boolean;
};

// En vivo for someone who only follows the meeting (screen 9): what is on now,
// «Te toca» and the whole program. The page feeds the first state; afterwards
// the live is read from the browser (see useLiveFollowRefresh).
export function LiveFollow({ source, ...page }: LiveFollowProps) {
  const live = useLiveFollowRefresh(page.meetingId, !page.finished, source);
  const props = { ...page };
  // The page may have been drawn again after the last read: the newest wins.
  if (
    live &&
    source &&
    Date.parse(live.serverNow) > Date.parse(source.serverNow)
  ) {
    props.view = integranteView(live, source.mine, undefined, source.teamNames);
    props.finished = page.finished || live.status === "finished";
    props.closedAt = live.closedAt;
    // The songs belong to the turn the page read.
    if (props.view.turn?.id !== page.view?.turn?.id) props.songs = [];
  }
  const { view, finished } = props;
  return (
    <>
      <LiveAnnouncer
        text={liveAnnouncement({
          status: finished ? "finished" : (view?.status ?? ""),
          now: view?.now?.name ?? null,
          next: view?.next?.name ?? null,
          mine: view?.now?.mine,
        })}
      />
      <LiveFollowBody {...props} />
    </>
  );
}

function LiveFollowBody({
  meetingId,
  view,
  finished,
  closedAt,
  timezone,
  songs,
  showSummary,
}: Omit<LiveFollowProps, "source">) {
  const tone = useActivityTone();
  const clock = (instant: number) => timeLabel(instant, timezone);
  if (finished)
    return (
      <section className="follow-closed" aria-label="Reunión terminada">
        <p>
          <strong>
            Esta reunión terminó
            {closedAt ? ` a las ${clock(Date.parse(closedAt))}` : ""}.
          </strong>{" "}
          Gracias por servir.
        </p>
        {showSummary && (
          <Link
            className="list-action"
            href={`/cronograma/${meetingId}/cierre`}
          >
            Ver cierre ›
          </Link>
        )}
      </section>
    );
  if (!view) return null;
  const lead = view.now ?? view.next;
  return (
    <>
      <section
        className="live-band follow-now"
        data-team={lead ? tone(lead) : undefined}
        aria-label="Ahora"
        data-state={view.status}
      >
        <p className="live-tag">
          {view.status === "interrupted"
            ? "Interrumpida"
            : view.status === "ready"
              ? "Por empezar"
              : view.now?.mine
                ? "Ahora · Te toca"
                : "Ahora"}
        </p>
        <h2>
          {view.status === "interrupted"
            ? "La reunión está interrumpida"
            : (view.now?.name ??
              (view.status === "ready"
                ? "Todavía no empezó"
                : "Entre actividades"))}
          {view.status === "running" && view.now?.role
            ? ` · ${view.now.role}`
            : ""}
        </h2>
        {view.status === "ready" && view.startsAt !== null && (
          <p className="follow-left">Empieza a las {clock(view.startsAt)}</p>
        )}
        {view.now && view.status === "running" && (
          <p className="follow-left">
            Empezó {clock(view.now.startedAt)} ·{" "}
            {view.now.overtime
              ? "se pasó del tiempo previsto"
              : `quedan ${minutesLabel(view.now.remainingMinutes * 60)}`}
          </p>
        )}
        {view.now && view.status === "running" && (
          <NoteList notes={view.now.notes} />
        )}
        {view.next &&
          (view.status === "running" || view.status === "ready") && (
            <p className="follow-next">
              <strong>{view.status === "ready" ? "Primero:" : "Sigue:"}</strong>{" "}
              {view.next.name} · {clock(view.next.at)}
            </p>
          )}
        {view.canOperate ? (
          <Link
            className="button button-outline follow-control"
            href={`/en-vivo/${meetingId}`}
          >
            Abrir el control
          </Link>
        ) : (
          <Link className="list-action" href={`/en-vivo/${meetingId}`}>
            Pantalla completa ›
          </Link>
        )}
        {view.now && view.status === "running" && (
          <TeamNoteFold teams={view.now.teamNotes} />
        )}
      </section>
      {view.turn && (
        <section
          className="live-band follow-turn"
          data-team={tone(view.turn)}
          aria-label="Te toca"
        >
          <p className="live-tag">
            Te toca · {clock(view.turn.startsAt)}
            {view.status === "running"
              ? ` · en ${minutesLabel(view.turn.inMinutes * 60)}`
              : ""}
          </p>
          <h2>
            {view.turn.name}
            {view.turn.role ? ` · ${view.turn.role}` : ""}
          </h2>
          {songsSummary(songs) && (
            <p className="muted">{songsSummary(songs)}</p>
          )}
          <NoteList notes={view.turn.notes} />
          <TeamNoteFold teams={view.turn.teamNotes} />
        </section>
      )}
      {view.status === "running" && <LiveOwnPosts meetingId={meetingId} />}
      <details className="follow-program">
        <summary>Ver todo el programa</summary>
        <ol>
          {view.program.map((b) => (
            <li
              key={b.id}
              data-state={b.status}
              data-current={b.current || undefined}
            >
              <time>{clock(b.at)}</time>
              <span>
                {b.name}
                {b.mine && <small> · Vos</small>}
              </span>
              <small>
                {b.current
                  ? "Ahora"
                  : b.status === "finished"
                    ? "Hecho"
                    : b.mine
                      ? "Te toca"
                      : ""}
              </small>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
