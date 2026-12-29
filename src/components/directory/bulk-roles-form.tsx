"use client";

import { TeamDot } from "@/components/team-dot";
import { useTeamTone } from "@/components/activity-capsule";
import Link from "next/link";
import { useState } from "react";
import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { createRoles } from "@/app/(interno)/personas/roles/actions";

export type RoleTeam = { id: string; name: string; suggested: string[] };

export function BulkRolesForm({
  teams,
  nextHref,
}: {
  teams: RoleTeam[];
  /** Where to go once the roles are saved and nothing is left to add. */
  nextHref?: string;
}) {
  const toneOf = useTeamTone();
  const all = teams.flatMap((t) => t.suggested.map((n) => `${t.id}:${n}`));
  const [chosen, setChosen] = useState(() => new Set(all));
  const [other, setOther] = useState("");
  const toggle = (value: string) =>
    setChosen((now) => {
      const next = new Set(now);
      if (!next.delete(value)) next.add(value);
      return next;
    });
  const total = chosen.size + (other.trim() ? 1 : 0);
  return (
    <KeepForm action={createRoles} className="field-grid">
      {[...chosen].map((value) => (
        <input key={value} type="hidden" name="role" value={value} />
      ))}
      {teams
        .filter((t) => t.suggested.length > 0)
        .map((team) => (
          <fieldset
            className="panel bulk-roles-team"
            data-team={toneOf(team.name)}
            key={team.id}
          >
            <legend>
              <TeamDot team={team.name} />
              {team.name}
            </legend>
            <div className="filter-chips">
              {team.suggested.map((name) => {
                const value = `${team.id}:${name}`;
                const on = chosen.has(value);
                return (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={on}
                    onClick={() => toggle(value)}
                  >
                    {on ? "✓ " : ""}
                    {name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      <div className="panel field-grid">
        <label className="field">
          Otra función…
          <input
            name="other"
            maxLength={100}
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
        </label>
        <label className="field">
          Equipo
          <select name="otherTeam">
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {nextHref && total === 0 ? (
        <Button asChild>
          <Link href={nextHref}>Cargar personas</Link>
        </Button>
      ) : (
        <SubmitButton disabled={total === 0}>
          {total === 1 ? "Guardar 1 función" : `Guardar ${total} funciones`}
        </SubmitButton>
      )}
    </KeepForm>
  );
}
