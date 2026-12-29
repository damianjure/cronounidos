"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { parseWorshipView, sharedSongsOf } from "@/lib/worship/view";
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
  // El resultado se guarda junto al bloque al que pertenece: cambiar de bloque
  // o de reunión ya devuelve null sin resetear el estado dentro del efecto, que
  // provoca renders en cascada.
  const [state, setState] = useState<{
    key: string;
    songs: BlockSong[];
  } | null>(null);
  const key = blockId && meetingId ? `${meetingId}:${blockId}` : null;
  const songs = state !== null && state.key === key ? state.songs : null;
  useEffect(() => {
    if (!blockId || !meetingId) return;
    const mine = `${meetingId}:${blockId}`;
    let alive = true;
    void (async () => {
      try {
        const client = browserClient();
        const found = await client.rpc("get_worship_view", {
          p_meeting: meetingId,
        });
        const view = found.error ? null : parseWorshipView(found.data);
        if (!view || !alive) return;
        const shared = sharedSongsOf(view, blockId);
        const leadIds = [...new Set(shared.flatMap((s) => s.leadIds))];
        let people: PersonRow[] = [];
        if (leadIds.length) {
          const named = await client
            .from("people")
            .select("id,first_name,last_name")
            .in("id", leadIds);
          if (!named.error && named.data) people = named.data as PersonRow[];
        }
        // Solo la copia compartida reemplaza la lectura vieja: si no, null.
        const mapped = sharedWorshipSongs(view, blockId, people);
        if (alive && mapped) setState({ key: mine, songs: mapped });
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
