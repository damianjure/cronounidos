"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Plane, Users } from "lucide-react";
import { AddDaysForm } from "@/components/availability/add-days-form";
import { BlockedConflicts } from "@/components/availability/blocked-conflicts";
import { DayAnswers } from "@/components/availability/day-answers";
import { AnswerButton } from "@/components/confirmations/answer-button";
import { answerDetail } from "@/components/confirmations/answer-detail";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { StripBlocks, useWide } from "@/components/meeting/meeting-desk";
import { AvailabilityNotices } from "@/components/respuestas/availability-notices";
import { TripList } from "@/components/respuestas/trip-list";
import { StatusPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { useDeskRead } from "@/components/use-desk-read";
import { respondAssignments } from "@/lib/confirmation-actions";
import { dateTileParts } from "@/lib/date-tile";
import {
  expectedRows,
  postNames,
  topActionRows,
} from "@/lib/confirmations/model";
import type { ServiceDeskData, ServiceUpcoming } from "@/lib/service-desk-load";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import { answerChip } from "@/lib/status-chip";

type Query = { tab?: string; ok?: string; error?: string; t?: string };
type Linked = Extract<ServiceDeskData, { personId: string }>;

/**
 * «Mi servicio» on a computer: the three tabs in one view. A phone, and an
 * account without a person, get the tabs as they always were.
 */
export function ServiceScreen({
  stamp,
  query,
  children,
}: {
  /** Changes with every new render of the page: read again after an answer. */
  stamp: string;
  query: Query;
  children: React.ReactNode;
}) {
  const wide = useWide();
  const read = useDeskRead<ServiceDeskData>(
    wide ? `/api/mi-servicio?s=${stamp}` : null,
  );
  // The last answer stays up while the next one comes.
  const [last, setLast] = useState<ServiceDeskData | "failed" | null>(null);
  if (read && read !== last) setLast(read);
  const data = read ?? last;
  if (!wide || data === "failed" || (data && data.personId === null))
    return children;
  if (!data)
    return (
      <>
        <div className="page-heading" data-desk-heading>
          <h1>Mi servicio</h1>
        </div>
        <p className="muted" role="status">
          Cargando tus fechas…
        </p>
      </>
    );
  return <Desk data={data} query={query} />;
}

/** The trip form is folded under the days: open it and go there. */
function addTrip() {
  const fold = document.querySelector<HTMLDetailsElement>(".day-answers-trip");
  if (!fold) return;
  fold.open = true;
  fold.scrollIntoView({ block: "nearest" });
  fold.querySelector("input")?.focus();
}

function Desk({ data, query }: { data: Linked; query: Query }) {
  const { availability: days, upcoming, past, personId, today } = data;
  // Old links to a tab go to its part of the one view.
  useEffect(() => {
    const part = document.getElementById(`service-${query.tab}`);
    part?.scrollIntoView({ block: "nearest" });
    part?.focus({ preventScroll: true });
  }, [query.tab]);
  const solid = upcoming?.find((date) =>
    date.own.some((row) => row.status === "pending"),
  )?.id;
  return (
    <>
      <div className="page-heading" data-desk-heading>
        <h1>Mi servicio</h1>
        <p
          className="muted service-functions"
          id="service-funciones"
          tabIndex={-1}
        >
          {data.functions ?? "No pudimos cargar tus funciones."}
        </p>
        {days !== "failed" && (
          <button
            type="button"
            className="button button-outline"
            onClick={addTrip}
          >
            <Plane size={18} aria-hidden="true" />
            Cargar un viaje
          </button>
        )}
      </div>
      <div className="work-desk service-desk">
        <div className="service-dates" id="service-fechas">
          <section aria-label="Tus próximas fechas">
            <h2>Tus próximas fechas</h2>
            {!upcoming ? (
              <ErrorState title="No se pudo cargar" />
            ) : !upcoming.length ? (
              <EmptyState
                title="No tenés fechas próximas"
                hint="Cuando te asignen, aparecen acá."
              />
            ) : (
              <ul className="service-list">
                {upcoming.map((date) => (
                  <Upcoming
                    key={date.id}
                    date={date}
                    personId={personId}
                    primary={date.id === solid}
                  />
                ))}
              </ul>
            )}
          </section>
          {past && (
            <section aria-label="Ya serviste">
              <h2>
                Ya serviste{" "}
                {(past.length > 0 || data.participation !== 0) && (
                  <small className="muted">
                    {data.participation === null
                      ? "No se pudo cargar"
                      : `${data.participation} ${data.participation === 1 ? "vez" : "veces"} este año`}
                  </small>
                )}
              </h2>
              {past.length ? (
                <ul className="service-past">
                  {past.map((date) => (
                    <li key={date.id}>
                      <strong>{meetingDayLabel(date.date)}</strong>
                      <Link
                        href={`/cronograma/${date.id}/ver?volver=mi-servicio`}
                      >
                        {date.title}
                      </Link>
                      <span className="muted">{date.post}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No tenés fechas pasadas confirmadas</p>
              )}
            </section>
          )}
        </div>
        <section
          className="work-pane service-availability"
          id="service-disponibilidad"
          tabIndex={-1}
          aria-labelledby="service-days-title"
        >
          <h2 id="service-days-title">¿Qué domingos podés?</h2>
          <AvailabilityNotices query={query} />
          {!!data.pending && (
            <p className="notice">
              <Link href="/bandeja?tab=responder#disponibilidad">
                {data.pending === 1
                  ? "1 consulta de disponibilidad por responder"
                  : `${data.pending} consultas de disponibilidad por responder`}
              </Link>
            </p>
          )}
          {days === "failed" ? (
            <ErrorState title="No se pudieron cargar los días" />
          ) : (
            <>
              <DayAnswers
                personId={personId}
                mine
                embedded
                from={days.from}
                last={days.last}
                days={days.days}
                answers={days.answers}
                told={days.told}
                locked={days.locked}
                trips={days.trips}
                saved={query.ok === "dias" ? query.t : undefined}
                grid
                due={upcoming
                  ?.filter(
                    (date) =>
                      date.status === "pending" || date.status === "unsure",
                  )
                  .map((date) => date.date)}
              >
                <AddDaysForm
                  key={query.ok === "agregado" ? query.t : "new"}
                  personId={personId}
                  today={today}
                  mine
                  embedded
                />
              </DayAnswers>
              <BlockedConflicts
                meetings={days.conflicts.conflicts}
                personId={personId}
                failed={days.conflicts.failed}
                saved={
                  query.ok === "agregado" || query.ok === "dias"
                    ? query.t
                    : undefined
                }
              />
              <TripList trips={days.listed} personId={personId} mine embedded />
              {days.canAsk && (
                <TapList>
                  <TapRow
                    href="/mi-area/equipo?tab=disponibilidad"
                    title="Disponibilidad de mi equipo"
                    detail="Preguntar quién puede"
                    lead={
                      <span className="tap-row-icon">
                        <Users size={20} aria-hidden="true" />
                      </span>
                    }
                  />
                </TapList>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

/** The day itself, not the days left: these rows are read as a calendar. */
function DayTile({ date }: { date: string }) {
  // Counted from the day after, the shared tile gives day and month.
  const { number, label } = dateTileParts(date, "9999-12-31");
  return (
    <span className="date-tile" aria-hidden="true">
      <strong>{number}</strong>
      <span>{label}</span>
    </span>
  );
}

function Upcoming({
  date,
  personId,
  primary,
}: {
  date: ServiceUpcoming;
  personId: string;
  primary: boolean;
}) {
  const names = date.with;
  return (
    <li>
      <DayTile date={date.date} />
      <div className="service-what">
        <Link href={`/cronograma/${date.id}/ver?volver=mi-servicio`}>
          {date.title}
          <span className="sr-only">, {meetingDayLabel(date.date)}</span>
        </Link>
        <p className="muted">
          {[date.post, date.hours].filter(Boolean).join(" · ")}
        </p>
        {date.failed && (
          <p role="alert">
            No pudimos cargar tu turno.{" "}
            <Link href={`/cronograma/${date.id}/ver?volver=mi-servicio`}>
              Responder en la reunión
            </Link>
          </p>
        )}
        {date.strip.length > 0 && <StripBlocks blocks={date.strip} />}
        {names.length > 0 && (
          <p className="muted">
            Con {names.slice(0, 4).join(", ")}
            {names.length > 4 && ` y ${names.length - 4} más`}
          </p>
        )}
      </div>
      <Answer date={date} personId={personId} primary={primary} />
    </li>
  );
}

/** The turn's answer in place, with the action the turn's card uses. */
function Answer({
  date,
  personId,
  primary,
}: {
  date: ServiceUpcoming;
  personId: string;
  primary: boolean;
}) {
  const rows = topActionRows(date.own);
  const chip = answerChip(date.status);
  const waiting = date.status === "pending" || date.status === "unsure";
  // The alert beside the date already says where to answer.
  if (date.failed && waiting) return null;
  if (!waiting || !rows.length)
    return (
      <StatusPill tone={chip.tone} icon={chip.icon}>
        {date.status === "confirmed" ? "Confirmaste" : chip.label}
      </StatusPill>
    );
  const detail = answerDetail(date, postNames(rows));
  const hidden = (
    <>
      {/* «aqui»: the answer stays on this screen. */}
      <input type="hidden" name="volver" value="aqui" />
      <input type="hidden" name="meetingId" value={date.id} />
      <input type="hidden" name="personId" value={personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(rows))}
      />
    </>
  );
  return (
    <div className="service-answer">
      {date.status === "unsure" && (
        <StatusPill tone={chip.tone} icon={chip.icon}>
          {chip.label}
        </StatusPill>
      )}
      <form action={respondAssignments}>
        {hidden}
        <AnswerButton
          status="confirmed"
          detail={detail}
          variant={primary ? "default" : "outline"}
        >
          Confirmar
        </AnswerButton>
      </form>
      <form action={respondAssignments}>
        {hidden}
        <AnswerButton status="unavailable" detail={detail} variant="outline">
          No puedo
        </AnswerButton>
      </form>
    </div>
  );
}
