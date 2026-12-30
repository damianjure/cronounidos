"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { Step } from "@/components/editor/use-new-meeting-back";
import { useTour } from "@/components/tour/use-tour";
import {
  createSteps,
  endTour,
  leaveForEditor,
  markTourSeen,
  tourSeen,
} from "@/lib/meeting-tour";

const subscribe = () => () => {};

/** The tour of «Nueva reunión»: it follows the question on screen. */
export function useNewMeetingTour({
  step,
  oneQuestion,
  hasTeams,
  startNow,
  answerFrom,
}: {
  step: Step;
  oneQuestion: boolean;
  hasTeams: boolean;
  startNow: boolean;
  /** Changes when the server refuses the meeting: nothing goes on then. */
  answerFrom: unknown;
}) {
  const [going, setGoing] = useState(startNow);
  const [answered, setAnswered] = useState(false);
  const seen = useSyncExternalStore(
    subscribe,
    () => tourSeen(window.localStorage),
    () => true,
  );
  const steps = useMemo(
    () =>
      going
        ? createSteps(oneQuestion, hasTeams).filter((s) => s.screen === step)
        : null,
    [going, oneQuestion, hasTeams, step],
  );
  useTour(steps, { onEnd: () => setGoing(false) });
  useEffect(() => endTour(window.sessionStorage), [answerFrom]);
  const answer = (start: boolean) => {
    markTourSeen(window.localStorage);
    setAnswered(true);
    setGoing(start);
  };
  return {
    start: () => answer(true),
    /** The meeting is being created: the editor goes on with the rest. */
    leave: () => {
      if (!going) return endTour(window.sessionStorage);
      leaveForEditor(
        window.sessionStorage,
        createSteps(oneQuestion, hasTeams).length,
      );
      setGoing(false);
    },
    offer: !seen && !answered && !going && (
      <section className="panel tour-offer" aria-labelledby="tour-offer">
        <h2 id="tour-offer">¿Te muestro cómo se crea?</h2>
        <div className="tour-offer-actions">
          <Button type="button" onClick={() => answer(true)}>
            Mostrame
          </Button>
          <Button type="button" variant="outline" onClick={() => answer(false)}>
            Ahora no
          </Button>
        </div>
      </section>
    ),
  };
}
