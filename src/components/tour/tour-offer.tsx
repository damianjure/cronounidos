"use client";
import { useId, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { markTourSeen, tourSeen, type TourName } from "@/lib/meeting-tour";

const subscribe = () => () => {};

export function OfferCard({
  title,
  detail,
  onAnswer,
}: {
  title: string;
  detail?: string;
  onAnswer: (start: boolean) => void;
}) {
  const id = useId();
  return (
    <section className="panel tour-offer" aria-labelledby={id}>
      <div>
        <h2 id={id}>{title}</h2>
        {detail && <p className="muted">{detail}</p>}
      </div>
      <div className="tour-offer-actions">
        <Button type="button" onClick={() => onAnswer(true)}>
          Mostrame
        </Button>
        <Button type="button" variant="outline" onClick={() => onAnswer(false)}>
          Ahora no
        </Button>
      </div>
    </section>
  );
}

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
  return <OfferCard title={title} onAnswer={answer} />;
}
