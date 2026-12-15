"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isSongKey, MAX_CHORDS } from "@/lib/chords";
import { rpcErrorCode } from "@/lib/music/errors";
import { fichaHref, fichaKeep } from "@/components/songs/ficha";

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
      RedirectType.replace,
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("save_song_chords", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_chords: p.data.chords,
    p_key: p.data.key,
  });
  if (error)
    return redirect(
      `/canciones?error=${rpcErrorCode(error.message)}`,
      RedirectType.replace,
    );
  revalidatePath("/recursos");
  return redirect(
    fichaHref("acordes", {
      ...fichaKeep(form),
      song: p.data.songId,
      ok: "cifrado",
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
    return redirect(
      back({ error: rpcErrorCode(error.message) }),
      RedirectType.replace,
    );
  revalidatePath("/recursos");
  return redirect(back({ ok: "cifrado-deshecho" }), RedirectType.replace);
}
