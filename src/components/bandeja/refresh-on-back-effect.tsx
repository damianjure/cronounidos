"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

let listening = false;
let wentBack = false;

/**
 * Coming back to the Bandeja with the phone's back button redraws the copy the
 * browser kept, where what was just opened still says «Sin leer». Read it again.
 */
export default function RefreshOnBack() {
  const router = useRouter();
  useEffect(() => {
    if (!listening) {
      listening = true;
      // Kept for the whole visit: it must hear the step back that leads here.
      window.addEventListener("popstate", () => {
        wentBack = true;
      });
    }
    if (!wentBack) return;
    wentBack = false;
    router.refresh();
  }, [router]);
  return null;
}
