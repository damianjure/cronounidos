"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

let refresh: (() => void) | null = null;

/**
 * Coming back to the Bandeja with the phone's back button redraws the copy the
 * browser kept, where what was just opened still says «Sin leer». Read it again.
 */
export default function RefreshOnBack() {
  const router = useRouter();
  useEffect(() => {
    if (!refresh)
      // Kept for the whole visit: it must hear the step back that leads here.
      window.addEventListener("popstate", () => {
        // After the router has handled the step, so the path is the new one.
        setTimeout(() => {
          if (/\/bandeja\/?$/.test(window.location.pathname)) refresh?.();
        }, 0);
      });
    refresh = () => router.refresh();
  }, [router]);
  return null;
}
