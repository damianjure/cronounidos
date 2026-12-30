"use server";

import { isConfirmed } from "@/lib/confirmed";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
import { editorContext } from "@/lib/editor/server";
import { catalogKind, parseCatalogInput } from "@/lib/editor/catalog-input";
import { parseSongDetails } from "@/lib/music/song-details";
import { parseSongMedia } from "@/lib/music/song-media";
import { rpcErrorCode } from "@/lib/music/errors";
import { whereUsed } from "@/lib/contents/where-used";
import { loadSetlistSongs } from "@/lib/music/setlist-songs";

// Back to the catalog on the type that was being edited. Songs live in
// «Canciones», so they go back there.
function catalogHref(kind: string, result: string) {
  return kind === "songs"
    ? `/recursos?tab=canciones&${result}`
    : `/cronograma/contenidos?tipo=${kind}&${result}`;
}

function done(kind: string) {
  revalidatePath("/cronograma/contenidos");
  revalidatePath("/recursos");
  redirect(catalogHref(kind, kind === "songs" ? "ok=eliminada" : "ok=1"));
}

function catalogSaveFailure(): FormResult {
  return {
    message:
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  };
}

// A series rename can be refused for reasons the person can act on.
function seriesFailure(error: DbErrorLike): FormResult {
  if (isDbError(error, "seriesNameTaken"))
    return { message: "Ya existe otra serie con ese nombre." };
  if (isDbError(error, "seriesHasPrivateMeetings"))
    return { message: "Para cambiar esta serie completa, contactá a Admin." };
  if (isDbError(error, "seriesChanged"))
    return {
      message: "La serie cambió. Recargá la página y reintentá.",
    };
  return catalogSaveFailure();
}

export async function setSeriesArchived(form: FormData) {
  const a = await editorContext();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) redirect(catalogHref("series", "error=datos"));
  const { error } = await a.client.rpc("set_series_archived", {
    p_series: id.data,
    p_archived: form.get("archived") === "yes",
  });
  if (error) redirect(catalogHref("series", "error=permiso"));
  done("series");
}

// The preacher is not a column of messages: it lives in message_preachers and
// is written by set_message_preacher (who plans may name it; only Administración
// and Responsable de Programa change «oculto», sent only when the form had the box).
const preacherInput = z.object({
  person: z.union([z.uuid(), z.literal("")]),
  hiddenControl: z.string().optional(),
  hidden: z.string().optional(),
});
async function savePreacher(
  client: Awaited<ReturnType<typeof editorContext>>["client"],
  messageId: string,
  form: FormData,
): Promise<boolean> {
  // A form without the select (the person may not see a hidden name) never
  // clears or changes the preacher.
  const named = form.has("preacherPersonId");
  const p = preacherInput.safeParse({
    person: form.get("preacherPersonId") ?? "",
    hiddenControl: form.get("preacherHiddenControl") ?? undefined,
    hidden: form.get("preacherHidden") ?? undefined,
  });
  if (!p.success) return false;
  if (!named && !p.data.hiddenControl) return true;
  const { error } = await client.rpc("set_message_preacher", {
    p_message: messageId,
    p_person: named ? p.data.person || null : null,
    p_hidden: p.data.hiddenControl ? p.data.hidden === "on" : null,
    p_clear: named && p.data.person === "",
  });
  return !error;
}

