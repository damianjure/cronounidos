"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NavPending } from "@/components/ui/nav-pending";
import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { TapList, TapRow } from "@/components/tap-row";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { LoadingRegion } from "@/components/loading-region";
import { SkeletonTapList } from "@/components/page-skeleton";
import { monthTitle } from "@/lib/availability/calendar";
import { useMonthSwipe } from "./use-month-swipe";
import { SUMMARY_ROWS } from "@/lib/list-cuts";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  missingPeople,
  monthRange,
  summary,
  type CalendarFilter,
  type CalendarMeeting,
} from "@/lib/calendar/model";
// Theme-aware tokens from globals.css; the label always accompanies the color.

// Spoken date for screen readers ("1 de octubre"), not the raw ISO string.
const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" }).format(
    new Date(`${day}T12:00:00`),
  );

// Colors are always named in words: the border is never the only signal. Only
// from tablet up, where the cells draw each meeting with its border.
export function CalendarLegend({ ownTeam = false }: { ownTeam?: boolean }) {
  // A team Responsable only receives the figures of the teams they lead.
  const what = `cobertura de puestos requeridos${ownTeam ? " de tu equipo" : ""}`;
  return (
    <p className="muted calendar-legend">
      Borde = {what}: verde 90% o más y críticos confirmados · naranja 60–89% o
      falta un crítico · rojo menos de 60% · gris sin puestos. El punto de cada
      reunión muestra su tipo.
    </p>
  );
}
const dayTitle = (day: string) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })
    .format(new Date(`${day}T12:00:00Z`))
    .replace(/^./, (letter) => letter.toUpperCase());
