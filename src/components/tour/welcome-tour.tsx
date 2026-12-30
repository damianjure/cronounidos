"use client";
import { startTransition, useState } from "react";
import { acknowledgeWelcome } from "@/app/(interno)/inicio/actions";
import { OfferCard } from "@/components/tour/tour-offer";
import { useTour } from "@/components/tour/use-tour";
import type { MenuRole } from "@/lib/nav";
import { welcomeSteps } from "@/lib/welcome-tour";

/**
 * The welcome of Inicio: three things of the menu. It is answered once per
 * account. Inicio keeps it mounted without an offer: answering reads the page
 * again, and the tour has to go on.
 */
export function WelcomeTour({
  role,
  offer,
  startNow,
}: {
  role: MenuRole;
  /** «Entrás como…»; null once it was answered. */
  offer: string | null;
  startNow: boolean;
}) {
  const [going, setGoing] = useState(startNow);
  const [answered, setAnswered] = useState(startNow);
  useTour(going ? (welcomeSteps[role] ?? null) : null, {
    // A tap on the lit option would leave Inicio halfway through.
    lookOnly: true,
    onEnd: () => setGoing(false),
  });
  if (!offer || answered || !welcomeSteps[role]) return null;
  return (
    <OfferCard
      title="¿Te muestro lo principal?"
      detail={offer}
      onAnswer={(start) => {
        setAnswered(true);
        setGoing(start);
        startTransition(() => acknowledgeWelcome());
      }}
    />
  );
}
