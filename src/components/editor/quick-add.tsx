"use client";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { ChevronDown, Plus } from "lucide-react";
import type { Catalog } from "@/lib/editor/model";
import { quickAddMatches } from "@/lib/editor/quick-add";

type BlockType = Catalog["blockTypes"][number];

/** A tap on a button does not take the focus: an open keyboard stays open. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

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
  // Enter while the previous one is still being saved: it goes in right after.
  const [waiting, setWaiting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { chips, exact } = quickAddMatches(types, text);

  const add = (name: string, type: BlockType | null) => {
    const clean = name.trim();
    if (!clean || busy) return;
    setWaiting(false);
    onAdd(clean, type);
    setText("");
    setAnnounce(`Se agregó «${clean}» al final.`);
    // The new row pushes the field down: keep it in view for the next one.
    requestAnimationFrame(() =>
      input.current?.scrollIntoView({ block: "nearest" }),
    );
  };
  const addWaiting = useRef(() => {});
  useEffect(() => {
    addWaiting.current = () => add(text, exact);
  });
  useEffect(() => {
    if (waiting && !busy) addWaiting.current();
  }, [waiting, busy]);

  return (
    <form
      className="quick-add"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) setWaiting(Boolean(text.trim()));
        else add(text, exact);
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
          placeholder="Escribí una actividad y Enter"
          onChange={(event) => {
            setText(event.target.value);
            setWaiting(false);
          }}
        />
        <button
          type="submit"
          className="icon-button"
          aria-label="Agregar a la lista"
          disabled={!text.trim()}
          onMouseDown={keepFocus}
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
              onMouseDown={keepFocus}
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
