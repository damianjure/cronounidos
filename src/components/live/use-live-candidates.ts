"use client";
import { useState } from "react";
import type { LiveCandidate, readLiveCandidates } from "@/lib/live-actions";

export function useLiveCandidates(meetingId: string) {
  // Producción or Admin accounts that can receive control (A25).
  // Two lists, two rules (VIVO-1): who can be substitute is not who can take a
  // hand-over. Each reloads every time its selector opens (never cached for
  // good) and says why when it cannot load.
  const [candidates, setCandidates] = useState<LiveCandidate[]>([]);
  const [substitutes, setSubstitutes] = useState<LiveCandidate[]>([]);
  const [candidateError, setCandidateError] = useState("");
  const loadCandidates = (
    read: typeof readLiveCandidates,
    set: (list: LiveCandidate[]) => void,
  ) =>
    void read(meetingId).then((result) => {
      setCandidateError(result.ok ? "" : result.message);
      if (result.ok) set(result.candidates);
    });
  return {
    candidates,
    substitutes,
    candidateError,
    loadCandidates,
    setCandidates,
    setSubstitutes,
  };
}
