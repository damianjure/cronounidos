"use client";
import { createContext, useContext, type ReactNode } from "react";
import { useWide } from "@/components/meeting/meeting-desk";
import { useDeskRead } from "@/components/use-desk-read";
import { shortDateLabel } from "@/lib/date-label";

const Played = createContext<Record<string, string> | null>(null);

/** When each listed song was last used: asked once, and only on a computer. */
export function SongsPlayed({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const read = useDeskRead<Record<string, string>>(
    useWide() && ids.length
      ? `/api/canciones/usadas?ids=${ids.join(",")}`
      : null,
  );
  return (
    <Played.Provider value={read === "failed" ? null : read}>
      {children}
    </Played.Provider>
  );
}

/** Only a song with a use says it; the song's own card says «nunca usada». */
export function SongPlayed({ id }: { id: string }) {
  const played = useContext(Played)?.[id];
  if (!played) return null;
  return (
    <span className="song-played">
      {" · usada "}
      {shortDateLabel(played)}
    </span>
  );
}
