"use client";
import { useActionState, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import { useFormFeedback } from "@/components/form-feedback";
import { addUnavailabilityDays } from "@/app/(interno)/disponibilidad/actions";
import {
  MAX_PICKED_DAYS,
  monthGrid,
  monthTitle,
  selectedLabel,
  shiftMonth,
} from "@/lib/availability/calendar";

const WEEK = ["L", "M", "M", "J", "V", "S", "D"];
const spoken = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/**
 * Disponibilidad (Fase 6, pantalla 2, Mi propuesta): un calendario donde se
 * tocan los días en que no se puede servir, una sola nota y un solo «Guardar N
 * días». Los días ya marcados se ven en el calendario y se quitan en la lista.
 */
export function AvailabilityCalendar({
  personId,
  today,
  mine,
  marked,
}: {
  personId: string;
  today: string;
  mine: boolean;
  /** `YYYY-MM-DD` of every day that is already saved. */
  marked: string[];
}) {
  const [state, action] = useActionState(addUnavailabilityDays, {
    message: "",
  });
  const { ref } = useFormFeedback(state);
  const [view, setView] = useState({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  });
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const saved = new Set(marked);
  const toggle = (day: string) =>
    setPicked((now) =>
      now.includes(day)
        ? now.filter((d) => d !== day)
        : now.length >= MAX_PICKED_DAYS
          ? now
          : [...now, day],
    );
  const weeks = monthGrid(view.year, view.month);
  const move = (by: number) => setView((v) => shiftMonth(v.year, v.month, by));
  const count = picked.length;
  return (
    <form action={action} ref={ref} className="avail-cal">
      <input type="hidden" name="personId" value={personId} />
      {picked.map((day) => (
        <input key={day} type="hidden" name="dates" value={day} />
      ))}
      {state.message && (
        <p className="notice error" role="alert" tabIndex={-1}>
          {state.message}
        </p>
      )}
      <div className="avail-cal-head">
        <button
          type="button"
          className="avail-cal-nav"
          aria-label="Mes anterior"
          onClick={() => move(-1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <strong aria-live="polite">{monthTitle(view.year, view.month)}</strong>
        <button
          type="button"
          className="avail-cal-nav"
          aria-label="Mes siguiente"
          onClick={() => move(1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="avail-cal-grid" role="group" aria-label="Días del mes">
        {WEEK.map((w, i) => (
          <span key={i} className="avail-cal-week" aria-hidden="true">
            {w}
          </span>
        ))}
        {weeks.flat().map(({ day, inMonth }) => {
          if (!inMonth) return <span key={day} aria-hidden="true" />;
          const past = day < today;
          const isSaved = saved.has(day);
          const on = picked.includes(day);
          const label = spoken.format(new Date(`${day}T12:00:00Z`));
          return (
            <button
              key={day}
              type="button"
              className="avail-cal-day"
              data-state={isSaved ? "saved" : on ? "picked" : undefined}
              data-today={day === today ? "" : undefined}
              disabled={past || isSaved}
              aria-pressed={isSaved ? undefined : on}
              aria-label={isSaved ? `${label}, ya marcado` : label}
              onClick={() => toggle(day)}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="avail-cal-legend">
        <span>
          <i data-state="picked" aria-hidden="true" />
          No puedo
        </span>
        <span>
          <i data-state="saved" aria-hidden="true" />
          Ya marcado
        </span>
        <span className="muted">Elegí los días tocándolos</span>
      </p>
      <div className="panel avail-cal-picked">
        <strong>
          {count
            ? `Seleccionados: ${selectedLabel(picked)}`
            : "Todavía no elegiste días"}
        </strong>
        <Field
          id="nota-dias"
          label="Nota (opcional)"
          hint={`Solo la ven ${mine ? "vos" : "esta persona"} y administración.`}
        >
          {(attrs) => (
            <input
              name="note"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              {...attrs}
            />
          )}
        </Field>
      </div>
      <SubmitButton disabled={count === 0} pendingText="Guardando…">
        {count === 0
          ? "Guardar días"
          : `Guardar ${count} ${count === 1 ? "día" : "días"}`}
      </SubmitButton>
    </form>
  );
}
