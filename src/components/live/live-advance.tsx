"use client";
import { Button } from "@/components/ui/button";
import type { LiveSnapshot } from "@/lib/live/model";
import type { LiveView } from "./live-view";
import type { useLiveCommands } from "./use-live-commands";

/**
 * The button that moves the meeting forward, or `false` when this person has
 * none. A function, not a component: the callers ask whether there is one.
 */
export function advanceButton({
  snapshot,
  view,
  canTake,
  pending,
  online,
  operate,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  canTake: boolean | null;
  pending: boolean;
  online: boolean;
  operate: ReturnType<typeof useLiveCommands>["operate"];
}) {
  const { active, next, focus, nextName, step, allDone } = view;
  // With nobody in control an unconfirmed Integrante would see «Finalizar y
  // avanzar» and the server would refuse: canTake=false hides it (T4-c).
  // On a narrow bar the word «Siguiente:» gives way to «»» (CSS only); the
  // accessible name keeps the full text.
  const nextLabel = (name: string) => (
    <span className="live-next-label">
      <span className="live-next-word" aria-hidden="true">
        Siguiente:{" "}
      </span>
      <span className="live-next-mark" aria-hidden="true">
        »{" "}
      </span>
      <span className="live-next-name" aria-hidden="true">
        {name}
      </span>
    </span>
  );
  // The button's own name: an aria-label on the inner span is not reliably read.
  const nextAria =
    !pending &&
    step.kind !== "part" &&
    !(focus.free && nextName) &&
    active &&
    nextName
      ? `Siguiente: ${nextName}`
      : undefined;
  const advance = snapshot.canOperate &&
    snapshot.status === "running" &&
    canTake !== false &&
    !allDone && (
      <Button
        aria-label={nextAria}
        aria-busy={pending || undefined}
        disabled={pending || !online || (!active && !next)}
        onClick={() =>
          void operate(step.kind === "part" ? "next_part" : "next")
        }
      >
        {/* On a slow network the tap has to show at once, or it is repeated. */}
        {pending
          ? "Procesando…"
          : step.kind === "part"
            ? step.label
            : focus.free && nextName
              ? `Empezar ${nextName}`
              : active
                ? nextName
                  ? nextLabel(nextName)
                  : "Finalizar y avanzar"
                : "Iniciar siguiente actividad"}
      </Button>
    );
  return advance;
}
