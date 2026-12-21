"use client";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { SubmitButton } from "@/components/submit-button";
import {
  addExtraDay,
  groupByMonth,
  submitLabel,
  toggleDay,
  toggleMonth,
} from "@/lib/availability/day-picker";

const monthName = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const weekdayName = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

/** «Enero de 2027», capitalised, for the heading of a month group. */
function monthTitle(iso: string) {
  const text = monthName.format(at(iso)).replace(" de ", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const noSubscribe = () => () => {};

/**
 * Several days at once, as pills. Every pill is a real checkbox named `dates`,
 * so the form works without JS; the free date input keeps the name `extra`
 * until the script takes over and turns each added day into one more pill.
 */
export function DayPicker({
  days,
  today,
  allowExtra = true,
  label,
  pendingText = "Consultando…",
  children,
}: {
  days: string[];
  today: string;
  allowExtra?: boolean;
  /** Submit wording before the script runs (and the fallback without JS). */
  label: string;
  pendingText?: string;
  /** Fields that go between the days and the submit button. */
  children?: ReactNode;
}) {
  // False on the server and during hydration, true once the script runs.
  const ready = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const [extras, setExtras] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState("");
  const [empty, setEmpty] = useState(false);

  const all = useMemo(
    () => [...new Set([...days, ...extras])].sort(),
    [days, extras],
  );
  const showWeekday = days.some((d) => at(d).getUTCDay() !== 0);
  const months = useMemo(() => groupByMonth(all), [all]);

  const toggle = (d: string) => {
    setEmpty(false);
    setSelected((prev) => toggleDay(prev, d));
  };
  const toggleWhole = (group: string[]) => {
    setEmpty(false);
    setSelected((prev) => toggleMonth(prev, group));
  };
  const addDraft = () => {
    const added = addExtraDay(
      { offered: days, extras, selected },
      draft,
      today,
    );
    if (!added) return;
    setEmpty(false);
    setExtras(added.extras);
    setSelected(added.selected);
    setDraft("");
  };

  const count = selected.size;
  const submitText = ready ? submitLabel(count, label) : label;

  return (
    <>
      <div className="day-picker">
        {months.map((group) => {
          const every = group.every((d) => selected.has(d));
          return (
            <fieldset key={group[0].slice(0, 7)} className="day-picker-month">
              <legend>{monthTitle(group[0])}</legend>
              <div className="day-picker-pills">
                {group.map((d) => (
                  <label key={d} className="day-pill">
                    <input
                      type="checkbox"
                      name="dates"
                      value={d}
                      checked={selected.has(d)}
                      onChange={() => toggle(d)}
                    />
                    <span>
                      <strong>{Number(d.slice(8))}</strong>
                      {(showWeekday || extras.includes(d)) && (
                        <small>
                          {weekdayName.format(at(d)).replace(".", "")}
                        </small>
                      )}
                    </span>
                  </label>
                ))}
              </div>
              {ready && group.length > 1 && (
                <button
                  type="button"
                  className="day-picker-month-toggle"
                  onClick={() => toggleWhole(group)}
                >
                  {every ? "Quitar el mes" : "Todo el mes"}
                </button>
              )}
            </fieldset>
          );
        })}
      </div>
      {allowExtra && (
        <div className="field day-picker-extra">
          <label>
            {ready ? "Agregar otro día" : "Otra fecha (opcional)"}
            <input
              type="date"
              // Until the script runs, the field itself carries the date.
              name={ready ? undefined : "extra"}
              min={today}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && ready) {
                  e.preventDefault();
                  addDraft();
                }
              }}
            />
          </label>
          {ready && (
            <button
              type="button"
              className="day-picker-add"
              disabled={!draft}
              onClick={addDraft}
            >
              Agregar
            </button>
          )}
        </div>
      )}
      {children}
      {empty && count === 0 && (
        <p role="alert" className="day-picker-empty">
          Elegí al menos un día
        </p>
      )}
      <div>
        <SubmitButton
          pendingText={pendingText}
          onClick={(e) => {
            if (ready && count === 0) {
              e.preventDefault();
              setEmpty(true);
            }
          }}
        >
          {submitText}
        </SubmitButton>
      </div>
    </>
  );
}