export async function saveCatalogItem(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const kind = catalogKind.safeParse(form.get("kind"));
  if (!kind.success)
    return { message: "Datos inválidos. Volvé a abrir el formulario." };
  let values;
  try {
    values = parseCatalogInput(kind.data, form);
  } catch (error) {
    return {
      message: "Revisá los campos indicados.",
      fieldErrors:
        error instanceof z.ZodError
          ? fieldErrors(error.issues, {
              title: {
                name: "title",
                message: "Ingresá un título de hasta 200 caracteres.",
              },
              artist: {
                name: "artist",
                message: "Revisá el artista (hasta 12000 caracteres).",
              },
              description: {
                name: "description",
                message: "Revisá la descripción (hasta 12000 caracteres).",
              },
              spotify_url: {
                name: "spotifyUrl",
                message:
                  "Pegá un enlace a una canción de Spotify, no a una playlist.",
              },
              youtube_url: {
                name: "youtubeUrl",
                message: "Pegá un enlace a un video de YouTube.",
              },
              bpm: {
                name: "bpm",
                message: "Ingresá un BPM entre 20 y 300, o dejalo vacío.",
              },
              lyrics_url: {
                name: "lyricsUrl",
                message: "Pegá un enlace que empiece con https://",
              },
              url: {
                name: "url",
                message: "Pegá un enlace que empiece con https://",
              },
              series_id: {
                name: "seriesId",
                message: "Volvé a seleccionar la serie.",
              },
              slides_url: {
                name: "slidesUrl",
                message: "Pegá un enlace que empiece con https://",
              },
              note: {
                name: "note",
                message: "La nota admite hasta 500 caracteres.",
              },
              resource_type: {
                name: "resourceType",
                message: "Elegí un tipo de recurso válido.",
              },
            })
          : undefined,
    };
  }
  // CRONO-5: a lost session is a message in the form, not a generic error.
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    return {
      message:
        error instanceof Error
          ? error.message
          : "Tu sesión venció. Ingresá de nuevo para editar.",
    };
  }
  const id = String(form.get("id") || "");
  // A message hands its id back, so the editor can attach it to an activity.
  let savedId: string | undefined;
  if (id) {
    const validId = z.uuid().safeParse(id);
    if (!validId.success)
      return { message: "Registro inválido. Volvé a abrir el formulario." };
    if (kind.data === "series") {
      // CRONO-7: the count comes from the form (what the person saw), never
      // re-read here, so "Series changed" can actually fire.
      const expected = z.coerce
        .number()
        .int()
        .nonnegative()
        .safeParse(form.get("expectedCount"));
      if (!expected.success || form.get("expectedCount") === null)
        return { message: "Volvé a abrir la serie y reintentá." };
      const { error } = await a.client.rpc("rename_series", {
        p_series: validId.data,
        p_name: (values as { title: string }).title,
        p_expected_count: expected.data,
      });
      if (error) return seriesFailure(error);
    } else if (kind.data === "resources") {
      const resource = values as {
        title: string;
        url: string;
        resource_type: string;
        note: string | null;
      };
      const { error } = await a.client.rpc("update_unlinked_url_resource", {
        p_note: resource.note,
        p_resource: validId.data,
        p_title: resource.title,
        p_url: resource.url,
        p_resource_type: resource.resource_type,
      });
      if (error) return catalogSaveFailure();
    } else {
      const { data, error } = await a.client
        .from(kind.data)
        .update(values)
        .eq("org_id", a.orgId)
        .eq("id", validId.data)
        .select("id")
        .maybeSingle();
      if (error || !data) return catalogSaveFailure();
      if (
        kind.data === "messages" &&
        !(await savePreacher(a.client, validId.data, form))
      )
        return catalogSaveFailure();
      if (kind.data === "messages") savedId = validId.data;
    }
  } else {
    const row = { ...values, org_id: a.orgId };
    if (kind.data === "series") {
      // find_or_create_series returns the existing series for a repeated name,
      // which would read as «Catálogo actualizado» with nothing added.
      const wanted = (values as { title: string }).title.trim().toLowerCase();
      const { data: existing, error: lookupError } = await a.client
        .from("series")
        .select("id,title")
        .eq("org_id", a.orgId);
      if (lookupError) return catalogSaveFailure();
      if (
        (existing ?? []).some(
          (row) => String(row.title).trim().toLowerCase() === wanted,
        )
      )
        return { message: "Ya existe una serie con ese nombre." };
      const { error } = await a.client.rpc("find_or_create_series", {
        p_org: a.orgId,
        p_name: (values as { title: string }).title,
      });
      if (error) return catalogSaveFailure();
    } else if (kind.data === "messages") {
      const { data, error } = await a.client
        .from("messages")
        .insert(row)
        .select("id")
        .single();
      if (error || !data) return catalogSaveFailure();
      // The message is stored; only the preacher failed. Hand the id back so
      // saving again updates it instead of inserting a duplicate.
      if (!(await savePreacher(a.client, data.id, form)))
        return {
          message:
            "Se guardó el mensaje, pero no el predicador. Revisalo y guardá de nuevo.",
          savedId: data.id,
        };
      savedId = data.id;
    } else {
      const { error } = await a.client.from(kind.data).insert(row);
      if (error) return catalogSaveFailure();
    }
  }
  revalidatePath("/cronograma/contenidos");
  revalidatePath("/canciones");
  revalidatePath("/recursos");
  return { ok: true, message: "Catálogo actualizado.", savedId };
}

// Música edits BPM and the Spotify/YouTube links of a song, nothing else. The
// database function checks «Música Responsable o Colabora» (or Admin).
export async function saveSongMedia(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  let values;
  try {
    values = parseSongMedia(form);
  } catch (error) {
    if (!(error instanceof z.ZodError))
      return { message: "Revisá los campos indicados." };
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(error.issues, {
        id: { name: "bpm", message: "Volvé a abrir la canción." },
        bpm: {
          name: "bpm",
          message: "Ingresá un BPM entre 20 y 300, o dejalo vacío.",
        },
        spotify: {
          name: "spotifyUrl",
          message:
            "Pegá un enlace a una canción de Spotify, no a una playlist.",
        },
        youtube: {
          name: "youtubeUrl",
          message: "Pegá un enlace a un video de YouTube.",
        },
      }),
    };
  }
  // Loaded here: this action does not need editor permission, and the module
  // is server-only.
  const { requireAccess } = await import("@/lib/auth");
  const a = await requireAccess();
  if (a.state !== "approved")
    return { message: "Tu sesión venció. Ingresá de nuevo para editar." };
  const { error } = await a.client.rpc("update_song_media", {
    p_song: values.id,
    p_bpm: values.bpm,
    p_spotify: values.spotify,
    p_youtube: values.youtube,
  });
  if (error)
    return {
      message:
        rpcErrorCode(error) === "permiso"
          ? "No tenés permiso para editar esta canción."
          : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  revalidatePath("/recursos");
  revalidatePath("/canciones");
  return { ok: true, message: "Datos guardados." };
}

