"use client";

import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import {
  lyricsUpdatedText,
  lyricsUpdates,
  type LyricsUpdate,
} from "@/lib/live/lyrics-updated";

// Consulta cada 30 s si se corrigió alguna letra del repertorio mientras la
// reunión está en curso. Solo muestra la señal; no toca el estado del vivo.
export function LyricsUpdatedSignal({
  meetingId,
  active,
}: {
  meetingId: string;
  active: boolean;
}) {
  const [updates, setUpdates] = useState<LyricsUpdate[]>([]);
  useEffect(() => {
    if (!active) return;
    let stop = false;
    const read = async () => {
      try {
        const { data, error } = await browserClient().rpc(
          "live_lyrics_updates",
          { p_meeting: meetingId },
        );
        const parsed = error ? null : lyricsUpdates.safeParse(data);
        if (!stop && parsed?.success) setUpdates(parsed.data);
      } catch {
        // Sin red o sin la función: la señal simplemente no aparece.
      }
    };
    void read();
    const timer = setInterval(read, 30_000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [meetingId, active]);
  const text = lyricsUpdatedText(updates);
  if (!active || !text) return null;
  return (
    <p className="notice" role="status" data-testid="lyrics-updated">
      {text}
    </p>
  );
}