const monthHref = (filter: CalendarFilter, month?: string) => {
  const query = new URLSearchParams({
    ...(month && { month }),
    ...(filter !== "all" && { filtro: filter }),
  }).toString();
  return `/calendario${query && `?${query}`}`;
};
// Chevrons and «Hoy»: short labels; the accessible names stay spelled out.
// «Hoy» goes first, so the arrows stay still when it comes and goes.
export function MonthNav({
  previous,
  next,
  filter = "all",
  isCurrent = false,
}: {
  previous: string;
  next: string;
  /** Already on the current month: «Hoy» would lead nowhere. */
  isCurrent?: boolean;
  /** Kept when the month changes. */
  filter?: CalendarFilter;
}) {
  const href = (month?: string) => monthHref(filter, month);
  return (
    <nav className="editor-toolbar" aria-label="Cambiar mes">
      {!isCurrent && (
        <Link
          className="button button-outline"
          href={href()}
          aria-label="Hoy, mes actual"
        >
          Hoy
          <NavPending loading="Cargando el mes actual" />
        </Link>
      )}
      <Link
        className="button button-outline"
        href={href(previous)}
        aria-label="Mes anterior"
      >
        <ChevronLeft size={20} aria-hidden="true" />
        <NavPending loading="Cargando el mes anterior" />
      </Link>
      <Link
        className="button button-outline"
        href={href(next)}
        aria-label="Mes siguiente"
      >
        <ChevronRight size={20} aria-hidden="true" />
        <NavPending loading="Cargando el mes siguiente" />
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
/** What the marks mean, only for the ones this month shows. */
function CalendarKey({
  meetings,
  missing,
  today,
}: {
  meetings: CalendarMeeting[];
  missing: boolean;
  today: boolean;
}) {
  const mine = meetings.some((meeting) => meeting.mine);
  const others = meetings.some((meeting) => !meeting.mine);
  if (!meetings.length && !today) return null;
  return (
    <ul className="calendar-key" aria-label="Qué significa cada marca">
      {mine && (
        <li>
          <span className="calendar-key-day" data-mine="true" />
          Te toca
        </li>
      )}
      {others && (
        <li className="calendar-key-phone">
          <span className="calendar-key-day" data-busy="true" />
          Hay reunión
        </li>
      )}
      {missing && (
        <li className="calendar-key-phone">
          <span className="calendar-day-missing">2</span>
          Faltan 2
        </li>
      )}
      {today && (
        <li>
          <span className="calendar-key-day" data-today="true" />
          Hoy
        </li>
      )}
    </ul>
  );
}
const turnLabel = ({ mine }: CalendarMeeting) =>
  `${mine?.done ? "Te tocó" : "Te toca"}${mine?.post ? `: ${mine.post}` : ""}`;
/** The small line of a cell: its coverage, or that it is a draft or already finished. */
const cellNote = (meeting: CalendarMeeting, detail: string) =>
  [
    detail,
    meeting.draft ? "Borrador" : "",
    meeting.finished ? "Finalizada" : "",
  ]
    .filter(Boolean)
    .join(" · ");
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
  const counts = showCoverage && !meeting.finished;
  const detail = !counts
    ? ""
    : state.percentage === null
      ? "Sin puestos"
      : `${Math.floor(state.percentage)}%`;
  const long = [
    meeting.teamName ?? meeting.typeName,
    counts ? stateLabel : null,
    meeting.mine ? turnLabel(meeting) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const drawn = cellNote(meeting, detail);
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
      data-coverage={
        showCoverage && !meeting.finished ? summary(meeting).color : undefined
      }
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

/** A meeting inside its day's cell, from tablet up. */
export function MeetingLink({
  meeting,
  showCoverage = true,
  ownTeam = false,
}: {
  meeting: CalendarMeeting;
  /** Coverage is for whoever has the Puestos tab. */
  showCoverage?: boolean;
  ownTeam?: boolean;
}) {
  const state = summary(meeting);
  // The name starts with exactly what is drawn (WCAG 2.5.3) and only then
  // adds the detail that the card leaves out.
  const counts = showCoverage && !meeting.finished;
  const detail = !counts
    ? ""
    : state.percentage === null
      ? "Sin puestos"
      : `${Math.floor(state.percentage)}%`;
  const drawn = cellNote(meeting, detail);
  return (
    <Link
      className="calendar-meeting"
      data-coverage={counts ? state.color : undefined}
      title={meeting.title}
      aria-label={meetingLabel(meeting, showCoverage, ownTeam)}
      href={meetingHref(meeting)}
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
          {meeting.title}
        </strong>{" "}
        {drawn && <small>{drawn}</small>}
      </span>
    </Link>
  );
}
/** Stable, so an unknown month does not redraw for nothing. */
const NONE: CalendarMeeting[] = [];
const meetingHref = (meeting: CalendarMeeting, from = "calendario") =>
  `/cronograma/${meeting.id}/ver?volver=${from}`;
/** From a chosen day: the way back opens that day again (`backTo`). */
const FROM_DAY = "calendario-dia";

/** How many confirmations are missing, in words; never a percentage. */
function coverageText(
  meeting: CalendarMeeting,
  today: string,
  ownTeam: boolean,
) {
  if (!meeting.total)
    return ownTeam ? "Sin puestos de tu equipo" : "Sin puestos requeridos";
  const missing = missingPeople(meeting, today);
  // A past day has nothing left to complete: it only tells what there was.
  if (!missing)
    return meeting.confirmed >= meeting.total
      ? "Todo confirmado"
      : `${meeting.confirmed} de ${meeting.total} confirmaciones`;
  const count =
    meeting.total === 1
      ? "Falta 1 confirmación"
      : `${missing === 1 ? "Falta" : "Faltan"} ${missing} de ${meeting.total} confirmaciones`;
  return `${count}${ownTeam ? " de tu equipo" : ""}${meeting.criticalMissing ? " · Falta un puesto crítico" : ""}`;
}

type RowProps = {
  meeting: CalendarMeeting;
  today: string;
  showCoverage: boolean;
  ownTeam: boolean;
};

/** «Lo que sigue»: the date tile and one line with what needs an answer. */
function UpcomingRow({ meeting, today, showCoverage }: RowProps) {
  const missing = showCoverage ? missingPeople(meeting, today) : 0;
  const notes = [
    meeting.mine && <span className="calendar-turn">{turnLabel(meeting)}</span>,
    missing > 0 && (
      <span className="calendar-missing">
        {missing === 1 ? "Falta" : "Faltan"} {missing}
      </span>
    ),
    meeting.draft && "Borrador",
  ].filter(Boolean);
  const parts = [
    shortDayLabel(meeting.date),
    meeting.startLocalTime,
    ...(notes.length ? notes : [meeting.teamName ?? meeting.typeName]),
  ].filter(Boolean);
  return (
    <TapRow
      href={meetingHref(meeting)}
      lead={
        <span className="calendar-tile" data-mine={meeting.mine && true}>
          <DateTile date={meeting.date} />
        </span>
      }
      title={meeting.title}
      detail={parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && " · "}
          {part}
        </Fragment>
      ))}
    />
  );
}

