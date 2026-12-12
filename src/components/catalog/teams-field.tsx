"use client";
import { useState } from "react";
import { PillPicker } from "@/components/pick/pill-picker";

/** The teams of a usual meeting, sent with the form as `teamIds`. */
export function TeamsField({
  teams,
  initial,
}: {
  teams: { id: string; name: string }[];
  initial: string[];
}) {
  const [value, setValue] = useState(() =>
    initial.filter((id) => teams.some((t) => t.id === id)),
  );
  return (
    <PillPicker
      legend="Equipos"
      name="teamIds"
      options={teams}
      value={value}
      onChange={setValue}
      noMatch="Ningún equipo coincide."
      placeholder="Escribí un equipo"
      searchLabel="Sumar un equipo"
    />
  );
}
