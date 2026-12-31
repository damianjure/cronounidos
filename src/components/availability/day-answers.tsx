"use client";
import { useActionState, useId, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { DayAnswersMonth } from "@/components/availability/day-answers-month";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";
import { saveDayAnswers } from "@/app/(interno)/disponibilidad/actions";
import {
  answersLabel,
  dayChanges,
  keepDraft,
  nextAnswer,
  type DayAnswer,
  type DayAnswers as Answers,
  type DayDraft,
} from "@/lib/availability/day-answers";
import { useUnsavedChanges } from "@/components/editor/use-unsaved-changes";
import { groupByMonth } from "@/lib/availability/day-picker";
import { monthTitle } from "@/lib/availability/calendar";

const weekday = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
const spoken = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

/** The calendar's two buttons share a row; the list keeps its one. */
function DayActions({
  grid,
  all,
  many,
  label,
  onAll,
  children,
}: {
  grid: boolean;
  all: boolean;
  many: boolean;
  label: string;
  onAll: () => void;
  children: ReactNode;
}) {
  if (!grid) return children;
  return (
    <div className="day-month-actions">
      {many && (
        <button type="button" className="button button-outline" onClick={onAll}>
          {all ? "Limpiar" : label}
        </button>
      )}
      {children}
    </div>
  );
}

/**
 * «¿Qué domingos podés?»: one list for both answers. The answer lives on the
 * day itself (one tap «puedo», two «no puedo», three clears it) and everything
 * goes in one save. Days inside a trip only say so: the trip is removed below.
 */
export function DayAnswers({
  personId,
  mine,
  embedded,
  from,
  last,
  days,
  answers,
  told = {},
  locked,
  trips,
  saved,
  grid = false,
  due = [],
  children,
}: {
  personId: string;
  mine: boolean;
  /** Inside Mi servicio: saving comes back there. */
  embedded: boolean;
  /** First and last day that can be answered. */
  from: string;
  last: string;
  days: string[];
  answers: Answers;
  /** Days answered to a question: said unless this list says otherwise. */
  told?: Answers;
  locked: string[];
  /** Ranges saved as trips, `[from, to]`: their days cannot be answered. */
  trips: string[][];
  /** Set right after a save, so it is said out loud. */
  saved?: string;
  /** Month calendars instead of the list; only «Mi servicio» on a computer. */
  grid?: boolean;
  /** With `grid`: days the person serves and has not answered. */
  due?: string[];
  /** The trip form, folded next to «Otro día». */
  children: ReactNode;
}) {
  const [state, action, pending] = useActionState(saveDayAnswers, {
    message: "",
  });
  const { ref } = useFormFeedback(state);
  const id = useId();
  const [draft, setDraft] = useState<DayDraft>({});
  const [extras, setExtras] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [hint, setHint] = useState("");
  // The screen stays mounted after a save: drop what the server now answers.
  const [known, setKnown] = useState(answers);
  if (JSON.stringify(known) !== JSON.stringify(answers)) {
    setKnown(answers);
    setDraft(keepDraft(known, answers, draft));
  }

  const can = mine ? "puedo" : "puede";
  const inTrip = (d: string) =>
    locked.includes(d) || trips.some(([a, b]) => a <= d && d <= b);
  const answerOf = (d: string): DayAnswer | null =>
    inTrip(d)
      ? "no"
      : ((d in draft ? draft[d] : answers[d]) ?? told[d] ?? null);
  const set = (list: string[], answer: DayAnswer | null) => {
    setHint("");
    setDraft((now) => ({
      ...now,
      ...Object.fromEntries(list.map((d) => [d, answer])),
    }));
  };
  const tripHint =
    "Ese día es parte de un viaje. Para cambiarlo, quitá el viaje.";
  const tap = (d: string) =>
    inTrip(d)
      ? setHint(tripHint)
      : // Clearing falls back to what was answered: from that «no», «puedo».
        set([d], nextAnswer(answerOf(d)) ?? (told[d] === "no" ? "yes" : null));
  const addOther = () => {
    if (!other) return;
    if (other < from || other > last)
      return setHint("Elegí un día desde hoy y hasta dentro de un año.");
    if (inTrip(other)) return setHint(tripHint);
    setExtras((now) => [...new Set([...now, other])]);
    set([other], "yes");
    setOther("");
  };

  const shown = [
    ...days,
    ...extras,
    ...(grid ? due.filter((d) => d >= from && d <= last) : []),
  ];
  const months = groupByMonth(shown);
  const labelOf = (d: string) => {
    const answer = answerOf(d);
    const said =
      answer === "yes"
        ? can
        : answer === "no"
          ? `no ${can}${inTrip(d) ? ", por un viaje" : ""}`
          : grid && due.includes(d)
            ? "te toca, sin responder"
            : "sin avisar";
    return `${spoken.format(at(d))}: ${said}`;
  };
  const open = shown.filter((d) => !inTrip(d) && !(d in told));
  const all = open.every((d) => answerOf(d) === "yes");
  const changes = dayChanges(answers, draft, Object.keys(draft).filter(inTrip));
  const label = answersLabel(changes, mine);
  const answered = Object.keys(answers).length + Object.keys(told).length > 0;
  const leaveDialog = useUnsavedChanges(!!label && !pending, {
    description: "Los días que marcaste se pierden si salís ahora.",
  });

  return (
    <div className="day-answers">
      {leaveDialog}
      <form action={action} ref={ref}>
        <input type="hidden" name="personId" value={personId} />
        {embedded && <input type="hidden" name="volver" value="mi-servicio" />}
        {(["can", "cannot", "clear"] as const).flatMap((kind) =>
          changes[kind].map((d) => (
            <input key={d} type="hidden" name={kind} value={d} />
          )),
        )}
        {grid ? (
          <p className="day-answers-how" id={`${id}-how`}>
            Un clic: {can}. Dos: no {can}.
          </p>
        ) : (
          <p className="day-answers-how" id={`${id}-how`}>
            <span>
              <i data-answer="yes" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </i>
              1 toque: {can}
            </span>
            <span>
              <i data-answer="no" aria-hidden="true">
                <X size={13} strokeWidth={3} />
              </i>
              2 toques: no {can}
            </span>
          </p>
        )}
        {state.message && (
          <p className="notice error" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
        {grid ? (
          <>
            <div className="day-months">
              {months.map((group) => (
                <DayAnswersMonth
                  key={group[0].slice(0, 7)}
                  month={group[0].slice(0, 7)}
                  id={`${id}-${group[0].slice(0, 7)}`}
                  days={group}
                  stateOf={(d) =>
                    answerOf(d) ?? (due.includes(d) ? "due" : null)
                  }
                  labelOf={labelOf}
                  onTap={tap}
                />
              ))}
            </div>
            <ul className="day-legend">
              <li data-state="yes">{mine ? "Podés" : "Puede"}</li>
              <li data-state="no">No {mine ? "podés" : "puede"}</li>
              <li data-state="due">Te toca, sin responder</li>
              <li>Falta decir</li>
            </ul>
          </>
        ) : (
          <div className="panel day-answers-list">
            {months.map((group) => {
              const month = group[0].slice(0, 7);
              const free = group.filter((d) => !inTrip(d) && !(d in told));
              const every = free.every((d) => answerOf(d) === "yes");
              return (
                <div
                  key={month}
                  role="group"
                  aria-labelledby={`${id}-${month}`}
                  aria-describedby={`${id}-how`}
                >
                  <div className="day-answers-head">
                    <strong id={`${id}-${month}`}>
                      {monthTitle(
                        Number(month.slice(0, 4)),
                        Number(month.slice(5)),
                      )}
                    </strong>
                    {free.length > 1 && (
                      <button
                        type="button"
                        aria-describedby={`${id}-${month}`}
                        onClick={() => set(free, every ? null : "yes")}
                      >
                        {every
                          ? "Limpiar"
                          : `${mine ? "Puedo" : "Puede"} todos`}
                      </button>
                    )}
                  </div>
                  <div className="day-answers-days">
                    {group.map((d) => {
                      const answer = answerOf(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          data-day={d}
                          data-answer={answer ?? undefined}
                          data-trip={inTrip(d) ? "" : undefined}
                          aria-label={labelOf(d)}
                          onClick={() => tap(d)}
                        >
                          {answer === "yes" && (
                            <Check
                              size={14}
                              strokeWidth={3}
                              aria-hidden="true"
                            />
                          )}
                          {answer === "no" && (
                            <X size={14} strokeWidth={3} aria-hidden="true" />
                          )}
                          {Number(d.slice(8))}
                          {at(d).getUTCDay() !== 0 && (
                            <small>
                              {weekday.format(at(d)).replace(".", "")}
                            </small>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {hint && (
          <p className="notice" role="status">
            {hint}
          </p>
        )}
        <DayActions
          grid={grid}
          all={all}
          many={open.length > 1}
          label={`${mine ? "Puedo" : "Puede"} todos`}
          onAll={() => set(open, all ? null : "yes")}
        >
          <SubmitButton
            data-idle={label ? undefined : ""}
            aria-disabled={label ? undefined : true}
            onClick={(event) => {
              if (!label) event.preventDefault();
            }}
          >
            {grid
              ? "Guardar"
              : (label ??
                (answered ? (
                  <>
                    <Check size={16} strokeWidth={3} aria-hidden="true" />{" "}
                    Avisado
                  </>
                ) : (
                  "Tocá los domingos"
                )))}
          </SubmitButton>
        </DayActions>
        <p className="sr-only" role="status">
          {saved && !label ? "Avisado. Coordinación ya lo ve." : ""}
        </p>
      </form>
      <div className="panel day-answers-more">
        <details>
          <summary>Otro día</summary>
          <div className="day-answers-other">
            <label className="field">
              Fecha
              <input
                type="date"
                min={from}
                max={last}
                value={other}
                onChange={(event) => setOther(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addOther();
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="button button-outline"
              onClick={addOther}
            >
              Sumar a la lista
            </button>
          </div>
        </details>
        <details className="day-answers-trip">
          <summary>Vacaciones o viaje</summary>
          {children}
        </details>
      </div>
    </div>
  );
}
