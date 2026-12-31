"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_SECONDS, type Catalog } from "@/lib/editor/model";
import { blockPresentation, searchText } from "@/lib/editor/presentation";
import { BlockIcon } from "./block-icon";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { useLeaving } from "@/lib/motion";
export function BlockPicker({
  types,
  onClose,
  onCreate,
}: {
  types: Catalog["blockTypes"];
  onClose: () => void;
  onCreate: (typeId: string, name: string, seconds: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [typeId, setTypeId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [minutes, setMinutes] = useState("");
  useLeaving(dialog);
  const mobile = useMobileLayout();
  // Back closes the picker like any dialog; leaving by a button first retires
  // the entry it pushed, so no dead entry is left in the history.
  const { retire } = useBackDismiss(true, onClose);
  const leave = async (after: () => void) => {
    await retire();
    after();
  };
  useEffect(() => {
    const element = dialog.current!;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    element.showModal();
    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [mobile]);
  useEffect(() => {
    const element = dialog.current;
    const target = mobile
      ? element?.querySelector<HTMLButtonElement>("button")
      : element?.querySelector<HTMLInputElement>(
          typeId === null
            ? 'input[type="search"]'
            : 'input:not([type="number"])',
        );
    target?.focus();
  }, [mobile, typeId]);
  const options = [{ id: "", name: "Actividad personalizada" }, ...types];
  return (
    <dialog
      ref={dialog}
      className="block-picker"
      aria-labelledby="block-picker-title"
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        void leave(onClose);
      }}
    >
      <div className="section-title">
        <h2 id="block-picker-title">Agregar actividad</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar"
          title="Cerrar"
          onClick={() => void leave(onClose)}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {typeId === null ? (
        <>
          <p className="muted">
            Elegí un tipo. Sus campos se copian a esta actividad; no cambia las
            anteriores.
          </p>
          <label className="field">
            Buscar tipo de actividad
            <input
              type="search"
              placeholder="Ej.: Mensaje, Alabanza…"
              enterKeyHint="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="block-type-grid">
            {options
              .filter((type) =>
                searchText(type.name).includes(searchText(query)),
              )
              .map((type) => (
                <button
                  type="button"
                  className="block-type-option"
                  key={type.id}
                  onClick={() => {
                    setTypeId(type.id);
                    setName(type.id ? type.name : "Actividad personalizada");
                    // The minutes of the last meeting that used the type, in
                    // the half minutes the field takes.
                    const seconds =
                      types.find((t) => t.id === type.id)?.lastSeconds ??
                      DEFAULT_SECONDS;
                    setMinutes(
                      String(Math.max(1, Math.round(seconds / 30)) / 2),
                    );
                  }}
                >
                  <BlockIcon name={type.name} />
                  <span>
                    <strong>{type.name}</strong>
                    <small>{blockPresentation(type.name).description}</small>
                  </span>
                </button>
              ))}
          </div>
          {!options.some((type) =>
            searchText(type.name).includes(searchText(query)),
          ) && (
            <p className="empty muted">
              Sin coincidencias. Probá otra búsqueda.
            </p>
          )}
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const duration = Number(minutes);
            if (
              !name.trim() ||
              !minutes.trim() ||
              !Number.isFinite(duration) ||
              duration < 0 ||
              duration > 1440 ||
              !Number.isInteger(duration * 60)
            )
              return;
            void leave(() => onCreate(typeId, name.trim(), duration * 60));
          }}
        >
          <RequiredLegend />
          <p className="muted">
            {types.find((type) => type.id === typeId)?.name ??
              "Actividad personalizada"}
            . Después podés asociar personas, contenidos y recursos en el
            detalle.
          </p>
          <label className="field">
            <RequiredLabel>Nombre de la actividad</RequiredLabel>
            <input
              value={name}
              required
              maxLength={200}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            <RequiredLabel>Duración inicial, minutos</RequiredLabel>
            <input
              type="number"
              value={minutes}
              required
              min={0}
              max={1440}
              step={0.5}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>
          <div className="editor-toolbar">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTypeId(null)}
            >
              Cambiar tipo
            </Button>
            <Button type="submit">Crear actividad</Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