// Whoever loads songs (Música, Multimedia) fixes the title and artist; the
// database function checks that and the duplicate rule.
export async function saveSongDetails(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  let values;
  try {
    values = parseSongDetails(form);
  } catch (error) {
    if (!(error instanceof z.ZodError))
      return { message: "Revisá los campos indicados." };
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(error.issues, {
        id: { name: "title", message: "Volvé a abrir la canción." },
        title: {
          name: "title",
          message: "Escribí el título, de hasta 200 caracteres.",
        },
        artist: {
          name: "artist",
          message: "El artista puede tener hasta 200 caracteres.",
        },
      }),
    };
  }
  const { requireAccess } = await import("@/lib/auth");
  const a = await requireAccess();
  if (a.state !== "approved")
    return { message: "Tu sesión venció. Ingresá de nuevo para editar." };
  const { error } = await a.client.rpc("update_song_details", {
    p_song: values.id,
    p_title: values.title,
    p_artist: values.artist,
  });
  if (error) {
    if (isDbError(error, "duplicateSong"))
      return {
        message: "Ya hay una canción con ese título y artista.",
        fieldErrors: { title: "Ya hay una canción con ese título y artista." },
      };
    return {
      message:
        rpcErrorCode(error) === "permiso"
          ? "No tenés permiso para editar esta canción."
          : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  }
  const tag = z
    .enum(["music", "choir", "both"])
    .safeParse(form.get("tag") ?? undefined);
  if (tag.success) {
    const saved = await a.client.rpc("update_song_tag", {
      p_song: values.id,
      p_tag: tag.data,
    });
    if (saved.error) {
      // El título y el artista ya quedaron: que la lista lo muestre.
      revalidatePath("/recursos");
      return {
        message: "Se guardaron el título y el artista, no la etiqueta.",
      };
    }
  }
  revalidatePath("/recursos");
  revalidatePath("/canciones");
  return { ok: true, message: "Datos guardados." };
}

// «En uso»: says where, when the lookup answers; otherwise the plain notice.
async function refuseInUse(
  {
    client,
    orgId,
  }: Pick<Awaited<ReturnType<typeof editorContext>>, "client" | "orgId">,
  kind: z.infer<typeof catalogKind>,
  id: string,
): Promise<never> {
  const where = await whereUsed(
    {
      from: (table) => client.from(table),
      setlistMeetings: async () =>
        ((await loadSetlistSongs(client, orgId, { songs: [id] })) ?? []).map(
          (row) => ({
            id: row.meeting_id,
            title: row.title,
            date: row.meeting_date,
          }),
        ),
    },
    kind,
    id,
  ).catch(() => null);
  return redirect(
    catalogHref(
      kind,
      where ? `error=uso&donde=${encodeURIComponent(where)}` : "error=uso",
    ),
  );
}

async function songAccessContext() {
  // Loaded here: the module is server-only (same as the media action above).
  const { requireAccess } = await import("@/lib/auth");
  const a = await requireAccess();
  if (a.state !== "approved") redirect(catalogHref("songs", "error=permiso"));
  return a;
}

export async function deleteCatalogItem(form: FormData) {
  const kind = catalogKind.safeParse(form.get("kind"));
  const id = z.uuid().safeParse(form.get("id"));
  if (!kind.success || !id.success)
    redirect("/cronograma/contenidos?error=datos");
  if (!isConfirmed(form)) redirect(catalogHref(kind.data, "error=confirmar"));
  // Songs are removed by the Música Responsable and Admin, who need not edit
  // meetings: the gate is the songs delete rule, checked below.
  const a =
    kind.data === "songs" ? await songAccessContext() : await editorContext();
  if (kind.data === "series") {
    const { error } = await a.client.rpc("delete_empty_series", {
      p_series: id.data,
    });
    if (error) await refuseInUse(a, kind.data, id.data);
  } else if (kind.data === "resources") {
    const { error } = await a.client.rpc("delete_unlinked_url_resource", {
      p_resource: id.data,
    });
    if (error) await refuseInUse(a, kind.data, id.data);
  } else {
    if (kind.data === "songs") {
      // Same rule as the songs delete policy: only the Música Responsable and
      // Admin. Without this a refused delete looked like «en uso».
      const { data: allowed } = await a.client.rpc("can_delete_song", {
        p_org: a.orgId,
      });
      if (allowed !== true) redirect(catalogHref(kind.data, "error=permiso"));
    }
    const { data, error } = await a.client
      .from(kind.data)
      .delete()
      .eq("org_id", a.orgId)
      .eq("id", id.data)
      .select("id")
      .maybeSingle();
    if (error || !data) await refuseInUse(a, kind.data, id.data);
  }
  done(kind.data);
}
