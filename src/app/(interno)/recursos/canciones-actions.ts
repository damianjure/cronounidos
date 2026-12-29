"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isSongKey, MAX_CHORDS } from "@/lib/chords";
import { errorMessage, errorText, rpcErrorCode } from "@/lib/music/errors";
import { fichaHref, fichaKeep } from "@/components/songs/ficha";
import { parseSongMedia } from "@/lib/music/song-media";

const input = z.object({
  songId: z.uuid(),
  chords: z.string().trim().min(1, "cifrado").max(MAX_CHORDS, "cifrado"),
  key: z.string().refine(isSongKey, "tono"),
});

/**
 * 7.4 · Los acordes de una canción se guardan una vez (DECISIONS 25/11/2026),
 * con el tono en que están escritos; cada reunión elige después el suyo. La base
 * es la que decide quién escribe (Música y Administración): acá solo se avisa,
 * sin cerrar la hoja ni perder lo escrito. El BPM va con el mismo «Guardar»: se
 * escribe si cambió, y solo él cuando la canción no tiene cifrado.
 */
export async function saveSongChords(form: FormData) {
  const bpm = String(form.get("bpm") ?? "").trim();
  const bpmChanged =
    form.has("bpm") && bpm !== String(form.get("bpmBefore") ?? "");
  let media: ReturnType<typeof parseSongMedia> | null = null;
  if (bpmChanged)
    try {
      media = parseSongMedia(form);
    } catch {
      return { message: "Ingresá un BPM entre 20 y 300, o dejalo vacío." };
    }
  const onlyBpm = media !== null && !String(form.get("chords") ?? "").trim();
  const p = input.safeParse({
    songId: form.get("songId"),
    chords: form.get("chords"),
    key: form.get("key"),
  });
  const song = z.uuid().safeParse(form.get("songId"));
  if (!song.success || (!p.success && !onlyBpm)) {
    const field = p.error?.issues[0]?.message ?? "";
    return { message: errorText[field] ?? errorText.datos };
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  if (p.success) {
    const { error } = await access.client.rpc("save_song_chords", {
      p_org: access.orgId,
      p_song: p.data.songId,
      p_chords: p.data.chords,
      p_key: p.data.key,
    });
    if (error) return { message: errorMessage(rpcErrorCode(error)) };
  }
  if (media) {
    const { error } = await access.client.rpc("update_song_media", {
      p_song: song.data,
      p_bpm: media.bpm,
      p_spotify: media.spotify,
      p_youtube: media.youtube,
    });
    if (error)
      return {
        message: p.success
          ? "Se guardó el cifrado, no el BPM. Reintentá."
          : errorMessage(rpcErrorCode(error)),
      };
    revalidatePath("/canciones");
  }
  revalidatePath("/recursos");
  return redirect(
    fichaHref("acordes", {
      ...fichaKeep(form),
      song: song.data,
      ok: p.success ? "cifrado" : "bpm",
    }),
    RedirectType.replace,
  );
}

const undoInput = z.object({ songId: z.uuid(), entryId: z.uuid() });

/**
 * «Deshacer» el último cifrado (F5.1, variante A). Solo la entrada más nueva de la
 * canción; si alguien guardó otra después, la base avisa (40001) y no pisa nada.
 */
export async function undoSongChords(form: FormData) {
  const p = undoInput.safeParse({
    songId: form.get("songId"),
    entryId: form.get("entryId"),
  });
  if (!p.success)
    return redirect("/canciones?error=datos", RedirectType.replace);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const back = (result: Record<string, string>) =>
    fichaHref("acordes", {
      ...fichaKeep(form),
      song: p.data.songId,
      ...result,
    });
  const { error } = await access.client.rpc("undo_song_chords", {
    p_org: access.orgId,
    p_entry: p.data.entryId,
  });
  if (error)
    return redirect(back({ error: rpcErrorCode(error) }), RedirectType.replace);
  revalidatePath("/recursos");
  return redirect(back({ ok: "cifrado-deshecho" }), RedirectType.replace);
}
