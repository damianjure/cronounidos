"use client";
import { useId, useSyncExternalStore } from "react";
import { meetingOptionLabel } from "@/lib/date-label";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
export function CoverageMeetingPicker({
  month,
  selected,
  meetings,
}: {
  month: string;
  selected: string;
  meetings: { id: string; title: string; date: string }[];
}) {
  const enhanced = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const hint = useId();
  return (
    <form className="field coverage-meeting-picker" method="get">
      <input type="hidden" name="month" value={month} />
      <label className="field">
        Reunión
        <select
          name="reunion"
          defaultValue={selected}
          aria-describedby={hint}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        >
          {meetings.map((m) => (
            <option key={m.id} value={m.id}>
              {meetingOptionLabel(m.date, m.title)}
            </option>
          ))}
        </select>
      </label>
      <span id={hint} className="muted">
        {enhanced
          ? "Se actualiza al elegir otra reunión."
          : "Elegí una reunión y tocá Ver."}
      </span>
      {!enhanced && <button className="button button-outline">Ver</button>}
    </form>
  );
}
