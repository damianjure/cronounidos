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
    <form method="get" className="area-picker">
      {areas.length > 1 && (
        <label className="field">
          Área
          <select
            name="area"
            defaultValue={area}
            aria-describedby={hint}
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
        Reunión
        <select
          name="meeting"
          defaultValue={meeting}
          aria-describedby={hint}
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
      <span id={hint} className="muted">
        {enhanced
          ? "Se actualiza al elegir otra opción."
          : "Elegí una opción y tocá Ver."}
      </span>
      {!enhanced && <button className="button button-outline">Ver</button>}
    </form>
  );
}
