"use client";
import dynamic from "next/dynamic";

// Only in the browser: it has nothing to draw and needs the router mounted.
export const RefreshOnBack = dynamic(() => import("./refresh-on-back-effect"), {
  ssr: false,
});
