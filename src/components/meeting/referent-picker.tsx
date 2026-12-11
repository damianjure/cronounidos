"use client";
import { useState } from "react";
import { PillPicker } from "@/components/pick/pill-picker";

/**
 * «Referente (opcional)» of a new group. The directory can be long, so it is
 * the standard picker (type to find), never a 30-name dropdown. With nobody
 * chosen no `referentId` is sent and the group has no referent.
 */
export function ReferentPicker({
  people,
}: {
  people: { id: string; label: string }[];
}) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <PillPicker
      mode="single"
      options={people.map((p) => ({ id: p.id, name: p.label }))}
      value={value}
      onChange={setValue}
      name="referentId"
      legend="Referente (opcional)"
      legendClassName="field-label"
      searchLabel="Buscar al referente"
    />
  );
}
