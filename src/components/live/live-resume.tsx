"use client";
// An interrupted meeting: how it goes on, or closing it for good.
import { Button } from "@/components/ui/button";
import type { LiveResumeOptions } from "@/lib/live/model";
import type { useLiveCommands } from "./use-live-commands";

type Commands = ReturnType<typeof useLiveCommands>;

export function LiveResume({
  resumeOptions,
  resumeChoice,
  setResumeChoice,
  resumeMinutes,
  setResumeMinutes,
  closeDayAck,
  setCloseDayAck,
  pending,
  online,
  resume,
  closeDay,
}: {
  resumeOptions: LiveResumeOptions;
  resumeChoice: string;
  setResumeChoice: Commands["setResumeChoice"];
  resumeMinutes: string;
  setResumeMinutes: Commands["setResumeMinutes"];
  closeDayAck: boolean;
  setCloseDayAck: Commands["setCloseDayAck"];
  pending: boolean;
  online: boolean;
  resume: Commands["resume"];
  closeDay: Commands["closeDay"];
}) {
  return (
    <section
      className="notice live-resume"
      aria-label="Reanudar la jornada"
      data-testid="live-resume"
    >
      <p>
        <strong>Reanudar la jornada.</strong> Elegí cómo sigue. La interrupción
        no cuenta como tiempo de ejecución.
      </p>
      <label className="field">
        Cómo sigue
        <select
          value={resumeChoice}
          onChange={(e) => {
            setResumeChoice(e.target.value);
            setResumeMinutes("");
          }}
        >
          <option value="">Elegir…</option>
          {resumeOptions.interrupted && (
            <option value={resumeOptions.interrupted.id}>
              Continuar «{resumeOptions.interrupted.name}»
            </option>
          )}
          {resumeOptions.pending.map((p) => (
            <option key={p.id} value={p.id}>
              Pasar a «{p.name}»
            </option>
          ))}
          {!resumeOptions.interrupted && (
            <option value="none">Sin actividad en curso</option>
          )}
        </select>
      </label>
      {resumeOptions.interrupted &&
        resumeChoice === resumeOptions.interrupted.id && (
          <label>
            Minutos restantes{" "}
            <input
              type="number"
              inputMode="numeric"
              min={Math.max(
                1,
                Math.ceil(resumeOptions.interrupted.remainingSeconds / 60),
              )}
              max={Math.floor(resumeOptions.interrupted.durationSeconds / 60)}
              placeholder={String(
                Math.ceil(resumeOptions.interrupted.remainingSeconds / 60),
              )}
              value={resumeMinutes}
              onChange={(e) => setResumeMinutes(e.target.value)}
            />
            <span className="muted">
              {" "}
              Ya se ejecutaron{" "}
              {Math.floor(resumeOptions.interrupted.executedSeconds / 60)} min
              de {Math.floor(resumeOptions.interrupted.durationSeconds / 60)}.
              {resumeOptions.interrupted.remainingSeconds === 0
                ? " Ya llegó al tiempo planificado: indicá el tiempo adicional."
                : ""}
            </span>
          </label>
        )}
      <Button
        disabled={
          pending ||
          !online ||
          !resumeChoice ||
          (resumeOptions.interrupted?.id === resumeChoice &&
            resumeOptions.interrupted.remainingSeconds === 0 &&
            resumeMinutes === "")
        }
        onClick={() => void resume()}
      >
        Reanudar la jornada
      </Button>
      <details>
        <summary>Cerrar jornada</summary>
        <p>No se podrá reanudar. Lo pendiente queda sin hacer.</p>
        <label className="live-close-confirm">
          <input
            type="checkbox"
            checked={closeDayAck}
            onChange={(e) => setCloseDayAck(e.target.checked)}
          />{" "}
          Entiendo que es definitivo
        </label>
        <Button
          variant="outline"
          disabled={pending || !online || !closeDayAck}
          onClick={() => void closeDay()}
        >
          Cerrar jornada definitivamente
        </Button>
      </details>
    </section>
  );
}
