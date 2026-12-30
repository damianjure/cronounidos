"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTour } from "@/components/tour/use-tour";
import { continueTour, editorSteps, endTour } from "@/lib/meeting-tour";

const subscribe = () => () => {};

/**
 * The end of the tour that started in «Nueva reunión»; otherwise, nothing.
 * `justCreated`: the meeting comes from that form. Any other one drops what a
 * tour left behind (a series, for instance, does not end in the editor).
 */
export function EditorTour({ justCreated }: { justCreated: boolean }) {
  const done = useSyncExternalStore(
    subscribe,
    () => continueTour(() => window.sessionStorage),
    () => null,
  );
  const [over, setOver] = useState(false);
  const steps = useMemo(
    () => (justCreated && done && !over ? editorSteps(done) : null),
    [justCreated, done, over],
  );
  useEffect(() => {
    if (!justCreated) endTour(() => window.sessionStorage);
  }, [justCreated]);
  useTour(steps, {
    lookOnly: true,
    onEnd: () => {
      endTour(() => window.sessionStorage);
      setOver(true);
    },
  });
  return null;
}
