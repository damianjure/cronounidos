"use client";
import { useEffect, useRef } from "react";
import { syncMyAccount } from "@/app/(interno)/inicio/actions";

/**
 * Claims a pending invitation and makes sure the account has its person once
 * per visit to Inicio, after the page is on screen: never while rendering and
 * never on a prefetch. Only when something changed does the action revalidate
 * Inicio, so the new access or «Primeros pasos» shows. Draws nothing; a
 * failure is silent.
 */
export function AccountSync() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return; // React may run the effect twice in development
    sent.current = true;
    syncMyAccount().catch(() => {
      /* the page stays as it was */
    });
  }, []);
  return null;
}
