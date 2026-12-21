"use client";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Check } from "lucide-react";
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
const noneTaken = {};
const takenText = { yes: "Ya avisaste", no: "No podés" } as const;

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
  verb,
  taken = noneTaken,
  foldExtra = false,
  children,
}: {
  days: string[];
  today: string;
  allowExtra?: boolean;
  /** Submit wording before the script runs (and the fallback without JS). */
  label: string;
  pendingText?: string;
  /** What the button does with the picked days: «Marcar 2 días». */
  verb?: string;
  /** Days that already have an answer: shown, but not selectable. */
  taken?: Readonly<Record<string, "yes" | "no">>;
  /** Keeps the free date closed until it is asked for. */
  foldExtra?: boolean;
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
  const [refused, setRefused] = useState(false);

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
  const legend = (["yes", "no"] as const).filter((kind) =>
    all.some((d) => taken[d] === kind),
  );

  const toggle = (d: string) => {
    setEmpty(false);
    setSelected((prev) => toggleDay(prev, d));
  };
  const toggleWhole = (group: string[]) => {
    setEmpty(false);
    setSelected((prev) => toggleMonth(prev, group));
  };
  const addDraft = () => {
    if (taken[draft]) return setRefused(true);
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
  const submitText = ready ? submitLabel(count, label, verb) : label;

  const extra = (
    <div className="field day-picker-extra">
      <label>
        {ready ? "Agregar otro día" : "Otra fecha (opcional)"}
        <input
          type="date"
          // Until the script runs, the field itself carries the date.
          name={ready ? undefined : "extra"}
          min={today}
          value={draft}
          onChange={(e) => {
            setRefused(false);
            setDraft(e.target.value);
          }}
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
          const free = group.filter((d) => !taken[d]);
          const every = free.every((d) => selected.has(d));
          return (
            <div
              key={group[0].slice(0, 7)}
              role="group"
              aria-labelledby={`${headingId}-${group[0].slice(0, 7)}`}
            >
              <div className="day-picker-head">
                <strong id={`${headingId}-${group[0].slice(0, 7)}`}>
                  {monthTitle(group[0])}
                </strong>
                {ready && free.length > 1 && (
                  <button
                    type="button"
                    className="day-picker-month-toggle"
                    aria-describedby={`${headingId}-${group[0].slice(0, 7)}`}
                    onClick={() => toggleWhole(free)}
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
                      checked={selected.has(d) || taken[d] === "yes"}
                      disabled={!!taken[d]}
                      onChange={() => toggle(d)}
                    />
                    <span data-taken={taken[d]}>
                      {taken[d] === "yes" && (
                        <Check size={14} aria-hidden="true" />
                      )}
                      <strong>{Number(d.slice(8))}</strong>
                      {(showWeekday || extras.includes(d)) && (
                        <small>
                          {weekdayName.format(at(d)).replace(".", "")}
                        </small>
                      )}
                      {taken[d] && (
                        <span className="sr-only">, {takenText[taken[d]]}</span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {legend.length > 0 && (
        <p className="day-picker-legend" aria-hidden="true">
          {legend.map((kind) => (
            <span key={kind}>
              {kind === "yes" ? <Check size={14} /> : <s>17</s>}
              {takenText[kind]}
            </span>
          ))}
        </p>
      )}
      {allowExtra &&
        (foldExtra ? (
          <details className="day-picker-fold">
            <summary>Otra fecha</summary>
            {extra}
          </details>
        ) : (
          extra
        ))}
      {refused && (
        <p role="alert" className="day-picker-empty">
          Ese día ya tiene respuesta
        </p>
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