/** A meeting of the chosen day: your turn, your answer and what is missing. */
function DayRow({ meeting, today, showCoverage, ownTeam }: RowProps) {
  const missing = missingPeople(meeting, today) > 0;
  const kind = [
    meeting.teamName ?? meeting.typeName,
    meeting.draft && "Borrador",
    meeting.hasDraftChanges && !meeting.finished && "Con cambios sin publicar",
    meeting.finished && "Finalizada",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <TapRow
      href={meetingHref(meeting, FROM_DAY)}
      title={[meeting.startLocalTime, meeting.title]
        .filter(Boolean)
        .join(" · ")}
      detail={
        <>
          {meeting.mine && (
            <span className="calendar-line calendar-turn">
              {turnLabel(meeting)}
              {!meeting.mine.done &&
                ` · ${meeting.mine.pending ? "Sin responder" : "Confirmado"}`}
            </span>
          )}
          {showCoverage && !meeting.finished && (
            <span
              className={`calendar-line${missing ? " calendar-missing" : ""}`}
            >
              {coverageText(meeting, today, ownTeam)}
            </span>
          )}
          {kind && <span className="calendar-line">{kind}</span>}
        </>
      }
    />
  );
}

const byDay = (meetings: CalendarMeeting[]) => {
  const days = new Map<string, CalendarMeeting[]>();
  for (const meeting of meetings) {
    const list = days.get(meeting.date) ?? [];
    list.push(meeting);
    days.set(meeting.date, list);
  }
  return days;
};
/** Who is missing in those meetings; 0 for whoever does not see the coverage. */
const missingIn = (
  rows: CalendarMeeting[],
  today: string,
  showCoverage: boolean,
) =>
  showCoverage
    ? rows.reduce((sum, row) => sum + missingPeople(row, today), 0)
    : 0;

type Month = ReturnType<typeof monthRange>;

