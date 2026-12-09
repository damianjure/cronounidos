"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DateTile } from "@/components/date-tile";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  monthRange,
  summary,
  type CalendarMeeting,
} from "@/lib/calendar/model";
// Theme-aware tokens from globals.css; the label always accompanies the color.

// Spoken date for screen readers ("1 de octubre"), not the raw ISO string.
const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" }).format(
    new Date(`${day}T12:00:00`),
  );

// Colors are always named in words: the border is never the only signal. The
// full line shows from tablet up; on a phone the same words sit inside a fold
// so the month grid keeps the screen. Both come from `COVERAGE_LEGEND`.
const COVERAGE_LEGEND = [
  ["Verde", "90% o más y críticos confirmados"],
  ["Naranja", "60–89% o falta un crítico"],
  ["Rojo", "menos de 60%"],
  ["Gris", "sin puestos"],
] as const;

export function CalendarLegend({ ownTeam = false }: { ownTeam?: boolean }) {
  // A team Responsable only receives the figures of the teams they lead.
  const what = `cobertura de puestos requeridos${ownTeam ? " de tu equipo" : ""}`;
  return (
    <>
      <p className="muted calendar-legend">
        Borde = {what}:{" "}
        {COVERAGE_LEGEND.map(
          ([name, rule]) => `${name.toLowerCase()} ${rule}`,
        ).join(" · ")}
        . Punto = tipo de reunión.
      </p>
      <details className="muted calendar-legend-fold">
        <summary>¿Qué significan los colores?</summary>
        <p>Borde = {what}</p>
        <ul>
          {COVERAGE_LEGEND.map(([name, rule]) => (
            <li key={name}>
              {name}: {rule}
            </li>
          ))}
        </ul>
        <p>Punto = tipo de reunión</p>
      </details>
    </>
  );
}
// Chevrons and «Hoy»: short labels; the accessible names stay spelled out.
export function MonthNav({
  previous,
  next,
}: {
  previous: string;
  next: string;
}) {
  return (
    <nav className="editor-toolbar" aria-label="Cambiar mes">
      <Link
        className="button button-outline"
        href={`/calendario?month=${previous}`}
        aria-label="Mes anterior"
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </Link>
      <Link
        className="button button-outline"
        href="/calendario"
        aria-label="Hoy, mes actual"
      >
        Hoy
      </Link>
      <Link
        className="button button-outline"
        href={`/calendario?month=${next}`}
        aria-label="Mes siguiente"
      >
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    </nav>
  );
}
/** The month's meeting types with their dot color, so the dots are never a riddle. */
export function calendarTypeKey(meetings: CalendarMeeting[]) {
  const seen = new Map<string, string>();
  for (const meeting of meetings) {
    const name =
      meeting.typeName ?? (meeting.teamName ? "De equipo" : "Sin tipo");
    if (!seen.has(name)) seen.set(name, meeting.typeColor);
  }
  return [...seen].map(([name, color]) => ({ name, color }));
}
export function CalendarTypeKey({ meetings }: { meetings: CalendarMeeting[] }) {
  const types = calendarTypeKey(meetings);
  if (!types.length) return null;
  return (
    <ul className="calendar-types" aria-label="Tipos de reunión">
      {types.map(({ name, color }) => (
        <li key={name}>
          <span
            className="calendar-dot"
            aria-hidden="true"
            style={{ background: color }}
          />
          {name}
        </li>
      ))}
    </ul>
  );
}
const MAX_DOTS = 3;
// Phone cells show only this: the full text lives in the selected-day card.
function DayDots({
  meetings,
  showCoverage,
}: {
  meetings: CalendarMeeting[];
  showCoverage: boolean;
}) {
  const extra = meetings.length - MAX_DOTS;
  return (
    <span className="calendar-day-dots" aria-hidden="true">
      {meetings.slice(0, MAX_DOTS).map((meeting) => (
        <span
          className="calendar-dot"
          key={meeting.id}
          data-coverage={showCoverage ? summary(meeting).color : undefined}
          style={{ background: meeting.typeColor }}
        />
      ))}
      {extra > 0 && <span className="calendar-dots-more">+{extra}</span>}
    </span>
  );
}
/** Same words as the compact card's link: time, name, coverage, draft, type. */
function meetingLabel(
  meeting: CalendarMeeting,
  showCoverage: boolean,
  ownTeam: boolean,
) {
  const state = summary(meeting);
  const stateLabel =
    ownTeam && state.percentage === null
      ? "Sin puestos de tu equipo"
      : state.label;
  const detail = !showCoverage
    ? ""
    : state.percentage === null
      ? "Sin puestos"
      : `${Math.floor(state.percentage)}%`;
  const long = [
    meeting.teamName ?? meeting.typeName,
    showCoverage ? stateLabel : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const drawn = [detail, meeting.draft ? "Borrador" : ""]
    .filter(Boolean)
    .join(" · ");
  return `${meeting.startLocalTime ? `${meeting.startLocalTime} · ` : ""}${meeting.title}${drawn ? ` ${drawn}` : ""}${long ? ` · ${long}` : ""}`;
}

/** Desktop month cell: one line, name only. Not a target: the cell selects the day. */
function MeetingChip({
  meeting,
  showCoverage,
}: {
  meeting: CalendarMeeting;
  showCoverage: boolean;
}) {
  return (
    <span
      className="calendar-chip"
      data-coverage={showCoverage ? summary(meeting).color : undefined}
      title={`${meeting.startLocalTime ? `${meeting.startLocalTime} · ` : ""}${meeting.title}`}
    >
      <span
        aria-hidden="true"
        className="calendar-indicator"
        style={{ background: meeting.typeColor }}
      />
      <span className="calendar-chip-text">{meeting.title}</span>
    </span>
  );
}

export function MeetingLink({
  meeting,
  compact = false,
  showCoverage = true,
  ownTeam = false,
}: {
  meeting: CalendarMeeting;
  compact?: boolean;
  /** Coverage is for whoever has the Puestos tab. */
  showCoverage?: boolean;
  ownTeam?: boolean;
}) {
  const state = summary(meeting);
  const stateLabel =
    ownTeam && state.percentage === null
      ? "Sin puestos de tu equipo"
      : state.label;
  // The name starts with exactly what is drawn (WCAG 2.5.3) and only then
  // adds the detail that the compact card leaves out.
  const detail = !showCoverage
    ? ""
    : state.percentage === null
      ? "Sin puestos"
      : `${Math.floor(state.percentage)}%`;
  // A team meeting has no type: its team says what it is.
  const long = [
    meeting.teamName ?? meeting.typeName,
    showCoverage ? stateLabel : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const draft = meeting.draft ? "Borrador" : "";
  const drawn = [compact ? detail : long, draft].filter(Boolean).join(" · ");
  const title = meeting.title;
  const label = `${meeting.startLocalTime ? `${meeting.startLocalTime} · ` : ""}${title}${drawn ? ` ${drawn}` : ""}${compact && long ? ` · ${long}` : ""}`;
  return (
    <Link
      className="calendar-meeting"
      data-coverage={showCoverage ? state.color : undefined}
      title={title}
      aria-label={label}
      href={`/cronograma/${meeting.id}/ver?volver=calendario`}
    >
      <span
        aria-hidden="true"
        className="calendar-indicator"
        style={{ background: meeting.typeColor }}
      />
      <span>
        <strong>
          {meeting.startLocalTime && (
            <time>
              {meeting.startLocalTime}
              <span className="calendar-time-sep"> · </span>
            </time>
          )}
          {title}
        </strong>{" "}
        {drawn && <small>{drawn}</small>}
      </span>
    </Link>
  );
}

export function CalendarMonth({
  meetings,
  range,
  canCreate,
  initialDay,
  showCoverage = true,
  ownTeam = false,
}: {
  meetings: CalendarMeeting[];
  range: ReturnType<typeof monthRange>;
  canCreate: boolean;
  initialDay: string;
  showCoverage?: boolean;
  ownTeam?: boolean;
}) {
  const mobile = useMobileLayout();
  const [selected, setSelected] = useState(initialDay);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(selected);
  // On a phone the agenda sits under the grid: bring its title into view after
  // a tap, only when it was off screen ("nearest" never moves what is visible).
  useEffect(() => {
    if (shown.current === selected) return;
    shown.current = selected;
    if (!window.matchMedia("(max-width: 700px)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.current?.scrollIntoView({
      block: "nearest",
      behavior: calm ? "auto" : "smooth",
    });
  }, [selected]);
  const grouped = useMemo(() => {
    const days = new Map<string, CalendarMeeting[]>();
    for (const meeting of meetings) {
      const list = days.get(meeting.date) ?? [];
      list.push(meeting);
      days.set(meeting.date, list);
    }
    return days;
  }, [meetings]);
  const dayTitle = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })
    .format(new Date(`${selected}T12:00:00Z`))
    .replace(/^./, (letter) => letter.toUpperCase());
  const dayMeetings = grouped.get(selected) ?? [];
  return (
    <div
      className={`calendar-month-layout${mobile ? " calendar-month-mobile" : ""}`}
    >
      <div className="calendar-scroll">
        <div className="calendar-grid">
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => (
            <div className="calendar-weekday" key={day}>
              {day}
            </div>
          ))}
          {Array.from({ length: range.padding }, (_, index) => (
            <div key={`pad-${index}`} aria-hidden="true" />
          ))}
          {range.days.map((day) => {
            const rows = grouped.get(day) ?? [];
            return (
              <section
                className="calendar-day"
                key={day}
                aria-label={day}
                data-selected={day === selected}
              >
                <h3>
                  <button
                    className="calendar-day-select"
                    type="button"
                    aria-label={`Ver reuniones del ${dayLabel(day)}${
                      rows.length
                        ? `: ${rows.length === 1 ? "1 reunión" : `${rows.length} reuniones`}. ${rows.map((meeting) => meetingLabel(meeting, showCoverage, ownTeam)).join("; ")}`
                        : ""
                    }`}
                    aria-pressed={day === selected}
                    onClick={() => setSelected(day)}
                  >
                    <time dateTime={day}>{Number(day.slice(-2))}</time>
                  </button>
                </h3>
                {rows.length > 0 && (
                  <DayDots meetings={rows} showCoverage={showCoverage} />
                )}
                {rows.length > 0 && (
                  <span
                    className="calendar-day-count"
                    aria-label={`${rows.length} reuniones`}
                  >
                    {rows.length}
                  </span>
                )}
                {rows.length > 0 && (
                  <div className="calendar-chips" aria-hidden="true">
                    {rows.slice(0, 2).map((meeting) => (
                      <MeetingChip
                        key={meeting.id}
                        meeting={meeting}
                        showCoverage={showCoverage}
                      />
                    ))}
                    {rows.length > 2 && (
                      <span className="calendar-chips-more">
                        +{rows.length - 2} más
                      </span>
                    )}
                  </div>
                )}
                {rows.length === 2 ? (
                  <div className="calendar-day-pair">
                    {rows.map((meeting) => (
                      <MeetingLink
                        key={meeting.id}
                        meeting={meeting}
                        showCoverage={showCoverage}
                        ownTeam={ownTeam}
                        compact
                      />
                    ))}
                  </div>
                ) : rows.length > 2 ? (
                  <details open={day === selected}>
                    <summary aria-label={`${rows.length} reuniones el ${day}`}>
                      {rows.length} reuniones
                    </summary>
                    {rows.map((meeting) => (
                      <MeetingLink
                        key={meeting.id}
                        meeting={meeting}
                        showCoverage={showCoverage}
                        ownTeam={ownTeam}
                        compact
                      />
                    ))}
                  </details>
                ) : (
                  rows.map((meeting) => (
                    <MeetingLink
                      key={meeting.id}
                      meeting={meeting}
                      showCoverage={showCoverage}
                      ownTeam={ownTeam}
                      compact
                    />
                  ))
                )}
                {!rows.length &&
                  (canCreate ? (
                    <Link
                      // One per empty day: prefetching each one asked the
                      // server for «Nueva reunión» ~30 times per visit.
                      prefetch={false}
                      className="calendar-add"
                      aria-label={`Crear reunión el ${day}`}
                      href={`/cronograma/nueva?date=${day}&volver=calendario`}
                    >
                      +
                    </Link>
                  ) : (
                    <span className="visually-hidden">Sin reuniones</span>
                  ))}
              </section>
            );
          })}
        </div>
        <CalendarTypeKey meetings={meetings} />
      </div>
      <section
        className="calendar-selected-day"
        aria-label="Agenda del día seleccionado"
      >
        <div aria-live="polite" aria-atomic="true">
          <div className="calendar-day-head">
            <DateTile date={selected} kind="weekday" />
            <div>
              <h3 ref={heading}>{dayTitle}</h3>
              <small className="muted">
                {dayMeetings.length
                  ? dayMeetings.length === 1
                    ? "1 reunión"
                    : `${dayMeetings.length} reuniones`
                  : "Sin reuniones"}
              </small>
            </div>
          </div>
          {dayMeetings.length ? (
            <ul className="member-list">
              {dayMeetings.map((meeting) => (
                <li key={meeting.id}>
                  <MeetingLink
                    meeting={meeting}
                    showCoverage={showCoverage}
                    ownTeam={ownTeam}
                  />
                  {meeting.hasDraftChanges && (
                    <p className="muted">
                      Hay cambios sin publicar; se muestra el plan vigente.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            meetings.length > 0 && (
              <p className="muted">Tocá un día con punto para ver su agenda</p>
            )
          )}
        </div>
        {canCreate && (
          <Link
            className="button button-outline"
            href={`/cronograma/nueva?date=${selected}&volver=calendario`}
          >
            + Crear reunión para el {dayLabel(selected)}
          </Link>
        )}
      </section>
    </div>
  );
}
