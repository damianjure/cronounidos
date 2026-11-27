"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { parseWorshipView } from "@/lib/worship/view";
import {
  sharedWorshipSongs,
  type BlockSong,
  type PersonRow,
} from "@/lib/live/songs";

// Alabanza (S9) · las canciones de la actividad del día, leídas de la lectura
// acotada (`get_worship_view`) cuando vienen del repertorio compartido de
// Música. Las reuniones que todavía guardan sus canciones en el programa siguen
// leyendo block_songs como hoy (useBlockSongs, S11). Cualquier falla deja la
// tarjeta como está: en medio de la reunión nunca se muestra un error.
export function useWorshipSongs(
  blockId: string | null,
  meetingId: string | null,
) {
  const [songs, setSongs] = useState<BlockSong[] | null>(null);
  useEffect(() => {
    setSongs(null);
    if (!blockId || !meetingId) return;
    let alive = true;
    void (async () => {
      try {
        const client = browserClient();
        const found = await client.rpc("get_worship_view", {
          p_meeting: meetingId,
        });
        const view = found.error ? null : parseWorshipView(found.data);
        if (!view || !alive) return;
        // Solo la copia compartida reemplaza la lectura vieja.
        if (view.source !== "shared" || view.blockId !== blockId) return;
        const leadIds = [...new Set(view.songs.flatMap((s) => s.leadIds))];
        let people: PersonRow[] = [];
        if (leadIds.length) {
          const named = await client
            .from("people")
            .select("id,first_name,last_name")
            .in("id", leadIds);
          if (!named.error && named.data) people = named.data as PersonRow[];
        }
        const mapped = sharedWorshipSongs(view, blockId, people);
        if (alive && mapped) setSongs(mapped);
      } catch {
        // Sin red o bloqueado: la tarjeta sigue con lo que ya tenía.
      }
    })();
    return () => {
      alive = false;
    };
  }, [blockId, meetingId]);
  return songs;
}
