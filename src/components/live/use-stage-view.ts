"use client";
// Opening and closing the stage view: modal, full screen when the browser lets
// it, system Back, and the focus going back to what opened it.
import { useEffect, useRef, useState } from "react";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";

export function useStageView() {
  const [stage, setStage] = useState(false);
  const stageDialog = useRef<HTMLDialogElement>(null);
  const stageTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = stageDialog.current;
    if (!stage || !dialog || dialog.open) return;
    dialog.showModal();
    // Full screen is a bonus: the modal view already covers the viewport.
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, [stage]);
  function closeStage() {
    setStage(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    // Back to what opened it: the header button, or «Más acciones» for who operates.
    (
      stageTrigger.current ??
      document.querySelector<HTMLElement>(".live-more-trigger")
    )?.focus();
  }
  // The system Back closes the stage view and stays on the live screen; the
  // exit button pops its own entry. Leaving browser full screen is not a close.
  const { keep: keepStage } = useBackDismiss(stage, closeStage);
  return { stage, setStage, stageDialog, stageTrigger, closeStage, keepStage };
}
