"use client";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Play } from "lucide-react";
import {
  DeskBand,
  StripBlocks,
  useWide,
} from "@/components/meeting/meeting-desk";
import { appPath } from "@/lib/app-path";
import { fullDateLabel } from "@/lib/date-label";
import { monthCells, weekDays } from "@/lib/home-days";
import { shortDayLabel } from "@/lib/home-emphasis";
import type { ParticipationMeeting } from "@/lib/home-participation";
import type { HomeWeek as Week, WeekMeeting } from "@/lib/home-week";
import { SUMMARY_ROWS } from "@/lib/list-cuts";
import { deskMissing, type DeskMeeting } from "@/lib/meeting-desk";
import { answerChip } from "@/lib/status-chip";

const Home = createContext<{
  wide: boolean;
  week: Week | "failed" | null;
  meeting: DeskMeeting | null;
}>({ wide: false, week: null, meeting: null });

/** Asked for once, and only on a computer. */
function useRead<T>(path: string | null) {
  const [read, setRead] = useState<{ path: string; data: T | "failed" }>();
  useEffect(() => {
    if (!path) return;
    const stop = new AbortController();
    const keep = (data: T | "failed") => {
      if (!stop.signal.aborted) setRead({ path, data });
    };
    fetch(appPath(path), { signal: stop.signal })
      .then(async (r) => keep(r.ok ? ((await r.json()) as T) : "failed"))
      .catch(() => keep("failed"));
    return () => stop.abort();
  }, [path]);
  return read && read.path === path ? read.data : null;
}

/**
 * Inicio on a computer (owner, 31/12/2026): the week and two columns for
 * whoever plans; the person's own turn, full width, for whoever serves. On a
 * phone nothing here is asked for or drawn.
 */
export function HomeDesk({
  staff,
  meetingId,
  children,
}: {
  staff: boolean;
  /** The meeting of the «Ahora» card. */
  meetingId: string | null;
  children: ReactNode;
}) {
  const wide = useWide();
  const week = useRead<Week>(wide && staff ? "/api/inicio/semana" : null);
  const meeting = useRead<DeskMeeting>(
    wide && meetingId ? `/api/reuniones/${meetingId}` : null,
  );
  return (
    <Home.Provider
      // The card says everything without its band: a failed read leaves it out.
      value={{ wide, week, meeting: meeting === "failed" ? null : meeting }}
    >
      <div
        className="vista-inicio"
        data-staff={staff || undefined}
        data-week={week && week !== "failed" ? "ready" : undefined}
      >
        {children}
      </div>
    </Home.Provider>
  );
}

const weekday = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});

function WeekEvent({ meeting }: { meeting: WeekMeeting }) {
  return (
    <Link
      className="home-event"
      href={`/cronograma/${meeting.id}/ver?volver=inicio`}
    >
      <time>{meeting.time}</time>
      <strong>{meeting.title}</strong>
      <StripBlocks blocks={meeting.strip} />
      {meeting.state && <small>{meeting.state}</small>}
    </Link>
  );
}

