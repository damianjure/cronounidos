"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { rpcErrorCode } from "@/lib/music/errors";
import { MAX_LYRICS } from "@/lib/music/lyrics";

const input = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional(),
  tag: z.enum(["choir", "music", "both"]),
});
// Música Responsable/Colabora add to the shared library; add_library_song
// records who added it and returns the existing song instead of duplicating.
export async function addLibrarySong(form: FormData) {
  const p = input.safeParse({
    title: form.get("title"),
    artist: form.get("artist") || undefined,
    tag: form.get("tag"),
  });
  if (!p.success) return redirect("/canciones?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("add_library_song", {
    p_org: access.orgId,
    p_title: p.data.title,
    p_artist: p.data.artist ?? null,
    p_tag: p.data.tag,
  });
  if (error) return redirect(`/canciones?error=${rpcErrorCode(error.message)}`);
  revalidatePath("/canciones");
  return redirect("/canciones?ok=agregada");
}

const lyricsInput = z.object({
  songId: z.uuid(),
  lyrics: z.string().trim().min(1).max(MAX_LYRICS),
});
// Only music writers can save lyrics: the database function enforces it and
// the correction reaches every meeting that uses the song.
export async function saveSongLyrics(form: FormData) {
  const p = lyricsInput.safeParse({
    songId: form.get("songId"),
    lyrics: form.get("lyrics"),
  });
  if (!p.success) return redirect("/canciones?error=letra");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("save_song_lyrics", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_lyrics: p.data.lyrics,
  });
  if (error) return redirect(`/canciones?error=${rpcErrorCode(error.message)}`);
  revalidatePath("/canciones");
  return redirect("/canciones?ok=letra");
}
