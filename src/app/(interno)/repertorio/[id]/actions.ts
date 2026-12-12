"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { playlistUrl } from "@/lib/media-links";
import { addBlockLink } from "@/lib/music/block-link";
import { isSongKey } from "@/lib/chords";
import { rpcErrorCode } from "@/lib/music/errors";
import { isConfirmed } from "@/lib/confirmed";
import {
  addItem,
  moveItem,
  removeItem,
  repertoireView,
  setItemKey,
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

async function context(form: FormData) {
  const parsed = ids.safeParse({ meetingId: form.get("meetingId") });
  if (!parsed.success) return redirect("/repertorio");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  return { access, meetingId: parsed.data.meetingId };
}

// The current draft, so each action edits it and saves the whole list again.
async function draft(form: FormData) {
  const { access, meetingId } = await context(form);
  const found = await access.client.rpc("get_repertoire", {
    p_meeting: meetingId,
  });
  const view = repertoireView.safeParse(found.data);
  if (found.error || !view.success || view.data.scope !== "music")
    return back(meetingId, "error", "permiso");
  const expected = z.coerce
    .number()
    .int()
    .nonnegative()
    .safeParse(form.get("expectedVersion") ?? undefined);
  if (!expected.success || expected.data !== view.data.version)
    return back(meetingId, "error", "conflicto");
  const items: RepertoireEntry[] = view.data.items.map((i) => ({
    songId: i.songId,
    blockKey: i.blockKey,
    key: i.key ?? null,
  }));
  return {
    access,
    meetingId,
    items,
    version: expected.data,
    playlist: view.data.playlist ?? null,
  };
}

async function save(
  d: Awaited<ReturnType<typeof draft>>,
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

async function persist(
  d: Awaited<ReturnType<typeof draft>>,
  items: RepertoireEntry[],
  playlist: string | null,
  okCode: string,
) {
  const error = await save(d, items, playlist);
  if (error) return back(d.meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${d.meetingId}`);
  return back(d.meetingId, "ok", okCode);
}

const addInput = z.object({
  blockKey: z.uuid(),
  songId: z.uuid().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  artist: z.string().trim().max(200).optional(),
  tag: z.enum(["choir", "music", "both"]).optional(),
  key: z.string().trim().max(12).optional(),
});
// Adds a library song, or creates it (with who added it) when it is new.
export async function addSong(form: FormData) {
  const d = await draft(form);
  const p = addInput.safeParse({
    blockKey: form.get("blockKey"),
    songId: form.get("songId") || undefined,
    title: form.get("title") || undefined,
    artist: form.get("artist") || undefined,
    tag: form.get("tag") || undefined,
    key: form.get("key") || undefined,
  });
  if (!p.success || (!p.data.songId && !(p.data.title && p.data.tag)))
    return back(d.meetingId, "error", "datos");
  let songId = p.data.songId;
  let savedNew = false;
  if (!songId) {
    const created = await d.access.client.rpc("add_library_song", {
      p_org: d.access.orgId,
      p_title: p.data.title,
      p_artist: p.data.artist ?? null,
      p_tag: p.data.tag,
    });
    if (created.error || typeof created.data !== "string")
      return back(d.meetingId, "error", rpcErrorCode(created.error?.message));
    songId = created.data;
    savedNew = true;
  }
  if (d.items.some((x) => x.songId === songId))
    return back(d.meetingId, "error", "repetida");
  const error = await save(
    d,
    addItem(d.items, {
      songId,
      blockKey: p.data.blockKey,
      key: p.data.key ?? null,
    }),
    d.playlist,
  );
  if (error) {
    // La canción ya está en la biblioteca: se informa el resultado parcial y
    // «Reintentar agregar» usa esa misma canción, sin crear otra.
    if (savedNew)
      return redirect(
        `/repertorio/${d.meetingId}?error=parcial&song=${songId}&block=${p.data.blockKey}`,
      );
    return back(d.meetingId, "error", rpcErrorCode(error.message));
  }
  revalidatePath(`/repertorio/${d.meetingId}`);
  // Sin letra no se impide agregar: solo se avisa.
  const after = await d.access.client.rpc("get_repertoire", {
    p_meeting: d.meetingId,
  });
  const view = repertoireView.safeParse(after.data);
  const added =
    view.success && view.data.scope === "music"
      ? view.data.items.find((i) => i.songId === songId)
      : undefined;
  const noLyrics = added !== undefined && !(added.lyrics ?? "").trim();
  return back(d.meetingId, "ok", noLyrics ? "agregada-sin-letra" : "agregada");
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
  d: Awaited<ReturnType<typeof draft>>,
  form: FormData,
): { items: RepertoireEntry[] } | { error: string } {
  const p = keyInput.safeParse({
    songId: form.get("songId"),
    key: form.get("key") ?? "",
  });
  if (!p.success) return { error: "datos" };
  const key = p.data.key || null;
  if (key !== null && !isSongKey(key)) return { error: "tono" };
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
// deshacer el último guardado, lo bloquea con el vivo iniciado y avisa (40001) si
// alguien guardó otra cosa en el medio.
export async function undoRepertoire(form: FormData) {
  const { access, meetingId } = await context(form);
  const entry = undoEntry.safeParse({ entryId: form.get("entryId") });
  if (!entry.success) return back(meetingId, "error", "datos");
  const { error } = await access.client.rpc("undo_repertoire", {
    p_meeting: meetingId,
    p_entry: entry.data.entryId,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "deshecho");
}

export async function shareRepertoire(form: FormData) {
  const { access, meetingId } = await context(form);
  const { error } = await access.client.rpc("share_repertoire", {
    p_meeting: meetingId,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "compartido");
}

export async function addLink(form: FormData) {
  const { access, meetingId } = await context(form);
  const r = await addBlockLink(access.client, form);
  if (r.error) return back(meetingId, "error", r.error);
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
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "enlace-quitado");
}

const privateInput = z.object({
  songId: z.uuid(),
  chords: z.string().max(20000),
  notes: z.string().max(5000),
});
// Chords and the internal note are per song (not per meeting) and Música-only.
export async function saveSongPrivate(form: FormData) {
  const { access, meetingId } = await context(form);
  const p = privateInput.safeParse({
    songId: form.get("songId"),
    chords: form.get("chords") ?? "",
    notes: form.get("notes") ?? "",
  });
  if (!p.success) return back(meetingId, "error", "datos");
  const { error } = await access.client.rpc("save_song_private", {
    p_org: access.orgId,
    p_song: p.data.songId,
    p_chords: p.data.chords.trim() || null,
    p_notes: p.data.notes.trim() || null,
  });
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "privado");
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
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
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
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "voces");
}

// Un solo «Guardar» para el tono y las voces de una canción: valida todo antes
// de escribir y después usa los mismos pasos de siempre, en orden: el tono con
// la versión que vio la pantalla (solo si cambió) y las voces. Si la base
// rechaza algo, vuelve con el mismo mensaje que daría cada guardado por separado.
export async function saveSongToneVoices(form: FormData) {
  const d = await draft(form);
  const change = keyChange(d, form);
  if ("error" in change) return back(d.meetingId, "error", change.error);
  const voices = voicesFrom(form);
  if (!voices.success) return back(d.meetingId, "error", "voces");
  const songId = z.uuid().parse(form.get("songId"));
  const before = d.items.find((i) => i.songId === songId)?.key ?? null;
  const after = change.items.find((i) => i.songId === songId)?.key ?? null;
  if (before !== after) {
    const error = await save(d, change.items, d.playlist);
    if (error) return back(d.meetingId, "error", rpcErrorCode(error.message));
  }
  const error = await writeVoices(
    d.access.client,
    d.meetingId,
    songId,
    voices.data,
  );
  if (error) return back(d.meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${d.meetingId}`);
  return back(d.meetingId, "ok", "tono-voces");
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
  if (error) return back(meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/repertorio/${meetingId}`);
  return back(meetingId, "ok", "nota");
}
