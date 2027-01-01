"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { playlistUrl } from "@/lib/media-links";
import { addBlockLink } from "@/lib/music/block-link";
import { isSongKey } from "@/lib/chords";
import { errorMessage, rpcErrorCode } from "@/lib/music/errors";
import { staysOnError, staysOnSave } from "@/lib/stay-form";
import { isConfirmed } from "@/lib/confirmed";
import { MAX_LYRICS } from "@/lib/music/lyrics";
import {
  addItem,
  moveItem,
  removeItem,
  repertoireView,
  setItemKey,
  setItemPart,
  toSaveItems,
  type RepertoireEntry,
} from "@/lib/music/repertoire";
import {
  MAX_DAY_TEAM,
  MAX_LEAD_VOICES,
  MAX_WORSHIP_NOTE,
} from "@/lib/music/worship";

const ids = z.object({ meetingId: z.uuid() });
const back = (id: string, flag: "ok" | "error", value: string) =>
  redirect(`/repertorio/${id}?${flag}=${value}`);

/** The song's sheet has several forms: a refusal, or a save with something
 *  typed in another one, answers in the sheet instead of leaving it. */
const refuse = (form: FormData, id: string, code: string) =>
  staysOnError(form)
    ? { message: errorMessage(code) }
    : back(id, "error", code);
const saved = (form: FormData, id: string, code: string) =>
  staysOnSave(form) ? { message: "" } : back(id, "ok", code);

async function context(form: FormData) {
  const parsed = ids.safeParse({ meetingId: form.get("meetingId") });
  if (!parsed.success) return redirect("/repertorio");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  return { access, meetingId: parsed.data.meetingId };
}

type Approved = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

// The current draft, so each action edits it and saves the whole list again.
async function readDraft(
  access: Approved,
  meetingId: string,
  expectedVersion: unknown,
) {
  const found = await access.client.rpc("get_repertoire", {
    p_meeting: meetingId,
  });
  const view = repertoireView.safeParse(found.data);
  if (found.error || !view.success || view.data.scope !== "music")
    return { error: "permiso" as const };
  const expected = z.coerce
    .number()
    .int()
    .nonnegative()
    .safeParse(expectedVersion ?? undefined);
  if (!expected.success || expected.data !== view.data.version)
    return { error: "conflicto" as const };
  const items: RepertoireEntry[] = view.data.items.map((i) => ({
    songId: i.songId,
    blockKey: i.blockKey,
    key: i.key ?? null,
    partKey: i.partKey ?? undefined,
  }));
  return {
    access,
    meetingId,
    items,
    version: expected.data,
    playlist: view.data.playlist ?? null,
  };
}
type Draft = Exclude<Awaited<ReturnType<typeof readDraft>>, { error: string }>;

async function draft(form: FormData): Promise<Draft> {
  const { access, meetingId } = await context(form);
  const d = await readDraft(access, meetingId, form.get("expectedVersion"));
  return d.error !== undefined ? back(meetingId, "error", d.error) : d;
}

async function save(
  d: Draft,
  items: RepertoireEntry[],
  playlist: string | null,
) {
  const { error } = await d.access.client.rpc("save_repertoire", {
    p_meeting: d.meetingId,
    p_items: toSaveItems(items),
    p_playlist: playlist,
    p_expected_version: d.version,
  });
  return error;
}

async function saveWithVersion(
  d: Draft,
  items: RepertoireEntry[],
): Promise<{ ok: true; version: number } | { ok: false; error: string }> {
  const { data, error } = await d.access.client.rpc(
    "save_repertoire_with_version",
    {
      p_meeting: d.meetingId,
      p_items: toSaveItems(items),
      p_playlist: d.playlist,
      p_expected_version: d.version,
    },
  );
  return !error && typeof data === "number"
    ? { ok: true, version: data }
    : { ok: false, error: rpcErrorCode(error) };
}

