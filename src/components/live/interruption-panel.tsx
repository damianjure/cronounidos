import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { InterruptionView } from "@/lib/live/interruption";

type Choice = "finish" | "interrupt";

const ANSWER_LABEL: Record<Choice, string> = {
  finish: "Terminó",
  interrupt: "Se interrumpió",
};

// «Interrupción pendiente»: it appears above the fixed action bar, so it
// scrolls itself into view and keeps the chosen answer in plain sight (R-7).
export function InterruptionPanel({
  view,
  busy,
  choice,
  onChoice,
  onAct,
}: {
  view: InterruptionView;
  busy: boolean;
  choice: Choice;
  onChoice: (choice: Choice) => void;
  onAct: (
    action: "answer" | "confirm" | "cancel",
    choice?: Choice | null,
  ) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <section
      ref={ref}
      className="notice live-interruption"
      aria-label="Interrupción pendiente"
      data-testid="live-interruption-pending"
    >
      <p role="status">
        <strong>Interrupción pendiente.</strong>{" "}
        {view.requestedByName ? `La pidió ${view.requestedByName}. ` : ""}
        El vivo continúa hasta que se confirme.
      </p>
      {view.answer && (
        <p data-testid="live-interruption-answer">
          Quien controla respondió: <strong>{ANSWER_LABEL[view.answer]}</strong>
        </p>
      )}
      {view.askController && (
        <>
          <p id="live-interruption-question">
            La actividad en curso, ¿terminó o se interrumpió?
          </p>
          <div className="live-interruption-choices">
            {(["finish", "interrupt"] as const).map((value) => (
              <Button
                key={value}
                variant={value === "finish" ? "default" : "outline"}
                disabled={busy}
                onClick={() => onAct("answer", value)}
              >
                {ANSWER_LABEL[value]}
              </Button>
            ))}
          </div>
        </>
      )}
      {view.canConfirm && (
        <>
          {view.needsChoice && (
            <label className="field">
              Qué pasa con la actividad en curso
              <select
                value={choice}
                onChange={(e) => onChoice(e.target.value as Choice)}
              >
                <option value="interrupt">Dejarla interrumpida</option>
                <option value="finish">Finalizarla ahora</option>
              </select>
            </label>
          )}
          <Button
            disabled={busy}
            onClick={() => onAct("confirm", view.needsChoice ? choice : null)}
          >
            Confirmar la interrupción
          </Button>
        </>
      )}
      {view.canCancel && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => onAct("cancel")}
        >
          Cancelar la solicitud
        </Button>
      )}
      {view.canCancel && !view.canConfirm && (
        <p className="muted">
          Se puede confirmar cuando quien controla responda o pasen 2 minutos.
        </p>
      )}
    </section>
  );
}
