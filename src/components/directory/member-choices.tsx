"use client";
import { useState } from "react";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export type MemberChoice = {
  id: string;
  name: string;
  member?: boolean;
  active?: boolean;
};

/** «Agregar 2 personas»: the button both sheets keep in sight at the bottom. */
export const addCount = (count: number) =>
  `Agregar ${count} ${count === 1 ? "persona" : "personas"}`;

/** Search and tick people for a team. What is ticked stays while searching. */
export function MemberChoices({
  people,
  selected,
  onChange,
}: {
  people: MemberChoice[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const wanted = normalizeDirectorySearch(query);
  const rows = people.filter((p) =>
    normalizeDirectorySearch(p.name).includes(wanted),
  );
  return (
    <>
      <label className="field">
        Buscar
        <input
          type="search"
          value={query}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div aria-live="polite">
        {!rows.length && <p className="muted">Nadie con ese nombre.</p>}
      </div>
      <ul className="detail-list">
        {rows.map((p) => (
          <li key={p.id}>
            <label className="member-choice">
              <input
                type="checkbox"
                disabled={p.member || p.active === false}
                checked={p.member || selected.includes(p.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, p.id]
                      : selected.filter((id) => id !== p.id),
                  )
                }
              />
              <span>
                {p.name}
                {p.member && <small>Ya pertenece al equipo</small>}
                {p.active === false && <small>Persona inactiva</small>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
