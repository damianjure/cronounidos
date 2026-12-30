"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useTour } from "@/components/tour/use-tour";
import { continueTour, editorSteps, endTour } from "@/lib/meeting-tour";

const subscribe = () => () => {};

/** The end of the tour that started in «Nueva reunión»; otherwise, nothing. */
export function EditorTour() {
  const done = useSyncExternalStore(
    subscribe,
    () => continueTour(window.sessionStorage),
    () => null,
  );
  const [over, setOver] = useState(false);
  const steps = useMemo(
    () => (done && !over ? editorSteps(done) : null),
    [done, over],
  );
  useTour(steps, {
    lookOnly: true,
    onEnd: () => {
      endTour(window.sessionStorage);
      setOver(true);
    },
  });
  return null;
}
