"use client";
import { useId, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, X } from "lucide-react";
import type { CatalogItem } from "@/lib/editor/model";
import { searchText } from "@/lib/editor/presentation";

function Chosen({
  id,
  index,
  name,
  disabled,
  extra,
  onRemove,
}: {
  id: string;
  index: number;
  name: string;
  disabled: boolean;
  /** Own control between the name and the remove button (a song's key). */
  extra?: React.ReactNode;
  onRemove: () => void;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });
  return (
    <li
      ref={setNodeRef}
      className="selection-row"
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="drag-handle icon-button"
        aria-label={`Arrastrar ${name}`}
        disabled={disabled}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} aria-hidden="true" />
      </button>
      <span>
        {index + 1}. {name}
      </span>
      {extra}
      <button
        type="button"
        className="icon-button selection-remove"
        disabled={disabled}
        aria-label={`Quitar ${name}`}
        onClick={onRemove}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

export function CatalogChoices({
  label,
  items,
  value,
  onChange,
  disabled,
  section,
  suggested = false,
  header,
  summary,
  rowExtra,
  addLabel,
}: {
  label: string;
  items: CatalogItem[];
  value: string[];
  onChange: (s: string[]) => void;
  disabled: boolean;
  section: string;
  suggested?: boolean;
  /** First row inside the section (for example «Pegar un enlace»). */
  header?: React.ReactNode;
  /** Summary text; by default «{label} ({n})». */
  summary?: string;
  /** Own control at the end of each chosen row, next to «Quitar» (the song's key). */
  rowExtra?: (id: string, index: number) => React.ReactNode;
  /**
   * Catalog on request: the search and the list of options stay hidden behind
   * this button, and show open only while nothing is chosen yet.
   */
  addLabel?: string;
}) {
  const onRequest = addLabel !== undefined;
  const [requested, setRequested] = useState(value.length === 0);
  // Starts open only when nothing is chosen and stays open while the person
  // keeps adding («Listo» closes it); an emptied list always shows it, so
  // there is never an empty list with no way to add.
  const catalogOpen = !onRequest || requested || value.length === 0;
  const [query, setQuery] = useState("");
  const searchId = useId();
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  // What is already chosen is listed above, not offered again.
  const filtered = items.filter(
    (item) =>
      !value.includes(item.id) &&
      searchText(`${item.name} ${item.description ?? ""}`).includes(
        searchText(query),
      ),
  );
  const nameOf = (id: string) =>
    items.find((item) => item.id === id)?.name ?? "Elemento no disponible";
  return (
    <details
      className="editor-choices"
      data-detail-section={section}
      open={suggested || undefined}
    >
      <summary>{summary ?? `${label} (${value.length})`}</summary>
      {header}
      {!!value.length && (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            onChange(
              arrayMove(
                value,
                value.indexOf(String(active.id)),
                value.indexOf(String(over.id)),
              ),
            );
          }}
        >
          <SortableContext items={value} strategy={verticalListSortingStrategy}>
            <ol className="selection-list" aria-label={`${label}, en orden`}>
              {value.map((id, index) => (
                <Chosen
                  key={id}
                  id={id}
                  index={index}
                  name={nameOf(id)}
                  disabled={disabled}
                  extra={rowExtra?.(id, index)}
                  onRemove={() =>
                    onChange(value.filter((current) => current !== id))
                  }
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      {onRequest && value.length > 0 && (
        <button
          type="button"
          className="button button-outline catalog-toggle"
          aria-expanded={catalogOpen}
          disabled={disabled}
          onClick={() => setRequested((open) => !open)}
        >
          {catalogOpen ? "Listo" : addLabel}
        </button>
      )}
      {catalogOpen && (
        <>
          <label className="field" htmlFor={searchId}>
            Buscar en {label}
            <input
              id={searchId}
              type="search"
              value={query}
              enterKeyHint="search"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <fieldset disabled={disabled} className="catalog-results">
            <legend className="visually-hidden">Elegir {label}</legend>
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="catalog-add-row"
                aria-label={`Agregar ${item.name}`}
                onClick={() => onChange([...value, item.id])}
              >
                <span>
                  {item.name}
                  {item.description && (
                    <small className="catalog-description">
                      {item.description}
                    </small>
                  )}
                </span>
                <Plus size={20} aria-hidden="true" />
              </button>
            ))}
            {!items.length ? (
              <p className="muted">No hay elementos de catálogo disponibles.</p>
            ) : (
              !filtered.length && (
                <p className="muted">
                  {query
                    ? "Sin coincidencias. Probá otra búsqueda."
                    : "Ya está todo elegido."}
                </p>
              )
            )}
          </fieldset>
        </>
      )}
    </details>
  );
}
