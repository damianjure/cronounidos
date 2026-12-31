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
import { REORDER } from "@/lib/motion";
import { searchText } from "@/lib/editor/presentation";

function Chosen({
  id,
  index,
  name,
  disabled,
  onRemove,
}: {
  id: string;
  index: number;
  name: string;
  disabled: boolean;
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
  } = useSortable({ id, disabled, transition: REORDER });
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
}) {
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
                  onRemove={() =>
                    onChange(value.filter((current) => current !== id))
                  }
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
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
    </details>
  );
}
