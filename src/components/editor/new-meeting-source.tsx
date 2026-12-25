"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopySourceCard } from "@/components/editor/copy-source-sheet";
import { Button } from "@/components/ui/button";
import type { CatalogItem } from "@/lib/editor/model";
import { EXAMPLE_TEMPLATE } from "@/lib/editor/template-form";
import { WEEKDAY_SHORT, type PreviousMeeting } from "@/lib/new-meeting";

export type UsualMeeting = {
  id: string;
  name: string;
  weekdays: number[];
  startLocalTime: string;
  title?: string | null;
  meetingTypeId?: string | null;
  templateId?: string | null;
  teamIds?: string[];
};

export type Path = "copy" | "base" | "template" | "blank";

const EXAMPLE_ACTIVITIES = EXAMPLE_TEMPLATE.activities.split("\n").length;

/** «¿Desde dónde arrancás?»: the starting points of a new meeting. */
export function NewMeetingSource({
  bases,
  basesFailed,
  choose,
  exampleHref,
  heading,
  hidden,
  open,
  previous,
  setOpen,
  templates,
}: {
  bases: UsualMeeting[];
  basesFailed: boolean;
  choose: (next: Path, id?: string) => void;
  exampleHref?: string;
  heading: React.ReactNode;
  hidden: boolean;
  open: Path | null;
  previous: PreviousMeeting[];
  setOpen: (path: Path | null) => void;
  templates: CatalogItem[];
}) {
  const card = (
    kind: Path,
    name: string,
    hint: string,
    items?: { id: string; name: string; hint?: string }[],
  ) => (
    <div className="panel source-card">
      <button
        type="button"
        className="source-pick"
        aria-expanded={items ? open === kind : undefined}
        onClick={() =>
          items ? setOpen(open === kind ? null : kind) : choose(kind)
        }
      >
        <strong>{name}</strong>
        <span className="muted">{hint}</span>
      </button>
      {items && (
        <ul className="source-list" hidden={open !== kind}>
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => choose(kind, item.id)}>
                <span>
                  <strong>{item.name}</strong>
                  {item.hint && <span className="muted">{item.hint}</span>}
                </span>
                <span aria-hidden="true" className="muted">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  const usualCard = basesFailed ? (
    <UsualMeetingsFailed />
  ) : bases.length ? (
    card(
      "base",
      "Reunión habitual",
      "Título, equipos y plantilla",
      bases.map((b) => ({
        id: b.id,
        name: b.name,
        hint: `${b.weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ")} · ${b.startLocalTime}`,
      })),
    )
  ) : (
    <div className="panel source-card">
      <strong>Reunión habitual</strong>
      <span className="muted">No hay reuniones habituales cargadas.</span>
      <Link
        className="button button-outline"
        href="/cronograma/catalogos?volver=nueva"
      >
        Crear una en Ajustes de reuniones
      </Link>
    </div>
  );
  return (
    <div className="new-step" hidden={hidden}>
      {heading}
      {previous.length > 0 && (
        <CopySourceCard rows={previous} onPick={(id) => choose("copy", id)} />
      )}
      {(bases.length > 0 || basesFailed) && usualCard}
      {templates.length > 0 &&
        card("template", "Plantilla", "Actividades y puestos", templates)}
      {templates.length === 0 && exampleHref && (
        <div className="panel source-card">
          <Link className="source-pick" href={exampleHref}>
            <strong>Ejemplo «{EXAMPLE_TEMPLATE.name}»</strong>
            <span className="muted">
              {EXAMPLE_ACTIVITIES} actividades y sus puestos
            </span>
          </Link>
        </div>
      )}
      {card("blank", "En blanco", "Sin actividades ni puestos")}
      {bases.length === 0 && !basesFailed && usualCard}
    </div>
  );
}

/**
 * The refresh re-reads the page without remounting the form: what was already
 * chosen stays.
 */
function UsualMeetingsFailed() {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  return (
    <div className="panel source-card">
      <strong>Reunión habitual</strong>
      <span className="muted" role="alert">
        No se pudieron cargar las reuniones habituales.
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={retrying}
        onClick={() => startRetry(() => router.refresh())}
      >
        Reintentar
      </Button>
    </div>
  );
}
