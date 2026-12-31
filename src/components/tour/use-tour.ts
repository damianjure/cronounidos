"use client";
import "driver.js/dist/driver.css";
import { useEffect, useEffectEvent } from "react";
import type { TourStep } from "@/lib/meeting-tour";
import { durationOf, fadeTour } from "@/lib/motion";

const visible = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find(
    // Not in the copy of a sheet on its way out (lib/motion.ts).
    (node) => node.getClientRects().length > 0 && !node.closest(".leaving"),
  );
const find = (step: TourStep) => {
  for (const selector of step.target) {
    const node = visible(selector);
    if (node) return node;
  }
};

/**
 * Lights one thing of the screen at a time, with a card beside it. The library
 * is only downloaded when a tour starts. `steps` must keep its identity while
 * the screen is the same: a new one starts over from its first step.
 */
export function useTour(
  steps: TourStep[] | null,
  {
    onEnd,
    lookOnly = false,
    recount = false,
  }: {
    /** Closed or finished by the person (never by changing screens). */
    onEnd: () => void;
    /** What is lit cannot be tapped. */
    lookOnly?: boolean;
    /** All its steps are on one screen: when what is lit goes away (the free
     * post was covered), it counts again and goes on from the same place. */
    recount?: boolean;
  },
) {
  const ended = useEffectEvent(onEnd);
  useEffect(() => {
    if (!steps) return;
    let stop: (() => void) | undefined;
    let left = false;
    void import("driver.js").then(
      ({ driver }) => {
        if (left) return;
        const start = (from: number) => {
          const shown = steps.filter(find);
          if (!shown.length) return ended();
          // Only the person closes it: replacing it is not the end.
          let replaced = false;
          const tour = driver({
            ...(recount
              ? {
                  onElementMissing: () => {
                    const now = steps.filter(find).length;
                    if (!now) return;
                    const index = tour.getActiveIndex() ?? 0;
                    replaced = true;
                    tour.destroy();
                    start(Math.min(index, now - 1));
                  },
                }
              : {}),
            animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
            duration: durationOf(document.documentElement, "--duration-tour"),
            overlayColor: "var(--scrim)",
            overlayOpacity: 1,
            overlayClickBehavior: "none",
            stagePadding: 6,
            stageRadius: 14,
            disableActiveInteraction: lookOnly,
            // The rest is dimmed but works: a field no step points at (repeat,
            // the title of a copy) can still be changed.
            allowPageInteraction: !lookOnly,
            // Its arrows would also move while writing; Escape is below.
            allowKeyboardControl: false,
            popoverClass: "tour-card",
            showProgress: true,
            prevBtnText: "Atrás",
            nextBtnText: "Siguiente",
            doneBtnText: "Terminar",
            closeBtnLabel: "Salir del recorrido",
            steps: shown.map((step, n) => ({
              element: () =>
                find(step) ?? (recount ? (null as never) : document.body),
              allowedElements: step.byHand ? ".source-card" : undefined,
              popover: {
                title: step.title,
                description: step.text,
                side: step.above ? "top" : undefined,
                progressText:
                  step.progress ?? `Recorrido: ${n + 1} de ${shown.length}`,
                showButtons: [
                  "close",
                  ...(n > 0 ? (["previous"] as const) : []),
                  ...(step.byHand ? [] : (["next"] as const)),
                ],
                ...(step.filled
                  ? {
                      onNextClick: () => {
                        const field = visible(step.filled!) as
                          HTMLInputElement | undefined;
                        if (!field || field.reportValidity()) tour.moveNext();
                      },
                    }
                  : {}),
                ...(step.press
                  ? {
                      doneBtnText: "Siguiente",
                      onNextClick: () => visible(step.press!)?.click(),
                    }
                  : {}),
              },
            })),
            // Not by its reason: after the last «Siguiente» of a screen the
            // library says «done» even when it is this effect that moves on.
            // Closed by the person; `destroy` does not come back here.
            onDestroyStarted: () => {
              fadeTour();
              tour.destroy();
            },
            onDestroyed: () => {
              if (!left && !replaced) ended();
            },
          });
          stop = () => tour.destroy();
          tour.drive(from);
        };
        start(0);
      },
      // Without the library there is no tour; the screen works the same.
      () => {
        if (!left) ended();
      },
    );
    // The Escape of an open sheet belongs to the sheet.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]"))
        return;
      fadeTour();
      ended();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      left = true;
      stop?.();
    };
  }, [steps, lookOnly, recount]);
}
