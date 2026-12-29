"use client";
import { monthTitle } from "@/lib/availability/calendar";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { SubmitButton } from "@/components/submit-button";
import {
  addExtraDay,
  groupByMonth,
  submitLabel,
  toggleDay,
  toggleMonth,
} from "@/lib/availability/day-picker";

const weekdayName = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
// What a pill is called out loud: «domingo 27 de diciembre».
const dayName = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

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
  initial,
  blocked = false,
  label,
  pendingText = "Consultando…",
  more,
  moreFields,
  children,
}: {
  days: string[];
  today: string;
  allowExtra?: boolean;
  /** A day chosen from the start; one that is not offered is added. */
  initial?: string;
  /** Nobody to ask with this choice: the reason goes in `children`. */
  blocked?: boolean;
  /** Submit wording before the script runs (and the fallback without JS). */
  label: string;
  pendingText?: string;
  /** Title of a fold with the free day and `moreFields`; without it, no fold. */
  more?: string;
  moreFields?: ReactNode;
  /** Fields that go between the days and the submit button. */
  children?: ReactNode;
}) {
  // False on the server and during hydration, true once the script runs.
  const ready = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const [added, setExtras] = useState<string[]>(
    initial && !days.includes(initial) ? [initial] : [],
  );
  const [chosen, setSelected] = useState<Set<string>>(
    new Set(initial ? [initial] : []),
  );
  const [draft, setDraft] = useState("");
  const [empty, setEmpty] = useState(false);

  // Where free days are not taken, the ones added before are set aside.
  const extras = useMemo(() => (allowExtra ? added : []), [allowExtra, added]);
  const selected = useMemo(
    () =>
      new Set(
        [...chosen].filter((d) => days.includes(d) || extras.includes(d)),
      ),
    [chosen, days, extras],
  );

  const headingId = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Month buttons and added days change no input by hand, so the form is told:
  // the warnings above the send button follow its change event.
  useEffect(() => {
    ref.current
      ?.closest("form")
      ?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [selected]);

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
    const next = addExtraDay({ offered: days, extras, selected }, draft, today);
    if (!next) return;
    setEmpty(false);
    setExtras(next.extras);
    setSelected(next.selected);
    setDraft("");
  };

  const count = selected.size;
  const submitText = ready ? submitLabel(count, label) : label;

  const extraDay = allowExtra && (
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
  );

  return (
    <>
      <div ref={ref} className="day-picker">
        {months.map((group) => {
          const every = group.every((d) => selected.has(d));
          return (
            <div
              key={group[0].slice(0, 7)}
              role="group"
              aria-labelledby={`${headingId}-${group[0].slice(0, 7)}`}
            >
              <div className="day-picker-head">
                <strong id={`${headingId}-${group[0].slice(0, 7)}`}>
                  {monthTitle(
                    Number(group[0].slice(0, 4)),
                    Number(group[0].slice(5, 7)),
                  )}
                </strong>
                {ready && group.length > 1 && (
                  <button
                    type="button"
                    className="day-picker-month-toggle"
                    aria-describedby={`${headingId}-${group[0].slice(0, 7)}`}
                    onClick={() => toggleWhole(group)}
                  >
                    {every ? "Quitar el mes" : "Todo el mes"}
                  </button>
                )}
              </div>
              <div className="day-picker-pills">
                {group.map((d) => (
                  <label key={d} className="day-pill">
                    <input
                      type="checkbox"
                      name="dates"
                      value={d}
                      aria-label={dayName.format(at(d)).replace(",", "")}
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
            </div>
          );
        })}
      </div>
      {more ? (
        <details className="page-help">
          <summary>{more}</summary>
          {extraDay}
          {moreFields}
        </details>
      ) : (
        extraDay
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
          disabled={blocked}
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
