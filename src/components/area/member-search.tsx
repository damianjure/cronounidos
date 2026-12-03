"use client";
import { useRef } from "react";

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filters the team rows by name; shown only for long teams. */
export function MemberSearch({ children }: { children: React.ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <label className="field">
        Buscar en el equipo
        <input
          type="search"
          onChange={(event) => {
            const query = plain(event.target.value.trim());
            list.current
              ?.querySelectorAll<HTMLLIElement>("li[data-name]")
              .forEach((row) => {
                row.hidden = !plain(row.dataset.name ?? "").includes(query);
              });
          }}
        />
      </label>
      <div ref={list}>{children}</div>
    </>
  );
}
