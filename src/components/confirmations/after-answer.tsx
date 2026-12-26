"use client";
import { useState } from "react";

/**
 * A card that leaves once its answer is saved. Whoever answered from it reads
 * `line` in its place; a later visit, which never had the card, reads nothing
 * (as Inicio, which only says it right after answering).
 */
export function AfterAnswer({
  card,
  line,
}: {
  card: React.ReactNode;
  line: React.ReactNode;
}) {
  const [hadCard] = useState(() => card !== null);
  return card ?? (hadCard ? line : null);
}
