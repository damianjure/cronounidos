"use client";
import { useEffect } from "react";
import { sweepOfflineCopy } from "@/lib/offline/sweep";

// Renders nothing; mounted only where the visitor has no session.
export function OfflineSweep() {
  useEffect(() => {
    void sweepOfflineCopy();
  }, []);
  return null;
}
