"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
// Animate only the arrival, never delay navigation, remount forms or fade old data out.
export function RouteArrival() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const content = document.getElementById("contenido");
    const animation = content?.animate?.([{ opacity: 0.82 }, { opacity: 1 }], {
      duration: 160,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    });
    return () => animation?.cancel();
  }, [path]);
  return null;
}
