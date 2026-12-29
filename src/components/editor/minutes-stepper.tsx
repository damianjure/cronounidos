"use client";
import { Minus, Plus } from "lucide-react";
import {
  exactDuration,
  MAX_MINUTES,
  minutesValue,
  MINUTE_STEP,
  stepMinutes,
} from "@/lib/editor/duration-step";

/**
 * Minutes with «−» and «+». The value stays in seconds: it only changes when
 * the person touches it, and one that is not a whole minute is also written out
 * («1 min 30 s») when `exact` is set.
 */
export function MinutesStepper({
  id,
  label,
  of,
  seconds,
  exact = false,
  onSeconds,
}: {
  id: string;
  /** Accessible name of the field, when the visible label is shorter. */
  label?: string;
  /** What «−» and «+» change, when the screen has more than one. */
  of?: string;
  seconds: number;
  exact?: boolean;
  onSeconds: (seconds: number) => void;
}) {
  const target = of ? ` en «${of}»` : "";
  const spelled = exact && seconds % 60 !== 0;
  return (
    <>
      <div className="minutes-stepper">
        <button
          type="button"
          className="icon-button"
          aria-label={`Quitar ${MINUTE_STEP} minutos${target}`}
          disabled={seconds <= 0}
          onClick={() => onSeconds(stepMinutes(seconds, -1))}
        >
          <Minus size={18} aria-hidden="true" />
        </button>
        <input
          id={id}
          aria-label={label}
          aria-describedby={spelled ? `${id}-exact` : undefined}
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_MINUTES}
          step={exact ? "any" : 0.5}
          value={minutesValue(seconds)}
          onChange={(e) => onSeconds(Math.round(Number(e.target.value) * 60))}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={`Sumar ${MINUTE_STEP} minutos${target}`}
          disabled={seconds >= MAX_MINUTES * 60}
          onClick={() => onSeconds(stepMinutes(seconds, 1))}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
      {spelled && (
        <small id={`${id}-exact`} className="muted">
          {exactDuration(seconds)}
        </small>
      )}
    </>
  );
}
