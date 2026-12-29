"use client";
import { useEffect, useRef, type ReactNode } from "react";
import {
  CornerDownRight,
  Heading,
  Hourglass,
  LayoutTemplate,
  Shapes,
  Split,
} from "lucide-react";
import { SheetDialog } from "@/components/account-sheet";
import { PREDEFINED_BLOCKS } from "@/lib/program/parts";

/**
 * The one sheet behind every way of adding something to the schedule (owner,
 * 12/12/2026): the «Más» of the quick field and the «+» between two rows. It
 * knows where it was opened: with an activity above, «Parte» and «En simultáneo»
 * belong to that activity; the rest is added at that position.
 */
export function AddSheet({
  open,
  parent,
  templates,
  busy,
  onClose,
  onPart,
  onParallel,
  onType,
  onPredefined,
  onTemplate,
  onFree,
  onHeader,
}: {
  open: boolean;
  /** The activity right above the insertion point, when it can have parts. */
  parent: { name: string } | null;
  templates: { id: string; name: string }[];
  busy: boolean;
  onClose: () => void;
  onPart: () => void;
  onParallel: () => void;
  onType: () => void;
  onPredefined: (key: string) => void;
  onTemplate: (id: string) => void;
  onFree: () => void;
  onHeader: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.addEventListener("close", onClose);
    return () => node.removeEventListener("close", onClose);
  }, [onClose]);
  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) node.showModal();
    if (!open && node?.open) node.close();
  }, [open]);

  const pick = (action: () => void) => () => {
    action();
    dialog.current?.close();
  };
  const option = (
    key: string,
    icon: ReactNode,
    title: string,
    onPick: () => void,
    hint?: string,
  ): ReactNode => (
    <li key={key}>
      <button
        type="button"
        className="add-sheet-option"
        disabled={busy}
        onClick={pick(onPick)}
      >
        <span className="add-sheet-icon" aria-hidden="true">
          {icon}
        </span>
        <span>
          <strong>{title}</strong>
          {hint && <small className="muted">{hint}</small>}
        </span>
      </button>
    </li>
  );

  return (
    <SheetDialog
      id="agregar"
      title={parent ? `Agregar después de «${parent.name}»` : "Agregar"}
      dialogRef={dialog}
      className="add-sheet"
    >
      {parent && (
        <section aria-label={`Dentro de «${parent.name}»`}>
          <h3 className="add-sheet-group">Dentro de «{parent.name}»</h3>
          <ul className="add-sheet-list">
            {option(
              "part",
              <CornerDownRight size={20} />,
              "Parte",
              onPart,
              "Una después de otra; suman el tiempo",
            )}
            {option(
              "parallel",
              <Split size={20} />,
              "En simultáneo",
              onParallel,
              "Al mismo tiempo, sin mover el horario",
            )}
          </ul>
        </section>
      )}
      <section aria-label="Acá">
        {parent && <h3 className="add-sheet-group">Acá</h3>}
        <ul className="add-sheet-list">
          {option(
            "type",
            <Shapes size={20} />,
            "Tipo de actividad…",
            onType,
            "Elegí un tipo, con sus campos",
          )}
          {option("free", <Hourglass size={20} />, "Tiempo libre", onFree)}
          {option(
            "header",
            <Heading size={20} />,
            "Encabezado",
            onHeader,
            "Divide el programa en secciones",
          )}
        </ul>
      </section>
      <section aria-label="Predefinidas">
        <h3 className="add-sheet-group">Predefinidas</h3>
        <ul className="add-sheet-list">
          {PREDEFINED_BLOCKS.map((block) =>
            option(
              `p-${block.key}`,
              <LayoutTemplate size={20} />,
              block.name,
              () => onPredefined(block.key),
            ),
          )}
          {templates.map((template) =>
            option(
              `t-${template.id}`,
              <LayoutTemplate size={20} />,
              template.name,
              () => onTemplate(template.id),
              "Plantilla",
            ),
          )}
        </ul>
      </section>
    </SheetDialog>
  );
}