/** The weeks of a month with their marks. */
function MonthGrid({
  meetings,
  range,
  canCreate,
  today,
  selected = null,
  showCoverage,
  ownTeam,
  onChoose,
}: {
  meetings: CalendarMeeting[];
  range: Month;
  canCreate: boolean;
  today: string;
  selected?: string | null;
  showCoverage: boolean;
  ownTeam: boolean;
  onChoose?: (day: string) => void;
}) {
  const grouped = byDay(meetings);
  return (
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
        const missing = missingIn(rows, today, showCoverage);
        return (
          <section
            className="calendar-day"
            key={day}
            aria-label={day}
            data-selected={day === selected}
            data-past={day < today || undefined}
            data-busy={rows.length > 0 || undefined}
            data-mine={rows.some((meeting) => meeting.mine) || undefined}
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
                aria-current={day === today ? "date" : undefined}
                onClick={() => onChoose?.(day)}
              >
                <time dateTime={day}>{Number(day.slice(-2))}</time>
              </button>
            </h3>
            {/* Phone only; the day's button already says it in words. */}
            {missing > 0 && (
              <span className="calendar-day-missing" aria-hidden="true">
                {missing}
              </span>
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
  );
}

export function CalendarMonth({
  meetings,
  range,
  canCreate,
  today,
  initialDay,
  showCoverage = true,
  ownTeam = false,
  loading = false,
  pager,
}: {
  /** In order (see `byDateAndTime`). */
  meetings: CalendarMeeting[];
  range: Month;
  canCreate: boolean;
  today: string;
  /** Without a day, what comes next is shown under the month. */
  initialDay?: string;
  showCoverage?: boolean;
  ownTeam?: boolean;
  /** Already on this month, its meetings still on the way. */
  loading?: boolean;
  pager?: ReturnType<typeof useMonthSwipe> & {
    /** Meetings of the months already seen. */
    known: Record<string, CalendarMeeting[]>;
  };
}) {
  const mobile = useMobileLayout();
  const asked = useSearchParams()?.get("dia");
  const [picked, setSelected] = useState<string | null>(
    initialDay ?? asked ?? null,
  );
  // A day of another month is let go as soon as the month changes.
  const selected = picked && range.days.includes(picked) ? picked : null;
  if (picked !== selected) setSelected(selected);
  // Kept in the address without asking the server: coming back shows it again.
  const choose = (day: string | null) => {
    setSelected(day);
    const url = new URL(window.location.href);
    if (day) url.searchParams.set("dia", day);
    else url.searchParams.delete("dia");
    window.history.replaceState(null, "", url);
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const agenda = useRef<HTMLElement>(null);
  const shown = useRef({ day: selected, month: range.from });
  // On a phone the agenda sits under the grid: bring its title into view after
  // a tap, only when it was off screen ("nearest" never moves what is visible).
  useEffect(() => {
    const { day, month } = shown.current;
    shown.current = { day: selected, month: range.from };
    if (day === selected || month !== range.from) return;
    if (!window.matchMedia("(max-width: 700px)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.current?.scrollIntoView({
      block: "nearest",
      behavior: calm ? "auto" : "smooth",
    });
  }, [selected, range.from]);
  const dayMeetings = meetings.filter(({ date }) => date === selected);
  // A month already over lists everything it had.
  const isPast = range.to <= today;
  const upcoming = isPast
    ? meetings
    : meetings.filter((meeting) => meeting.date >= today && !meeting.finished);
  const monthName = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${range.from}T12:00:00Z`));
  const row = { today, showCoverage, ownTeam };
  // Beside the month only while it slides: the neighbour that comes in.
  const side = (way: -1 | 1) => {
    const month = way < 0 ? range.previous : range.next;
    return (
      pager?.sliding && (
        <div className="calendar-pane" data-way={way} inert>
          <MonthGrid
            {...row}
            meetings={pager.known[month] ?? NONE}
            range={monthRange(month)}
            canCreate={canCreate}
          />
        </div>
      )
    );
  };
  return (
    <div
      className={`calendar-month-layout${mobile ? " calendar-month-mobile" : ""}`}
    >
      <div className="calendar-scroll" {...pager?.handlers}>
        <div className="calendar-pager" ref={pager?.track}>
          {side(-1)}
          <div data-way="0">
            <MonthGrid
              {...row}
              meetings={meetings}
              range={range}
              canCreate={canCreate}
              selected={selected}
              onChoose={choose}
            />
          </div>
          {side(1)}
        </div>
        <CalendarKey
          meetings={meetings}
          missing={missingIn(meetings, today, showCoverage) > 0}
          today={range.days.includes(today)}
        />
        <CalendarTypeKey meetings={meetings} />
      </div>
      <section
        className="calendar-selected-day"
        ref={agenda}
        tabIndex={-1}
        aria-label={selected ? "Reuniones del día" : "Lo que sigue"}
      >
        {selected ? (
          <>
            <div aria-live="polite" aria-atomic="true">
              <h3 ref={heading}>{dayTitle(selected)}</h3>
              {loading ? null : dayMeetings.length ? (
                <TapList>
                  {dayMeetings.map((meeting) => (
                    <DayRow key={meeting.id} meeting={meeting} {...row} />
                  ))}
                </TapList>
              ) : (
                <p className="muted">Sin reuniones</p>
              )}
            </div>
            {canCreate && (
              <Link
                className="button button-outline"
                href={`/cronograma/nueva?date=${selected}&volver=${FROM_DAY}`}
              >
                + Crear reunión para el {dayLabel(selected)}
              </Link>
            )}
            <button
              className="button button-text"
              type="button"
              onClick={() => {
                choose(null);
                // This button goes away: focus stays on what replaces it.
                agenda.current?.focus({ preventScroll: true });
              }}
            >
              Ver {isPast ? "todo el mes" : "lo que sigue"}
            </button>
          </>
        ) : (
          <>
            <h3>
              {isPast ? "Reuniones de" : "Lo que sigue en"} {monthName}
            </h3>
            {loading ? (
              <LoadingRegion label={`Cargando ${monthName}`}>
                <SkeletonTapList rows={4} />
              </LoadingRegion>
            ) : upcoming.length ? (
              <TapList>
                {upcoming.slice(0, SUMMARY_ROWS).map((meeting) => (
                  <UpcomingRow key={meeting.id} meeting={meeting} {...row} />
                ))}
              </TapList>
            ) : (
              <p className="muted">
                {meetings.length ? "No quedan" : "No hay"} reuniones en{" "}
                {monthName}
              </p>
            )}
            {upcoming.length > SUMMARY_ROWS && (
              <details className="place-more">
                <summary>Ver las {upcoming.length}</summary>
                <TapList>
                  {upcoming.slice(SUMMARY_ROWS).map((meeting) => (
                    <UpcomingRow key={meeting.id} meeting={meeting} {...row} />
                  ))}
                </TapList>
              </details>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/**
 * The month with its title and arrows. On a phone it also changes by swiping:
 * the neighbour's days come in with the finger and its meetings a moment later,
 * with the title and the arrows already on the new month.
 */
export function CalendarBoard({
  meetings,
  range,
  filter,
  children,
  ...props
}: Omit<ComponentProps<typeof CalendarMonth>, "loading" | "pager"> & {
  filter: CalendarFilter;
  /** Between the title and the month. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const month = range.from.slice(0, 7);
  const [view, setView] = useState(month);
  const [seen, setSeen] = useState({ [month]: meetings });
  if (seen[month] !== meetings) setSeen({ ...seen, [month]: meetings });
  const known = { ...seen, [month]: meetings };
  const shown = view === month ? range : monthRange(view);
  const swipe = useMonthSwipe({
    onLeave: (way) =>
      startTransition(() =>
        router.push(monthHref(filter, way < 0 ? shown.previous : shown.next), {
          scroll: false,
        }),
      ),
    onLand: (way) => setView(way < 0 ? shown.previous : shown.next),
  });
  // Arrows, «Hoy» and Back decide on the server; a swipe is ahead of it.
  if (view !== month && !pending && !swipe.sliding) setView(month);
  return (
    <>
      <div className="section-title">
        <h2>{monthTitle(Number(view.slice(0, 4)), Number(view.slice(5)))}</h2>
        <MonthNav
          previous={shown.previous}
          next={shown.next}
          filter={filter}
          isCurrent={view === props.today.slice(0, 7)}
        />
      </div>
      {children}
      <CalendarMonth
        {...props}
        meetings={known[view] ?? NONE}
        range={shown}
        loading={!known[view]}
        pager={{ ...swipe, known }}
      />
    </>
  );
}
