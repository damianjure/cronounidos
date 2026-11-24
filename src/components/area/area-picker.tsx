"use client";
import { useId, useSyncExternalStore } from "react";
import { meetingOptionLabel } from "@/lib/date-label";
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
export function AreaPicker({
  areas,
  area,
  meetings,
  meeting,
}: {
  areas: { id: string; name: string }[];
  area: string;
  meetings: { id: string; date: string; title: string }[];
  meeting?: string;
}) {
  const enhanced = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const hint = useId();
  const apply = (event: React.ChangeEvent<HTMLSelectElement>) =>
    event.currentTarget.form?.requestSubmit();
  return (
    <form method="get" className="area-picker area-picker-chips">
      {areas.length > 1 && (
        <label className="field">
          <span className="sr-only">Equipo</span>
          <select
            name="area"
            defaultValue={area}
            aria-describedby={enhanced ? undefined : hint}
            onChange={apply}
          >
            {areas.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span className="sr-only">Reunión</span>
        <select
          name="meeting"
          defaultValue={meeting}
          aria-describedby={enhanced ? undefined : hint}
          onChange={apply}
        >
          {/* Sin reunión abierta (el enlace pedía otra que no se pudo abrir):
              el selector no debe mostrar otra como si fuera la elegida. */}
          {!meeting && meetings.length > 0 && (
            <option value="">Elegí una reunión</option>
          )}
          {meetings.map((m) => (
            <option key={m.id} value={m.id}>
              {meetingOptionLabel(m.date, m.title)}
            </option>
          ))}
        </select>
      </label>
      {/* With JavaScript the selector applies itself, so it needs no caption;
          without it the caption explains the «Ver» button. */}
      {!enhanced && (
        <span id={hint} className="muted">
          Elegí una opción y tocá Ver.
        </span>
      )}
      {!enhanced && <button className="button button-outline">Ver</button>}
    </form>
  );
}
