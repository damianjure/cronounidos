"use client";
import { useId, useRef, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { Catalog } from "@/lib/editor/model";
import { quickAddMatches } from "@/lib/editor/quick-add";

type BlockType = Catalog["blockTypes"][number];

/**
 * «Escribí una actividad y Enter» (owner, 12/12/2026): the first pass of the
 * schedule is just names. Enter adds the row at the end and the field stays
 * open for the next one, so loading a program does not go through a detail
 * screen per activity. A name that matches an activity type takes that type
 * (and its fields); any other name is a custom activity.
 */
export function QuickAdd({
  types,
  busy,
  onAdd,
  onMore,
}: {
  types: BlockType[];
  busy: boolean;
  onAdd: (name: string, type: BlockType | null) => void;
  onMore: () => void;
}) {
  const [text, setText] = useState("");
  const [announce, setAnnounce] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { chips, exact } = quickAddMatches(types, text);

  const add = (name: string, type: BlockType | null) => {
    const clean = name.trim();
    if (!clean || busy) return;
    onAdd(clean, type);
    setText("");
    setAnnounce(`${clean} agregada al final.`);
    // The new row pushes the field down: keep it in view for the next one.
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.scrollIntoView({ block: "nearest" });
    });
  };

  return (
    <form
      className="quick-add"
      onSubmit={(event) => {
        event.preventDefault();
        add(text, exact);
      }}
    >
      <label className="visually-hidden" htmlFor={id}>
        Nombre de la actividad
      </label>
      <div className="quick-add-field">
        <input
          ref={input}
          id={id}
          type="text"
          value={text}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          disabled={busy}
          placeholder="Escribí una actividad y Enter"
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="submit"
          className="icon-button"
          aria-label="Agregar a la lista"
          disabled={busy || !text.trim()}
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
      <ul className="quick-add-chips" aria-label="Tipos de actividad">
        {chips.map((type) => (
          <li key={type.id}>
            <button
              type="button"
              className="quick-chip"
              disabled={busy}
              onClick={() => add(type.name, type)}
            >
              {type.name}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="quick-chip quick-chip-more"
            disabled={busy}
            onClick={onMore}
          >
            Más
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </li>
      </ul>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>
    </form>
  );
}
