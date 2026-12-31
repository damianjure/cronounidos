"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { errorMessage, errorText, rpcErrorCode } from "@/lib/music/errors";
import { recursosHref } from "@/app/(interno)/recursos/tabs";
import { fichaKeep } from "@/components/songs/ficha";
import { MAX_LYRICS } from "@/lib/music/lyrics";
import { findNextMusicMeeting } from "@/lib/music/next-meeting";
import { addItem, repertoireView, toSaveItems } from "@/lib/music/repertoire";
import { argentinaDate } from "@/lib/schedule-list";

const input = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional(),
  tag: z.enum(["choir", "music", "both"]),
});
// Música and Multimedia add to the shared library; add_library_song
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
  // The database answers with the song that was already there instead of adding
  // it twice; only a look before tells one case from the other.
  const before = await access.client.rpc("suggest_library_songs", {
    p_org: access.orgId,
    p_query: [p.data.title, p.data.artist].filter(Boolean).join(" "),
  });
  const known: string[] = Array.isArray(before.data)
    ? before.data.map((song: { id: string }) => song.id)
    : [];
  const { data, error } = await access.client.rpc("add_library_song", {
    p_org: access.orgId,
    p_title: p.data.title,
    p_artist: p.data.artist ?? null,
    p_tag: p.data.tag,
  });
  if (error) return redirect(`/canciones?error=${rpcErrorCode(error)}`);
  revalidatePath("/canciones");
  // Land on the new song's ficha, on Letra, so the lyrics go in right away. The
  // search by title makes sure the song is on the page that opens.
  if (z.uuid().safeParse(data).success)
    return redirect(
      recursosHref("canciones", {
        q: p.data.title,
        song: String(data),
        ficha: "letra",
        ok: known.includes(String(data)) ? "ya-estaba" : "agregada",
      }),
    );
  return redirect("/canciones?ok=agregada");
}

const lyricsInput = z.object({
  songId: z.uuid(),
  lyrics: z.string().trim().min(1).max(MAX_LYRICS),
});
// After saving, «Sin letra» would hide the song that just got its lyrics.
function lyricsKeep(form: FormData) {
  const keep = fichaKeep(form);
  if (keep.letra === "sin") delete keep.letra;
  return keep;
}
// Only Música and Multimedia save lyrics: the database function enforces it and
// the correction reaches every meeting that uses the song. A refusal answers
// with its text, so the sheet stays open with what was typed.
export async function saveSongLyrics(form: FormData) {
  const p = lyricsInput.safeParse({
    songId: form.get("songId"),
    lyrics: form.get("lyrics"),
  });
  if (!p.success) return { message: errorText.letra };
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("save_song_lyrics", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_lyrics: p.data.lyrics,
  });
  if (error) return { message: errorMessage(rpcErrorCode(error)) };
  revalidatePath("/canciones");
  // From the setlist («Revisar y compartir») it goes back to that setlist.
  const meeting = z.uuid().safeParse(form.get("meetingId"));
  if (meeting.success) {
    const setlist = `/repertorio/${meeting.data}`;
    revalidatePath(setlist);
    return redirect(
      `${setlist}?ok=letra#resumen-alabanza`,
      RedirectType.replace,
    );
  }
  return redirect(
    recursosHref("canciones", {
      ...lyricsKeep(form),
      song: p.data.songId,
      ficha: "letra",
      ok: "letra",
    }),
    RedirectType.replace,
  );
}

const undoInput = z.object({ songId: z.uuid(), entryId: z.uuid() });
// «Deshacer» la última letra (F5.1, variante A). The database only undoes the
// newest entry of the song, refuses anyone who cannot write lyrics, and asks to
// look again (40001) when someone saved another change in between. The undo is a
// change on its own: Multimedia is told and every meeting gets the older text.
export async function undoSongLyrics(form: FormData) {
  const p = undoInput.safeParse({
    songId: form.get("songId"),
    entryId: form.get("entryId"),
  });
  if (!p.success)
    return redirect("/canciones?error=datos", RedirectType.replace);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const keep = lyricsKeep(form);
  const { error } = await access.client.rpc("undo_song_lyrics", {
    p_org: access.orgId,
    p_entry: p.data.entryId,
  });
  if (error)
    return redirect(
      recursosHref("canciones", {
        ...keep,
        song: p.data.songId,
        ficha: "letra",
        error: rpcErrorCode(error),
      }),
      RedirectType.replace,
    );
  revalidatePath("/canciones");
  return redirect(
    recursosHref("canciones", {
      ...keep,
      song: p.data.songId,
      ficha: "letra",
      ok: "letra-deshecha",
    }),
    RedirectType.replace,
  );
}

const nextInput = z.object({ songId: z.uuid() });
// «Agregar a una reunión» (ficha de la canción): la suma al primer bloque de
// música de la próxima reunión que la persona puede editar. La reunión se vuelve
// a buscar acá; del formulario solo sale la canción.
export async function addSongToNextMeeting(form: FormData) {
  const p = nextInput.safeParse({ songId: form.get("songId") });
  if (!p.success)
    return redirect("/canciones?error=datos", RedirectType.replace);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const next = await findNextMusicMeeting(access.client, argentinaDate());
  if (!next)
    return redirect("/canciones?error=sin-reunion", RedirectType.replace);
  if (next.songIds.has(p.data.songId))
    return redirect("/canciones?error=repetida", RedirectType.replace);
  const current = await access.client.rpc("get_repertoire", {
    p_meeting: next.id,
  });
  const view = repertoireView.safeParse(current.data);
  if (current.error || !view.success || view.data.scope !== "music")
    return redirect("/canciones?error=permiso", RedirectType.replace);
  const items = addItem(
    view.data.items.map((i) => ({
      songId: i.songId,
      blockKey: i.blockKey,
      key: i.key ?? null,
      partKey: i.partKey ?? undefined,
    })),
    { songId: p.data.songId, blockKey: next.blockKey, key: null },
  );
  const { error } = await access.client.rpc("save_repertoire", {
    p_meeting: next.id,
    p_items: toSaveItems(items),
    p_playlist: view.data.playlist ?? null,
    p_expected_version: view.data.version,
  });
  if (error)
    return redirect(
      `/canciones?error=${rpcErrorCode(error)}`,
      RedirectType.replace,
    );
  revalidatePath(`/repertorio/${next.id}`);
  // Desde la hoja se vuelve a la canción, no a la lista.
  if (form.get("volver") === "ficha")
    return redirect(
      recursosHref("canciones", {
        ...fichaKeep(form),
        song: p.data.songId,
        ok: "agregada-reunion",
        reunion: next.id,
      }),
      RedirectType.replace,
    );
  const beside = z.uuid().safeParse(form.get("abierta"));
  if (beside.success)
    return redirect(
      recursosHref("canciones", {
        ...fichaKeep(form),
        song: beside.data,
        ok: "agregada-reunion",
        reunion: next.id,
        agregada: p.data.songId,
      }),
      RedirectType.replace,
    );
  return redirect(
    `/canciones?ok=agregada-reunion&reunion=${next.id}&agregada=${p.data.songId}`,
    RedirectType.replace,
  );
}
