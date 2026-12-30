"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { TourOffer } from "@/components/tour/tour-offer";
import { useTour } from "@/components/tour/use-tour";
import { endTour, leaveTour, markTourSeen, tourLeft } from "@/lib/meeting-tour";
import {
  newTeamSteps,
  openTeamSteps,
  type TeamsScreen,
} from "@/lib/team-tours";

// The offer sits above the list and «Equipo nuevo» inside it.
const START = "crono:teams-tour-start";

export function TeamsTourOffer() {
  return (
    <TourOffer
      tour="teams"
      title="¿Te muestro cómo se carga un equipo?"
      onAnswer={(start) => {
        if (start) window.dispatchEvent(new Event(START));
      }}
    />
  );
}

/** The tour of «Equipo nuevo»: it follows what the sheet is showing. */
export function useTeamsTour(screen: TeamsScreen, startNow: boolean) {
  const [going, setGoing] = useState(startNow);
  useEffect(() => {
    const start = () => setGoing(true);
    window.addEventListener(START, start);
    return () => window.removeEventListener(START, start);
  }, []);
  // Opened from «Más › Ayuda»: it was seen, so it is not offered again.
  useEffect(() => {
    if (startNow) markTourSeen(() => window.localStorage, "teams");
  }, [startNow]);
  const steps = useMemo(
    () =>
      going && screen ? newTeamSteps.filter((s) => s.screen === screen) : null,
    [going, screen],
  );
  useTour(steps, {
    onEnd: () => {
      endTour(() => window.sessionStorage, "teams");
      setGoing(false);
    },
  });
  /** The team exists: its own page goes on with the rest. */
  return () =>
    going
      ? leaveTour(() => window.sessionStorage, "teams")
      : endTour(() => window.sessionStorage, "teams");
}

const subscribe = () => () => {};

/** The last steps, in the team that was just created. */
export function OpenTeamTour({ hasPeople }: { hasPeople: boolean }) {
  const left = useSyncExternalStore(
    subscribe,
    () => tourLeft(() => window.sessionStorage, "teams"),
    () => false,
  );
  const [over, setOver] = useState(false);
  const steps = useMemo(
    () => (left && !over ? openTeamSteps(hasPeople) : null),
    [left, over, hasPeople],
  );
  useTour(steps, {
    onEnd: () => {
      endTour(() => window.sessionStorage, "teams");
      setOver(true);
    },
  });
  return null;
}
