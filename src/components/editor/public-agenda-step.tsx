"use client";
import { useId, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { SheetDialog } from "@/components/account-sheet";
import { Button } from "@/components/ui/button";
import { agendaSummary, type AgendaChoice } from "@/lib/editor/public-agenda";
import { PublicAgendaFields } from "./public-agenda-fields";

export type AgendaAnswer = { choice: AgendaChoice; remember: boolean };

/**
 * «Agenda pública» inside the publish question (owner, 31/12/2026): one switch
 * and, behind «Elegir qué se ve», what each activity shows. The template has
 * already chosen, so publishing needs no extra tap.
 */
export function PublicAgendaStep({
  initial,
  start,
  times,
  hasTemplate,
  unreadTemplate,
  onChange,
}: {
  initial: AgendaChoice;
  start: string;
  times: Record<string, string>;
  hasTemplate: boolean;
  /** The template could not be read: nobody should publish thinking it applied. */
  unreadTemplate: boolean;
  onChange: (answer: AgendaAnswer) => void;
}) {
  const [answer, setAnswer] = useState<AgendaAnswer>({
    choice: initial,
    remember: false,
  });
  const opened = useRef(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const name = useId();
  const detail = useId();
  const { choice } = answer;
  const change = (next: AgendaAnswer) => {
    setAnswer(next);
    onChange(next);
  };
  const open = () => {
    // The first choice ever made is the one worth keeping; later ones may be
    // for one special Sunday, so keeping them is asked for.
    if (!opened.current && !hasTemplate && !unreadTemplate)
      change({ ...answer, remember: true });
    opened.current = true;
    sheet.current?.showModal();
  };
  return (
    <div className="pubag-step">
      <label className="notice-option">
        <span>
          <strong id={name}>Agenda pública</strong>
          <small id={detail}>
            {choice.on
              ? agendaSummary(choice)
              : "No se publica. El equipo la ve igual en la app."}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-labelledby={name}
          aria-describedby={detail}
          checked={choice.on}
          onChange={(e) =>
            change({ ...answer, choice: { ...choice, on: e.target.checked } })
          }
        />
      </label>
      {unreadTemplate && (
        <p role="status">
          No se pudo leer la plantilla de la iglesia: elegí qué se ve.
        </p>
      )}
      {choice.on && (
        <button type="button" className="pubag-open" onClick={open}>
          Elegir qué se ve <ChevronRight size={18} aria-hidden="true" />
        </button>
      )}
      <SheetDialog
        id="agenda-publica"
        title="Qué se ve en la agenda pública"
        dialogRef={sheet}
      >
        <PublicAgendaFields
          choice={choice}
          start={start}
          times={times}
          onChange={(next) => change({ ...answer, choice: next })}
        />
        {/* Saving over a template nobody could read would lose the rest of it. */}
        {!unreadTemplate && (
          <label className="pubag-remember">
            <input
              type="checkbox"
              checked={answer.remember}
              onChange={(e) =>
                change({ ...answer, remember: e.target.checked })
              }
            />
            <span>
              <strong>Usar esto en las próximas reuniones</strong>
              <small>Queda como plantilla de la iglesia.</small>
            </span>
          </label>
        )}
        <Button onClick={() => sheet.current?.close()}>Listo</Button>
      </SheetDialog>
    </div>
  );
}
