"use client";

import { useActivityTone } from "@/components/activity-capsule";
import { minutesLabel } from "@/lib/live/model";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { EditorBlock } from "@/lib/editor/model";
import { practiceFocus } from "@/lib/practice";

const two = (n: number) => String(n).padStart(2, "0");
const timer = (seconds: number) =>
  `${seconds < 0 ? "+" : ""}${Math.floor(Math.abs(seconds) / 60)}:${two(Math.abs(seconds) % 60)}`;

/** The live screen with a real clock and no server: nothing is recorded. */
export function PracticeLive({
  blocks,
  onExit,
}: {
  blocks: EditorBlock[];
  onExit: () => void;
}) {
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(tick);
  }, [step]);
  const { current, next, total } = practiceFocus(blocks, step);
  const go = (to: number) => {
    setElapsed(0);
    setStep(to);
  };
  const remaining = current ? current.durationSeconds - elapsed : 0;
  const tone = useActivityTone();
  return (
    <div className="practice-screen">
      <div className="page-heading">
        <h1>En vivo de práctica</h1>
      </div>
      <p className="notice">
        Es una prueba: nada queda guardado y nadie recibe avisos.
      </p>
      {current ? (
        <>
          <section
            className="live-band live-now"
            data-team={tone({ name: current.name })}
            data-active
            data-overtime={remaining < 0 || undefined}
            aria-label="Actividad en curso"
          >
            <p className="live-tag">
              Ahora · {step + 1} de {total}
            </p>
            <h2>{current.name}</h2>
            <p
              className="live-timer"
              aria-label={remaining < 0 ? "Tiempo excedido" : "Tiempo restante"}
            >
              {timer(remaining)}
            </p>
            <p className="live-timer-caption">
              de {minutesLabel(current.durationSeconds)}
            </p>
          </section>
          <section
            className="live-band live-next"
            data-team={next ? tone({ name: next.name }) : undefined}
            data-same-team={
              (next &&
                tone({ name: next.name }) === tone({ name: current.name })) ||
              undefined
            }
          >
            <p className="live-tag">Sigue</p>
            <h2>{next ? next.name : "Fin de la reunión"}</h2>
            {next && (
              <p className="live-next-meta">
                {minutesLabel(next.durationSeconds)}
              </p>
            )}
          </section>
          <div className="meeting-row-actions">
            <Button onClick={() => go(step + 1)}>
              {next ? "Siguiente" : "Terminar"}
            </Button>
            {step > 0 && (
              <Button variant="outline" onClick={() => go(step - 1)}>
                Anterior
              </Button>
            )}
            <Button variant="ghost" onClick={onExit}>
              Salir del vivo
            </Button>
          </div>
        </>
      ) : (
        <section className="panel empty">
          <h2>Reunión terminada</h2>
          <p className="muted">Así se ve una reunión de principio a fin.</p>
          <Button onClick={onExit}>Volver al programa</Button>
        </section>
      )}
    </div>
  );
}
