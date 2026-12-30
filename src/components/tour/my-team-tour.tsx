"use client";
import { useEffect, useState } from "react";
import { TourOffer } from "@/components/tour/tour-offer";
import { useTour } from "@/components/tour/use-tour";
import { markTourSeen } from "@/lib/meeting-tour";
import { myTeamSteps } from "@/lib/team-tours";

/** «Preparar mi equipo», for the Responsable with a meeting to prepare. */
export function MyTeamTour({ startNow }: { startNow: boolean }) {
  const [going, setGoing] = useState(startNow);
  useEffect(() => {
    if (startNow) markTourSeen(() => window.localStorage, "my-team");
  }, [startNow]);
  useTour(going ? myTeamSteps : null, {
    recount: true,
    onEnd: () => setGoing(false),
  });
  if (startNow) return null;
  return (
    <TourOffer
      tour="my-team"
      title="¿Te muestro cómo se prepara el equipo?"
      onAnswer={setGoing}
    />
  );
}