/** Today and the six days after it, each with its meetings. */
export function HomeWeek({ today }: { today: string }) {
  const { wide, week } = useContext(Home);
  return (
    <section className="home-week" aria-label="Los próximos siete días">
      {wide && week === "failed" && (
        <p className="muted">No pudimos leer las reuniones de la semana.</p>
      )}
      {wide && week !== "failed" && (
        <ol aria-busy={week === null}>
          {weekDays(today).map((day) => {
            const meetings = week?.week.filter((m) => m.date === day) ?? [];
            return (
              <li
                key={day}
                aria-current={day === today ? "date" : undefined}
                data-empty={meetings.length ? undefined : ""}
              >
                <p>
                  <strong>{Number(day.slice(8))}</strong>{" "}
                  {weekday
                    .format(new Date(`${day}T12:00:00Z`))
                    .replace(".", "")}
                  {day === today && " · hoy"}
                </p>
                {meetings.map((meeting) => (
                  <WeekEvent key={meeting.id} meeting={meeting} />
                ))}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** The three meetings after the week. */
export function HomeLater() {
  const { week } = useContext(Home);
  if (!week || week === "failed" || !week.later.length) return null;
  return (
    <section className="inicio-group home-later" aria-labelledby="luego-title">
      <h2 id="luego-title" className="inicio-group-title">
        Más adelante
        <Link className="title-action" href="/cronograma">
          Ver todas
        </Link>
      </h2>
      <ul>
        {week.later.map((meeting) => (
          <li key={meeting.id}>
            <time dateTime={meeting.date}>{shortDayLabel(meeting.date)}</time>
            <Link href={`/cronograma/${meeting.id}/ver?volver=inicio`}>
              {meeting.title}
            </Link>
            <StripBlocks blocks={meeting.strip} />
            <small>{meeting.state}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The programme of the card's meeting as time, with the reader's own part
 * marked, and for whoever plans what its posts still miss.
 */
export function HomeBand({
  meetingId,
  gaps = false,
}: {
  meetingId: string;
  gaps?: boolean;
}) {
  const { wide, meeting } = useContext(Home);
  if (!wide || !meeting) return null;
  const posts = meeting.posts;
  const missing =
    gaps && posts && posts !== "failed" ? deskMissing(posts) : null;
  const people = `/cronograma/${meetingId}/personas`;
  const lines = missing
    ? [
        {
          n: missing.vacant.count,
          text:
            missing.vacant.count === 1
              ? "puesto sin nadie"
              : "puestos sin nadie",
          action: "Asignar",
        },
        {
          n: missing.cannot.count,
          text: missing.cannot.count === 1 ? "no puede" : "no pueden",
          action: "Reemplazar",
        },
        {
          n: missing.waiting.count,
          text: "sin responder",
          action: "Ver personas",
        },
      ].filter((line) => line.n > 0)
    : [];
  return (
    <div className="home-band">
      {meeting.blocks.length > 0 && (
        <DeskBand
          blocks={meeting.blocks}
          end={meeting.end}
          whole={meeting.whole}
        />
      )}
      {lines.length > 0 && (
        <ul className="home-gaps">
          {lines.map((line) => (
            <li key={line.action}>
              <span>
                <strong>{line.n}</strong> {line.text}
              </span>
              <Link className="button button-outline" href={people}>
                {line.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The songs of the activities the reader takes part in. */
export function HomeSongs({ meetingId }: { meetingId: string }) {
  const { wide, meeting } = useContext(Home);
  if (!wide || !meeting) return null;
  const songs = [
    ...new Map(
      meeting.blocks
        .filter((block) => meeting.whole || block.mine)
        .flatMap((block) => block.songs)
        .map((song) => [song.title, song]),
    ).values(),
  ];
  if (!songs.length) return null;
  return (
    <section className="inicio-group" aria-labelledby="ensayar-title">
      <h2 id="ensayar-title" className="inicio-group-title">
        Para ensayar
        {songs.length > SUMMARY_ROWS && (
          <Link
            className="title-action"
            href={`/cronograma/${meetingId}/ver?volver=inicio`}
          >
            Ver las {songs.length}
          </Link>
        )}
      </h2>
      <ol className="home-songs">
        {songs.slice(0, SUMMARY_ROWS).map((song) => (
          <li key={song.title}>
            <span>
              <strong>{song.title}</strong>
              {song.text && <small>{song.text}</small>}
            </span>
            {song.links?.map((link) => (
              <a
                key={link.href}
                className="button button-outline"
                href={link.href}
                target="_blank"
                rel="noreferrer"
                aria-label={`Escuchar ${song.title} en ${link.label}`}
              >
                <Play size={14} aria-hidden="true" />
                {link.label}
              </a>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The month of the person's next date, with their dates marked. */
export function HomeMonth({
  today,
  meetings,
}: {
  today: string;
  meetings: ParticipationMeeting[];
}) {
  const { wide } = useContext(Home);
  if (!wide || !meetings.length) return null;
  const first = meetings.map((m) => m.date).sort()[0];
  // «jueves, 31 de diciembre de 2026» without the day.
  const name = fullDateLabel(`${first}T12:00:00Z`, "UTC")
    .split(" de ")
    .slice(1)
    .join(" de ");
  return (
    <section className="inicio-group" aria-labelledby="mes-title">
      <h2 id="mes-title" className="inicio-group-title">
        {name.charAt(0).toUpperCase() + name.slice(1)}
      </h2>
      <div className="home-month">
        <ol>
          {["L", "M", "M", "J", "V", "S", "D"].map((name, index) => (
            <li key={index} className="home-month-name" aria-hidden="true">
              {name}
            </li>
          ))}
          {monthCells(first).map((day, index) => {
            const own = day && meetings.filter((m) => m.date === day);
            const waits = own && own.find((m) => m.pending);
            const shown = own && (waits || own[0]);
            return (
              <li
                key={day ?? `antes-${index}`}
                aria-current={day === today ? "date" : undefined}
              >
                {shown ? (
                  <Link
                    href={
                      waits
                        ? `/bandeja?tab=responder&meeting=${shown.id}`
                        : `/cronograma/${shown.id}/ver?volver=inicio`
                    }
                    data-tone={answerChip(shown.status).tone}
                    aria-label={`${shortDayLabel(shown.date)}: ${shown.title}, ${answerChip(shown.status).label}`}
                  >
                    {Number(shown.date.slice(8))}
                  </Link>
                ) : (
                  day && Number(day.slice(8))
                )}
              </li>
            );
          })}
        </ol>
        <p className="home-month-key">
          <i data-tone="ok" /> Confirmado <i data-tone="warn" /> Sin responder
        </p>
      </div>
    </section>
  );
}

/** Today's date, beside the greeting. */
export function HomeToday({ today }: { today: string }) {
  const { wide } = useContext(Home);
  return wide ? (
    <p className="home-today muted">
      {fullDateLabel(`${today}T12:00:00Z`, "UTC")}
    </p>
  ) : null;
}
