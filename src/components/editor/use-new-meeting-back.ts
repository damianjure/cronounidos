"use client";
import { useEffect, useRef } from "react";
import {
  createSheetEntry,
  type SheetScreen,
} from "@/components/meeting/sheet-entry";
import { useConfirm } from "@/components/ui/confirm-dialog";

export type Step = "source" | "when" | "teams";

export const TYPED_IS_LOST = "Lo que escribiste se pierde si salís ahora.";

/**
 * What the system Back does in «Nueva reunión»: one question back, and from the
 * first one it leaves, asking first when something was typed.
 */
export function stepScreen(
  now: () => { step: Step; typed: boolean; asking: boolean },
  act: { show: (step: Step) => void; ask: () => void },
): SheetScreen {
  // Browsers may skip the entry under a question opened by Back: that Back
  // lands here too, and it was for the question.
  let overQuestion = false;
  return {
    // Something typed keeps the entry on the first question, to ask there.
    isOpen: () => now().step !== "source" || now().typed,
    canClose: () => {
      overQuestion = now().asking;
      return now().step === "when" && !now().typed;
    },
    close: () => act.show("source"),
    stepBack: () => {
      if (overQuestion) return;
      const { step } = now();
      if (step === "source") act.ask();
      else act.show(step === "teams" ? "when" : "source");
    },
  };
}

/** Wires the questions to the system Back; returns the dialog to render. */
export function useNewMeetingBack({
  step,
  typed,
  show,
  discard,
}: {
  step: Step;
  typed: boolean;
  show: (step: Step) => void;
  /** Forgets what was typed: the person chose to leave. */
  discard: () => void;
}) {
  const [dialog, confirm] = useConfirm();
  const asking = useRef(false);
  const ask = async () => {
    asking.current = true;
    const leave = await confirm({
      title: "¿Cerrar sin guardar?",
      description: TYPED_IS_LOST,
      confirmLabel: "Cerrar sin guardar",
      discards: true,
      cancelLabel: "Seguir editando",
    });
    asking.current = false;
    if (!leave) return;
    // Nothing left to lose: the entry goes by itself, and then the screen.
    window.addEventListener("popstate", () => history.back(), { once: true });
    discard();
  };
  const screen = useRef({ step, typed, show, ask });
  useEffect(() => {
    screen.current = { step, typed, show, ask };
  });
  const entry = useRef<ReturnType<typeof createSheetEntry>>(undefined);
  useEffect(() => {
    const made = createSheetEntry(
      window,
      stepScreen(() => ({ ...screen.current, asking: asking.current }), {
        show: (next) => screen.current.show(next),
        ask: () => void screen.current.ask(),
      }),
    );
    entry.current = made;
    window.addEventListener("popstate", made.popped);
    return () => window.removeEventListener("popstate", made.popped);
  }, []);
  // Deferred, as in SheetHost. The entry on top belongs to an open sheet.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!document.querySelector("dialog[open]")) entry.current?.sync();
    });
    return () => clearTimeout(timer);
  });
  return dialog;
}
