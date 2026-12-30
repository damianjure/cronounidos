"use client";
import { useEffect, useMemo, useState } from "react";
import type { Step } from "@/components/editor/use-new-meeting-back";
import { TourOffer } from "@/components/tour/tour-offer";
import { useTour } from "@/components/tour/use-tour";
import {
  createSteps,
  endTour,
  leaveForEditor,
  markTourSeen,
} from "@/lib/meeting-tour";

/** The tour of «Nueva reunión»: it follows the question on screen. */
export function useNewMeetingTour({
  step,
  oneQuestion,
  hasTeams,
  startNow,
}: {
  step: Step;
  oneQuestion: boolean;
  hasTeams: boolean;
  startNow: boolean;
}) {
  const [going, setGoing] = useState(startNow);
  // It stepped aside for the answer: trying again after a refusal goes on.
  const [waiting, setWaiting] = useState(false);
  const steps = useMemo(
    () =>
      going
        ? createSteps(oneQuestion, hasTeams).filter((s) => s.screen === step)
        : null,
    [going, oneQuestion, hasTeams, step],
  );
  useTour(steps, { onEnd: () => setGoing(false) });
  // Opened from «Más › Ayuda»: it was seen, so it is not offered on closing.
  useEffect(() => {
    if (startNow) markTourSeen(() => window.localStorage);
  }, [startNow]);
  const begin = (start: boolean) => {
    setWaiting(false);
    setGoing(start);
  };
  return {
    start: () => {
      markTourSeen(() => window.localStorage);
      begin(true);
    },
    /** The meeting is being created: the editor goes on with the rest. */
    leave: () => {
      if (!going && !waiting) return endTour(() => window.sessionStorage);
      leaveForEditor(
        () => window.sessionStorage,
        createSteps(oneQuestion, hasTeams).length,
      );
      setWaiting(true);
      setGoing(false);
    },
    offer: !startNow && !going && (
      <TourOffer
        tour="meeting"
        title="¿Te muestro cómo se crea?"
        onAnswer={begin}
      />
    ),
  };
}
