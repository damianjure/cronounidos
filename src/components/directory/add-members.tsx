"use client";
import { useState, type ReactNode } from "react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { SubmitButton } from "@/components/submit-button";
import { addTeamMembers } from "@/app/(interno)/personas/actions";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";
export function AddMembers({
  teamId,
  people,
  children,
}: {
  teamId: string;
  people: { id: string; name: string; member: boolean; active: boolean }[];
  children: ReactNode;
}) {
  const mobile = useMobileLayout();
  const sheet = useDetailStack<string>();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  if (!mobile) return children;
  return (
    <>
      <button
        type="button"
        className="button button-outline"
        onClick={() => {
          setQuery("");
          setSelected([]);
          sheet.push("add");
        }}
      >
        Agregar integrantes
      </button>
      {sheet.current && (
        <DetailSheet title="Agregar integrantes" onClose={() => sheet.close()}>
          <p className="muted">
            Personas del directorio. No se enviarán invitaciones ni se crearán
            cuentas.
          </p>
          <label className="field">
            Buscar persona para agregar
            <input
              type="search"
              value={query}
              enterKeyHint="search"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <form action={addTeamMembers}>
            <input type="hidden" name="teamId" value={teamId} />
            {selected.map((id) => (
              <input key={id} type="hidden" name="personIds" value={id} />
            ))}
            <ul className="detail-list">
              {people
                .filter((p) =>
                  normalizeDirectorySearch(p.name).includes(
                    normalizeDirectorySearch(query),
                  ),
                )
                .map((p) => (
                  <li key={p.id}>
                    <label className="member-choice">
                      <input
                        type="checkbox"
                        disabled={p.member || !p.active}
                        checked={p.member || selected.includes(p.id)}
                        onChange={(e) =>
                          setSelected((ids) =>
                            e.target.checked
                              ? [...ids, p.id]
                              : ids.filter((id) => id !== p.id),
                          )
                        }
                      />
                      <span>
                        {p.name}
                        {p.member && <small>Ya pertenece al equipo</small>}
                        {!p.active && <small>Persona inactiva</small>}
                      </span>
                    </label>
                  </li>
                ))}
            </ul>
            <SubmitButton disabled={!selected.length}>
              Agregar {selected.length}{" "}
              {selected.length === 1 ? "persona" : "personas"}
            </SubmitButton>
          </form>
        </DetailSheet>
      )}
    </>
  );
}
