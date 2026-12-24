"use client";
import { useId, useState } from "react";

/**
 * Selector predeterminado para elegir personas o equipos (DESIGN.md › Elegir
 * personas y equipos). Nunca una lista larga de casillas ni un desplegable
 * eterno: lo elegido se ve como pills, y para sumar o cambiar se escribe y
 * aparecen las coincidencias.
 *
 * - multi: pills de lo elegido; con pocas opciones (≤ ALL_PILLS_MAX) se
 *   muestran todas como pills para tocarlas; con más, solo las elegidas y el
 *   buscador suma el resto.
 * - single: lo elegido como una sola pill con «Cambiar»; sin elegir, solo el
 *   buscador.
 * El componente es controlado: quien lo usa guarda `value` y recibe `onChange`.
 * Si recibe `name`, emite un `<input type="hidden">` por cada elegido para que
 * funcione dentro de un `<form action>`.
 */
export type PickOption = { id: string; name: string; hint?: string };

export const ALL_PILLS_MAX = 12;
const SUGGESTIONS_MAX = 6;

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Coincide por el inicio de cualquier palabra: «ga» encuentra a Gabriela, no a
// Quiroga.
export function matchOptions<T extends PickOption>(
  options: T[],
  query: string,
  limit = SUGGESTIONS_MAX,
): T[] {
  const words = plain(query.trim()).split(/\s+/).filter(Boolean);
  return options
    .filter((option) => {
      const parts = plain(option.name).split(/\s+/);
      return words.every((word) => parts.some((part) => part.startsWith(word)));
    })
    .slice(0, limit);
}

export function PillPicker({
  options,
  value,
  onChange,
  mode = "multi",
  name,
  legend,
  legendClassName = "muted",
  searchLabel,
  placeholder = "Escribí un nombre",
  noMatch = "Nadie coincide.",
  addHint,
  marked,
  markedLabel = "Marcado",
  required = false,
  allPills = mode === "multi",
}: {
  options: PickOption[];
  value: string[];
  onChange: (next: string[]) => void;
  mode?: "multi" | "single";
  name?: string;
  legend: string;
  /** «muted» by default; empty when the legend is a form question. */
  legendClassName?: string;
  searchLabel?: string;
  placeholder?: string;
  noMatch?: string;
  /** Texto chico junto a una sugerencia que todavía no está elegida. */
  addHint?: string;
  /** Id que lleva una ★ (por ejemplo quien lidera). */
  marked?: string;
  markedLabel?: string;
  required?: boolean;
  /** Every option as a pill while they are few; in «single» it must be asked. */
  allPills?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const single = mode === "single";
  const nameOf = (id: string) =>
    options.find((option) => option.id === id)?.name ?? "—";
  const matches = matchOptions(options, query);
  const showAll = allPills && options.length <= ALL_PILLS_MAX;
  const pills = showAll
    ? options.map((option) => option.id)
    : value.filter((id) => options.some((option) => option.id === id));

  const pick = (id: string) => {
    onChange(single ? [id] : value.includes(id) ? value : [...value, id]);
    setQuery("");
    setActive(0);
  };
  const toggle = (id: string) =>
    onChange(
      value.includes(id)
        ? value.filter((each) => each !== id)
        : single
          ? [id]
          : [...value, id],
    );
  const showSearch = !single ? options.length > 0 : value.length === 0;

  return (
    <fieldset className="team-fieldset" data-pill-picker={mode}>
      <legend className={legendClassName || undefined}>{legend}</legend>
      {name
        ? value.map((id) => (
            <input key={id} type="hidden" name={name} value={id} />
          ))
        : null}
      {single && !showAll && value.length ? (
        <div className="team-leader">
          <strong>{nameOf(value[0])}</strong>
          <button
            type="button"
            className="button button-outline"
            onClick={() => onChange([])}
          >
            Cambiar
          </button>
        </div>
      ) : null}
      {(!single || showAll) && pills.length ? (
        <div className="team-pills">
          {pills.map((id) => {
            const on = value.includes(id);
            return (
              <button
                key={id}
                type="button"
                className="team-pill"
                aria-pressed={on}
                onClick={() => toggle(id)}
              >
                {on ? <span aria-hidden="true">✓</span> : null}
                {nameOf(id)}
                {marked === id ? (
                  <>
                    <span aria-hidden="true">★</span>
                    <span className="sr-only"> · {markedLabel}</span>
                  </>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
      {showSearch && !showAll ? (
        <div className="field">
          {/* The legend already names the field on screen (review 08/12/2026):
              the search label is for screen readers only. */}
          <label className="sr-only" htmlFor={`${listId}-q`}>
            {searchLabel ?? "Buscar"}
          </label>
          <input
            id={`${listId}-q`}
            type="text"
            role="combobox"
            aria-expanded={query.trim().length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder={placeholder}
            required={required && single && value.length === 0}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((n) => Math.min(n + 1, matches.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((n) => Math.max(n - 1, 0));
              } else if (event.key === "Enter" && query.trim()) {
                event.preventDefault();
                const chosen = matches[active] ?? matches[0];
                if (chosen) pick(chosen.id);
              } else if (event.key === "Escape") {
                setQuery("");
              }
            }}
          />
          {query.trim() ? (
            <ul id={listId} role="listbox" className="team-suggest">
              {matches.length ? (
                matches.map((option, index) => (
                  <li
                    key={option.id}
                    role="option"
                    aria-selected={index === active}
                  >
                    <button type="button" onClick={() => pick(option.id)}>
                      <span>{option.name}</span>
                      {option.hint ? (
                        <span className="muted">{option.hint}</span>
                      ) : !value.includes(option.id) && addHint ? (
                        <span className="muted">{addHint}</span>
                      ) : null}
                    </button>
                  </li>
                ))
              ) : (
                <li className="muted">{noMatch}</li>
              )}
            </ul>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
