"use client";

import { KeepForm } from "@/components/keep-form";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DayPicker } from "@/components/availability/day-picker";
import { askDays } from "@/components/team/ask-days-action";
import { WarningLines } from "@/components/team/post-warnings";
import {
  formationAskLines,
  rolesToAsk,
  type FormationAsk,
} from "@/lib/availability/formation-ask";
import {
  askSelection,
  postWarnings,
  type AskSource,
  type DayPosts,
} from "@/lib/availability/post-warnings";

const NOTHING = { formation: "", dates: [] as string[], roles: [] as string[] };

/** «Días puntuales»: whom to ask, which days, and what sending would find. */
export function AskDaysForm({
  teamId,
  baseId,
  days,
  today,
  initial,
  formations,
  ask,
  people,
  posts,
  functionPicks,
}: {
  teamId: string;
  /** Habitual meeting whose days are offered. */
  baseId?: string;
  days: string[];
  today: string;
  /** A day chosen from the start, when the link brought one. */
  initial?: string;
  formations: { id: string; label: string }[];
  ask: FormationAsk;
  people: Extract<AskSource, { people: unknown }>;
  posts: DayPosts;
  /** «Para qué función» of each person; only the whole team is asked with it. */
  functionPicks?: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [chosen, setChosen] = useState(NOTHING);
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    const update = () => {
      const data = new FormData(form);
      setChosen({
        formation: String(data.get("formation") ?? ""),
        ...askSelection(data, people),
      });
    };
    // The fields go back to their first value only after the event.
    const afterReset = () => window.setTimeout(update);
    update();
    form.addEventListener("change", update);
    form.addEventListener("input", update);
    form.addEventListener("reset", afterReset);
    return () => {
      form.removeEventListener("change", update);
      form.removeEventListener("input", update);
      form.removeEventListener("reset", afterReset);
    };
  }, [people]);

  const { formation, dates, roles } = chosen;
  const already = formation
    ? formationAskLines(ask, formation, dates)
    : { lines: [], blocked: false };
  const lines = [
    ...already.lines,
    ...dates.flatMap((date) =>
      postWarnings(
        posts,
        [date],
        formation ? rolesToAsk(ask, formation, date) : roles,
      ),
    ),
  ];
  // The database refuses days outside the habitual meeting's weekdays, except
  // for a formation, which is asked by date alone.
  const extra = !baseId || Boolean(formation);
  const functions = Boolean(functionPicks) && !formation;
  return (
    <KeepForm
      formRef={ref}
      action={askDays}
      className="field-grid ask-days-form"
    >
      <input type="hidden" name="teamId" value={teamId} />
      {baseId && <input type="hidden" name="baseId" value={baseId} />}
      {formations.length > 0 && (
        <fieldset className="ask-who">
          <legend>¿A quién?</legend>
          <label>
            <input type="radio" name="formation" value="" defaultChecked />
            Todo el equipo
          </label>
          {formations.map((f) => (
            <label key={f.id}>
              <input type="radio" name="formation" value={f.id} />
              {f.label}
            </label>
          ))}
          {formation && (
            <p className="muted">Nadie queda asignado hasta que responde.</p>
          )}
        </fieldset>
      )}
      <DayPicker
        days={days}
        today={today}
        initial={initial}
        allowExtra={extra}
        blocked={already.blocked}
        label={
          formation ? "Preguntar a la formación" : "Preguntar a todo el equipo"
        }
        more={
          extra && functions
            ? "Otro día o para una función"
            : extra
              ? "Otro día"
              : functions
                ? "Para una función"
                : undefined
        }
        moreFields={
          functionPicks && <div hidden={!functions}>{functionPicks}</div>
        }
      >
        <WarningLines lines={lines} />
      </DayPicker>
    </KeepForm>
  );
}
