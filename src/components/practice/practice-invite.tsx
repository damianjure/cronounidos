"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { practiceSeen } from "@/lib/practice-seen";

const subscribe = () => () => {};

/** First visit only; afterwards the example lives in Reuniones › «⋮». */
export function PracticeInvite() {
  const seen = useSyncExternalStore(
    subscribe,
    () => practiceSeen(window.localStorage),
    () => true,
  );
  if (seen) return null;
  return (
    <Link className="button button-outline practice-invite" href="/practica">
      Probar con una reunión de ejemplo
    </Link>
  );
}
