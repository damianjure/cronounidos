"use client";
// A newer program was sent while the meeting runs: review it and apply it.
import { Button } from "@/components/ui/button";
import type { LivePendingChanges } from "@/lib/live/model";
import type { pendingChangesView } from "@/lib/live/pending-changes";
import type { useLiveCommands } from "./use-live-commands";

export function LiveProgramChanges({
  changes,
  pendingChanges,
  pending,
  online,
  applyChanges,
}: {
  changes: ReturnType<typeof pendingChangesView>;
  pendingChanges: LivePendingChanges | null;
  pending: boolean;
  online: boolean;
  applyChanges: ReturnType<typeof useLiveCommands>["applyChanges"];
}) {
  return (
    <section
      className="notice live-pending-changes"
      aria-label="Cambios del programa"
      data-testid="live-pending-changes"
    >
      <p role="status">
        <strong>{changes.notice}.</strong>
        {pendingChanges?.sentByName
          ? ` Los envió ${pendingChanges.sentByName}.`
          : ""}
      </p>
      <details>
        <summary>Revisar los cambios</summary>
        <ul>
          {changes.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {changes.currentQuestion === "changed" && (
          <p>
            Hay cambios en la actividad en curso. Podés dejarla como está
            ejecutándose o aplicarle los cambios también.
          </p>
        )}
        {changes.currentQuestion === "removed" && (
          <p>
            Los cambios quitan la actividad en curso. Si los aplicás, esa
            actividad termina ahora y queda sin actividad en curso.
          </p>
        )}
        {changes.canApply ? (
          <>
            {changes.currentQuestion !== "removed" && (
              <Button
                disabled={pending || !online}
                onClick={() => void applyChanges(false)}
              >
                {changes.currentQuestion === "changed"
                  ? "Aplicar sin tocar la actividad en curso"
                  : "Aplicar cambios"}
              </Button>
            )}{" "}
            {changes.currentQuestion !== "none" && (
              <Button
                variant="outline"
                disabled={pending || !online}
                onClick={() => void applyChanges(true)}
              >
                {changes.currentQuestion === "removed"
                  ? "Aplicar y quitar la actividad en curso"
                  : "Aplicar también a la actividad en curso"}
              </Button>
            )}
          </>
        ) : (
          <p className="muted">{changes.blocked}</p>
        )}
      </details>
    </section>
  );
}
