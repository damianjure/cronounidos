import { Check, Clock, X } from "lucide-react";
import { monthTitle } from "@/lib/availability/calendar";

const ICONS = { yes: Check, no: X, due: Clock };

/**
 * One month of «¿Qué domingos podés?» drawn as a calendar. It only draws: the
 * answers, the tap cycle and the save stay in `DayAnswers`.
 */
export function DayAnswersMonth({
  month,
  id,
  days,
  stateOf,
  labelOf,
  onTap,
}: {
  /** «YYYY-MM». */
  month: string;
  id: string;
  /** The meeting days of the month; the others are plain text. */
  days: string[];
  stateOf: (day: string) => "yes" | "no" | "due" | null;
  labelOf: (day: string) => string;
  onTap: (day: string) => void;
}) {
  const [year, number] = month.split("-").map(Number);
  // Monday first.
  const blanks = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return (
    <div role="group" aria-labelledby={id} className="day-month">
      <strong id={id}>{monthTitle(year, number)}</strong>
      <div className="day-month-grid">
        {["L", "M", "M", "J", "V", "S", "D"].map((letter, index) => (
          <small key={index} aria-hidden="true">
            {letter}
          </small>
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length }, (_, index) => {
          const day = `${month}-${String(index + 1).padStart(2, "0")}`;
          if (!days.includes(day)) return <span key={day}>{index + 1}</span>;
          const state = stateOf(day);
          const Icon = state && ICONS[state];
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              data-answer={state ?? undefined}
              aria-label={labelOf(day)}
              onClick={() => onTap(day)}
            >
              {index + 1}
              {Icon && <Icon size={12} strokeWidth={3} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
