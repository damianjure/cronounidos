"use client";
import { useEffect } from "react";

/**
 * Takes the person to the card their link names, opening the folds around it.
 * The browser looks for it while «Cargando…» is still on screen and does not
 * look again, so a page with a loading state has to do it.
 */
export function revealHash(linked?: RegExp) {
  const { hash } = location;
  if (hash.length < 2 || (linked && !linked.test(hash))) return;
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  for (
    let fold = target.closest("details");
    fold;
    fold = fold.parentElement?.closest("details") ?? null
  )
    fold.open = true;
  target.scrollIntoView();
}

/** `linked` must keep its identity: a constant of the module. */
export function useRevealHash(linked?: RegExp) {
  useEffect(() => {
    const reveal = () => revealHash(linked);
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [linked]);
}

export function RevealHash() {
  useRevealHash();
  return null;
}
