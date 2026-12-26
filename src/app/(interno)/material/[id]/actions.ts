"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { addBlockLink, type AccessClient } from "@/lib/music/block-link";
import { errorMessage, rpcErrorCode } from "@/lib/music/errors";

const base = z.object({ meetingId: z.uuid(), blockKey: z.uuid() });
const back = (id: string, flag: "ok" | "error", value: string) =>
  redirect(`/material/${id}?${flag}=${value}`);

async function run(
  form: FormData,
  extra: z.ZodRawShape,
  call: (
    client: AccessClient,
    input: Record<string, string>,
  ) => PromiseLike<{ error: { message: string } | null }>,
  ok: string,
  // Answer a refusal to the form (see KeepForm), so what was typed stays.
  keep = false,
) {
  const parsed = base.extend(extra).safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const id = z.uuid().safeParse(form.get("meetingId"));
    if (id.success && keep) return { message: errorMessage("datos") };
    return id.success
      ? back(id.data, "error", "datos")
      : redirect("/repertorio");
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const data = Object.fromEntries(
    Object.entries(parsed.data).map(([k, v]) => [k, String(v)]),
  );
  const { error } = await call(access.client, data);
  if (error && keep) return { message: errorMessage(rpcErrorCode(error)) };
  if (error) return back(data.meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/material/${data.meetingId}`);
  return back(data.meetingId, "ok", ok);
}

export async function markPrepared(form: FormData) {
  await run(
    form,
    { contentVersion: z.string().regex(/^[0-9a-f]{32}$/) },
    (c, i) =>
      c.rpc("mark_material_prepared", {
        p_meeting: i.meetingId,
        p_block: i.blockKey,
        p_expected_content: i.contentVersion,
      }),
    "preparado",
  );
}

export async function addNote(form: FormData) {
  return run(
    form,
    {
      title: z.string().trim().min(1).max(120),
      lyrics: z.string().trim().min(1).max(20000),
    },
    (c, i) =>
      c.rpc("add_material_note", {
        p_meeting: i.meetingId,
        p_block: i.blockKey,
        p_title: i.title,
        p_lyrics: i.lyrics,
      }),
    "nota",
    true,
  );
}

export async function addLink(form: FormData) {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const r = await addBlockLink(access.client, form);
  if (!r.meetingId) return redirect("/repertorio");
  // Answered to the form (see KeepForm), so what was typed stays.
  if (r.error) return { message: errorMessage(r.error) };
  revalidatePath(`/material/${r.meetingId}`);
  return back(r.meetingId, "ok", "enlace");
}

// Same permission as addLink: remove_block_link lets the area that added the
// link (and Producción) take it away, and refuses a closed meeting.
export async function removeLink(form: FormData) {
  const parsed = z
    .object({ meetingId: z.uuid(), linkId: z.uuid() })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const id = z.uuid().safeParse(form.get("meetingId"));
    return id.success
      ? back(id.data, "error", "datos")
      : redirect("/repertorio");
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("remove_block_link", {
    p_link: parsed.data.linkId,
  });
  if (error) return back(parsed.data.meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/material/${parsed.data.meetingId}`);
  return back(parsed.data.meetingId, "ok", "enlace-quitado");
}

// «Revisé la letra» o «Actualicé en ProPresenter» (esta última también da por
// revisada la corrección). No existe «no requiere actualización».
export async function markLyricsReviewed(form: FormData) {
  const parsed = z
    .object({
      meetingId: z.uuid(),
      songId: z.uuid(),
      via: z.enum(["reviewed", "propresenter"]),
      // Checkbox «también en las otras reuniones»: llega como «on» solo si está tildada.
      all: z.literal("on").optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const id = z.uuid().safeParse(form.get("meetingId"));
    return id.success
      ? back(id.data, "error", "datos")
      : redirect("/repertorio");
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  // «En todas» marca la canción en cada reunión abierta donde está pendiente; la
  // base aplica el mismo permiso y deja afuera las reuniones cerradas.
  const { error } = parsed.data.all
    ? await access.client.rpc("mark_lyrics_reviewed_everywhere", {
        p_song: parsed.data.songId,
        p_via: parsed.data.via,
      })
    : await access.client.rpc("mark_lyrics_reviewed", {
        p_meeting: parsed.data.meetingId,
        p_song: parsed.data.songId,
        p_via: parsed.data.via,
      });
  if (error) return back(parsed.data.meetingId, "error", rpcErrorCode(error));
  revalidatePath(`/material/${parsed.data.meetingId}`);
  return back(
    parsed.data.meetingId,
    "ok",
    parsed.data.all
      ? "letra-todas"
      : parsed.data.via === "propresenter"
        ? "letra-propresenter"
        : "letra-revisada",
  );
}
