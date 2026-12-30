"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { dropSetlistSong } from "@/app/(interno)/repertorio/[id]/actions";

/**
 * «＋» adds with one tap, so its notice says where the song went and takes it
 * out again. The version is the one read with the page: if somebody changed the
 * meeting since, nothing is removed.
 */
export function SongAddedToast({
  songId,
  meetingId,
  meetingTitle,
  version,
}: {
  songId: string;
  meetingId: string;
  meetingTitle: string;
  version: number;
}) {
  const message = `Agregada a «${meetingTitle}»`;
  const description = "Quedó en la primera actividad de música.";
  useEffect(() => {
    const undo = async () => {
      const result = await dropSetlistSong({
        meetingId,
        songId,
        expectedVersion: version,
      }).catch(() => null);
      if (result?.ok) toast.success(`Se quitó de «${meetingTitle}»`);
      else
        toast.error("No se pudo deshacer", {
          description: "Abrí la reunión y quitala del setlist.",
        });
    };
    toast.success(message, {
      // One id: a second song replaces the notice; «Deshacer» is for the last.
      id: "song-added",
      description,
      action: { label: "Deshacer", onClick: () => void undo() },
    });
  }, [message, songId, meetingId, meetingTitle, version]);
  return (
    <span
      hidden
      data-flash-toast={message}
      data-flash-detail={description}
      data-flash-undo="Deshacer"
    />
  );
}