async function persist(
  d: Draft,
  items: RepertoireEntry[],
  playlist: string | null,
  okCode: string,
) {
  const error = await save(d, items, playlist);
  if (error) return back(d.meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${d.meetingId}`);
  return back(d.meetingId, "ok", okCode);
}

const addInput = z.object({
  meetingId: z.uuid(),
  blockKey: z.uuid(),
  songId: z.uuid().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  artist: z.string().trim().max(200).optional(),
  tag: z.enum(["choir", "music", "both"]).optional(),
  key: z.string().trim().max(12).optional(),
});
export type AddSongInput = z.input<typeof addInput> & {
  expectedVersion: number;
  lyrics?: string;
};
/** What happened with the lyrics: the song already had them, still has none,
 *  or the typed ones were saved, not needed («kept») or not saved. */
export type AddSongResult =
  | {
      ok: true;
      songId: string;
      version: number;
      lyrics: "has" | "none" | "saved" | "kept" | "failed";
    }
  | { ok: false; error: string };

/**
 * Adds a library song, or creates it (with who added it) when it is new, and
 * answers without leaving the sheet. Repeating it is safe: add_library_song
 * returns the same song, and one already in the setlist only gets its missing
 * lyrics.
 */
export async function addSetlistSong(
  input: AddSongInput,
): Promise<AddSongResult> {
  const p = addInput.safeParse(input);
  if (!p.success || (!p.data.songId && !(p.data.title && p.data.tag)))
    return { ok: false, error: "datos" };
  const lyrics = String(input.lyrics ?? "").trim();
  if (lyrics.length > MAX_LYRICS) return { ok: false, error: "letra" };
  const access = await requireAccess();
  if (access.state !== "approved") return { ok: false, error: "permiso" };
  const path = `/repertorio/${p.data.meetingId}`;
  const d = await readDraft(access, p.data.meetingId, input.expectedVersion);
  if (d.error !== undefined) {
    // Someone else saved: bring the current list, so the next tap can work.
    revalidatePath(path);
    return { ok: false, error: d.error };
  }
  let songId = p.data.songId;
  if (!songId) {
    const created = await access.client.rpc("add_library_song", {
      p_org: access.orgId,
      p_title: p.data.title,
      p_artist: p.data.artist || null,
      p_tag: p.data.tag,
    });
    if (created.error || typeof created.data !== "string")
      return { ok: false, error: rpcErrorCode(created.error) };
    songId = created.data;
  }
  const inside = d.items.some((x) => x.songId === songId);
  if (inside && !lyrics) return { ok: false, error: "repetida" };
  let version = d.version;
  if (!inside) {
    const saved = await saveWithVersion(
      d,
      addItem(d.items, {
        songId,
        blockKey: p.data.blockKey,
        key: p.data.key || null,
      }),
    );
    if (!saved.ok) {
      revalidatePath(path);
      return {
        ok: false,
        error: p.data.songId ? saved.error : "parcial",
      };
    }
    version = saved.version;
  }
  const after = await access.client.rpc("get_repertoire", {
    p_meeting: d.meetingId,
  });
  const view = repertoireView.safeParse(after.data);
  const music =
    view.success && view.data.scope === "music" ? view.data : undefined;
  const added = music?.items.find((i) => i.songId === songId);
  const had = Boolean(added?.lyrics?.trim());
  if (inside && had) return { ok: false, error: "repetida" };
  let state: Extract<AddSongResult, { ok: true }>["lyrics"] = had
    ? lyrics
      ? "kept"
      : "has"
    : "none";
  // A title that already existed keeps its lyrics: save_song_lyrics replaces
  // the text everywhere. Without having read them, nothing is written.
  if (lyrics && !had) {
    const saved =
      added &&
      !(
        await access.client.rpc("save_song_lyrics", {
          p_org: access.orgId,
          p_song: songId,
          p_lyrics: lyrics,
        })
      ).error;
    state = saved ? "saved" : "failed";
  }
  revalidatePath(path);
  return { ok: true, songId, version, lyrics: state };
}

/** «Quitar» beside a song just added in the sheet: nothing else hangs from it
 *  yet, so it does not ask. The setlist's own «Quitar canción» still does. */
export async function dropSetlistSong(input: {
  meetingId: string;
  expectedVersion: number;
  songId: string;
}): Promise<{ ok: true; version: number } | { ok: false; error: string }> {
  const p = z
    .object({ meetingId: z.uuid(), songId: z.uuid() })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "datos" };
  const access = await requireAccess();
  if (access.state !== "approved") return { ok: false, error: "permiso" };
  const d = await readDraft(access, p.data.meetingId, input.expectedVersion);
  const result =
    d.error !== undefined
      ? { ok: false as const, error: d.error }
      : await saveWithVersion(d, removeItem(d.items, p.data.songId));
  revalidatePath(`/repertorio/${p.data.meetingId}`);
  return result;
}

export type LibraryHit = {
  id: string;
  title: string;
  artist: string | null;
  area_tag: "choir" | "music" | "both";
};
/** The library songs that match, or null when they could not be read. */
export async function searchSetlistSongs(
  query: string,
): Promise<LibraryHit[] | null> {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const { data, error } = await access.client.rpc("suggest_library_songs", {
    p_org: access.orgId,
    p_query: String(query).trim().slice(0, 200),
  });
  return error ? null : ((data ?? []) as LibraryHit[]);
}

export async function removeSong(form: FormData) {
  // T1: quitar una canción no se puede deshacer; sin el sí del diálogo no corre.
  const target = ids.safeParse({ meetingId: form.get("meetingId") });
  if (!target.success) return redirect("/repertorio");
  if (!isConfirmed(form))
    return back(target.data.meetingId, "error", "confirmar");
  const d = await draft(form);
  const songId = z.uuid().safeParse(form.get("songId"));
  if (!songId.success) return back(d.meetingId, "error", "datos");
  return persist(d, removeItem(d.items, songId.data), d.playlist, "quitada");
}

export async function moveSong(form: FormData) {
  const d = await draft(form);
  const p = z
    .object({ songId: z.uuid(), dir: z.enum(["up", "down"]) })
    .safeParse({ songId: form.get("songId"), dir: form.get("dir") });
  if (!p.success) return back(d.meetingId, "error", "datos");
  return persist(
    d,
    moveItem(d.items, p.data.songId, p.data.dir),
    d.playlist,
    "movida",
  );
}

const keyInput = z.object({ songId: z.uuid(), key: z.string().trim().max(12) });
// 7.4 · La reunión elige solo el tono (DECISIONS 25/11/2026): el cifrado se
// guarda en la canción y acá se cambia el tono del de esta reunión, con la
// versión que vio la pantalla, como el resto del repertorio.
// Valida el tono pedido y arma la lista nueva; el error es el código de siempre.
function keyChange(
  d: Draft,
  form: FormData,
): { items: RepertoireEntry[] } | { error: string } {
  const p = keyInput.safeParse({
    songId: form.get("songId"),
    key: form.get("key") ?? "",
  });
  if (!p.success) return { error: "datos" };
  const key = p.data.key || null;
  // One saved before the list existed is not a choice, but it may stay.
  const kept = d.items.some((i) => i.songId === p.data.songId && i.key === key);
  if (key !== null && !isSongKey(key) && !kept) return { error: "tono" };
  return { items: setItemKey(d.items, p.data.songId, key) };
}

export async function saveSongKey(form: FormData) {
  const d = await draft(form);
  const change = keyChange(d, form);
  if ("error" in change) return back(d.meetingId, "error", change.error);
  return persist(d, change.items, d.playlist, "tono");
}

export async function savePlaylist(form: FormData) {
  const d = await draft(form);
  let url: string | null;
  try {
    url = playlistUrl(String(form.get("playlist") ?? ""));
  } catch {
    return back(d.meetingId, "error", "playlist");
  }
  return persist(d, d.items, url, "playlist");
}

const undoEntry = z.object({ entryId: z.uuid() });

// «Deshacer» el último guardado del repertorio (F5.1, variante A): vuelve la lista,
// el orden, los bloques, el tono y la playlist anteriores. La base solo deja
// deshacer el último guardado, lo bloquea con el vivo iniciado y avisa (CU403) si
// alguien guardó otra cosa en el medio.
export async function undoRepertoire(form: FormData) {
  const { access, meetingId } = await context(form);
  const entry = undoEntry.safeParse({ entryId: form.get("entryId") });
  if (!entry.success) return back(meetingId, "error", "datos");
  const { error } = await access.client.rpc("undo_repertoire", {
    p_meeting: meetingId,
    p_entry: entry.data.entryId,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "deshecho");
}

export async function shareRepertoire(form: FormData) {
  const { access, meetingId } = await context(form);
  const { error } = await access.client.rpc("share_repertoire", {
    p_meeting: meetingId,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "compartido");
}

export async function addLink(form: FormData) {
  const { access, meetingId } = await context(form);
  const r = await addBlockLink(access.client, form);
  // Answered to the form (see KeepForm), so what was typed stays.
  if (r.error) return { message: errorMessage(r.error) };
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "enlace");
}

export async function removeLink(form: FormData) {
  const { access, meetingId } = await context(form);
  const id = z.uuid().safeParse(form.get("linkId"));
  if (!id.success) return back(meetingId, "error", "datos");
  const { error } = await access.client.rpc("remove_block_link", {
    p_link: id.data,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "enlace-quitado");
}

const privateInput = z.object({
  songId: z.uuid(),
  notes: z.string().max(5000),
});
// The internal note is per song (not per meeting) and Música-only. Chords are
// edited in the song itself, with the key they are written in.
export async function saveSongPrivate(form: FormData) {
  const { access, meetingId } = await context(form);
  const p = privateInput.safeParse({
    songId: form.get("songId"),
    notes: form.get("notes") ?? "",
  });
  if (!p.success) return refuse(form, meetingId, "datos");
  const { error } = await access.client.rpc("save_song_note", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_notes: p.data.notes.trim() || null,
  });
  if (error) return refuse(form, meetingId, rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return saved(form, meetingId, "privado");
}

// Alabanza (S4) · la carga en Música tiene un orden: el equipo del día con quién
// lidera (opcional), las canciones en orden (las de siempre), las voces de cada
// canción y el resumen de salida. Estas tres acciones son las únicas escrituras
// nuevas y ninguna agrega permisos: las funciones de la base exigen lo mismo que
// el resto del repertorio (Responsable de Música, Colabora o Admin).
export async function saveWorshipTeam(form: FormData) {
  const { access, meetingId } = await context(form);
  const people = form
    .getAll("person")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const parsed = z.array(z.uuid()).max(MAX_DAY_TEAM).safeParse(people);
  if (!parsed.success) return back(meetingId, "error", "equipo");
  const raw = String(form.get("leader") ?? "").trim();
  const leader = raw ? z.uuid().safeParse(raw) : null;
  if (leader && !leader.success) return back(meetingId, "error", "lider");
  const { error } = await access.client.rpc("save_worship_day_team", {
    p_meeting: meetingId,
    p_people: parsed.data,
    p_leader: leader?.data ?? null,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  // Sin nadie elegido también es una respuesta: el paso es opcional.
  return back(meetingId, "ok", parsed.data.length ? "equipo" : "equipo-vacio");
}

// De una a tres, sin repetir: la cuarta se rechaza acá y en la base.
function voicesFrom(form: FormData) {
  const voices = [
    ...new Set(
      form
        .getAll("voice")
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  ];
  return z.array(z.uuid()).max(MAX_LEAD_VOICES).safeParse(voices);
}

async function writeVoices(
  client: Awaited<ReturnType<typeof context>>["access"]["client"],
  meetingId: string,
  songId: string,
  people: string[],
) {
  const { error } = await client.rpc("save_song_lead_voices", {
    p_meeting: meetingId,
    p_song: songId,
    p_people: people,
  });
  return error;
}

export async function saveSongVoices(form: FormData) {
  const { access, meetingId } = await context(form);
  const songId = z.uuid().safeParse(form.get("songId"));
  if (!songId.success) return back(meetingId, "error", "datos");
  const parsed = voicesFrom(form);
  if (!parsed.success) return back(meetingId, "error", "voces");
  const error = await writeVoices(
    access.client,
    meetingId,
    songId.data,
    parsed.data,
  );
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "voces");
}

// Un solo «Guardar» para el tono, la parte y las voces de una canción: valida todo antes
// de escribir y después usa los mismos pasos de siempre, en orden: el tono con
// la versión que vio la pantalla (solo si cambió) y las voces. Si la base
// rechaza algo, vuelve con el mismo mensaje que daría cada guardado por separado.
export async function saveSongToneVoices(form: FormData) {
  const d = await draft(form);
  const change = keyChange(d, form);
  if ("error" in change) return refuse(form, d.meetingId, change.error);
  const voices = voicesFrom(form);
  if (!voices.success) return refuse(form, d.meetingId, "voces");
  const songId = z.uuid().parse(form.get("songId"));
  // «En qué parte se toca» is only asked when the activity has parts.
  const part = form.has("part") ? String(form.get("part")) || null : undefined;
  if (part && !z.uuid().safeParse(part).success)
    return refuse(form, d.meetingId, "datos");
  const items =
    part === undefined ? change.items : setItemPart(change.items, songId, part);
  const at = (list: RepertoireEntry[]) => {
    const item = list.find((i) => i.songId === songId);
    return `${item?.key ?? ""}|${item?.partKey ?? ""}`;
  };
  if (at(d.items) !== at(items)) {
    const error = await save(d, items, d.playlist);
    if (error) return refuse(form, d.meetingId, rpcErrorCode(error));
  }
  const error = await writeVoices(
    d.access.client,
    d.meetingId,
    songId,
    voices.data,
  );
  if (error) return refuse(form, d.meetingId, rpcErrorCode(error));
  revalidatePath(`/repertorio/${d.meetingId}`);
  return saved(form, d.meetingId, "tono-voces");
}

const groupSong = z.object({
  title: z.string().trim().min(1).max(120),
  lyrics: z.string().trim().max(20000),
});
// «Grupos y especiales»: adds the song, or completes the one already there. The
// lyrics may be missing. The database decides who may, and refuses to write over
// what somebody else changed since this person opened the screen.
export async function saveGroupSong(form: FormData) {
  const { access, meetingId } = await context(form);
  const p = groupSong.safeParse({
    title: form.get("title") ?? "",
    lyrics: form.get("lyrics") ?? "",
  });
  const target = z
    .uuid()
    .safeParse(form.get(form.has("noteId") ? "noteId" : "blockKey"));
  if (!p.success || !target.success) return { message: errorMessage("datos") };
  const text = { p_title: p.data.title, p_lyrics: p.data.lyrics };
  const { error } = form.has("noteId")
    ? await access.client.rpc("update_material_note", {
        p_note: target.data,
        ...text,
        p_expected: String(form.get("version") ?? ""),
      })
    : await access.client.rpc("add_material_note", {
        p_meeting: meetingId,
        p_block: target.data,
        ...text,
      });
  if (error) return { message: errorMessage(rpcErrorCode(error)) };
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", p.data.lyrics ? "grupo" : "grupo-sin-letra");
}

export async function saveWorshipNote(form: FormData) {
  const { access, meetingId } = await context(form);
  const note = z
    .string()
    .max(MAX_WORSHIP_NOTE)
    .safeParse(String(form.get("note") ?? "").trim());
  if (!note.success) return back(meetingId, "error", "nota");
  const { error } = await access.client.rpc("save_worship_note", {
    p_meeting: meetingId,
    p_note: note.data || null,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "nota");
}
