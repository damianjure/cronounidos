"use client";
import dynamic from "next/dynamic";

// Only in the browser: it has nothing to draw and needs the router mounted.
export const RereadAfterSaveClient = dynamic(
  () => import("./reread-after-save-effect"),
  { ssr: false },
);
