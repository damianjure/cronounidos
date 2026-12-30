"use client";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { markTourSeen, tourSeen, type TourName } from "@/lib/meeting-tour";

const subscribe = () => () => {};

/** «¿Te muestro…?»: once per device, until it is answered either way. */
export function TourOffer({
  tour,
  title,
  onAnswer,
}: {
  tour: TourName;
  title: string;
  onAnswer: (start: boolean) => void;
}) {
  const [answered, setAnswered] = useState(false);
  const seen = useSyncExternalStore(
    subscribe,
    () => tourSeen(() => window.localStorage, tour),
    () => true,
  );
  if (seen || answered) return null;
  const answer = (start: boolean) => {
    markTourSeen(() => window.localStorage, tour);
    setAnswered(true);
    onAnswer(start);
  };
  return (
    <section className="panel tour-offer" aria-labelledby={`tour-${tour}`}>
      <h2 id={`tour-${tour}`}>{title}</h2>
      <div className="tour-offer-actions">
        <Button type="button" onClick={() => answer(true)}>
          Mostrame
        </Button>
        <Button type="button" variant="outline" onClick={() => answer(false)}>
          Ahora no
        </Button>
      </div>
    </section>
  );
}
