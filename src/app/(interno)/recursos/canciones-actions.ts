"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isSongKey, MAX_CHORDS } from "@/lib/chords";
import { rpcErrorCode } from "@/lib/music/errors";

const input = z.object({
  songId: z.uuid(),
  chords: z.string().trim().min(1, "cifrado").max(MAX_CHORDS, "cifrado"),
  key: z.string().refine(isSongKey, "tono"),
});

/**
 * 7.4 · Los acordes de una canción se guardan una vez (DECISIONS 25/11/2026),
 * con el tono en que están escritos; cada reunión elige después el suyo. La base
 * es la que decide quién escribe (Música y Administración): acá solo se avisa.
 */
export async function saveSongChords(form: FormData) {
  const p = input.safeParse({
    songId: form.get("songId"),
    chords: form.get("chords"),
    key: form.get("key"),
  });
  if (!p.success)
    return redirect(
      `/canciones?error=${["cifrado", "tono"].includes(p.error.issues[0]?.message ?? "") ? p.error.issues[0]!.message : "datos"}`,
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("save_song_chords", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_chords: p.data.chords,
    p_key: p.data.key,
  });
  if (error) return redirect(`/canciones?error=${rpcErrorCode(error.message)}`);
  revalidatePath("/recursos");
  return redirect(
    `/recursos?tab=canciones&song=${p.data.songId}&ficha=acordes&ok=cifrado`,
  );
}
