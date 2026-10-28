"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { rpcErrorCode } from "@/lib/music/errors";

const base = z.object({ meetingId: z.uuid(), blockKey: z.uuid() });
const back = (id: string, flag: "ok" | "error", value: string) =>
  redirect(`/material/${id}?${flag}=${value}`);

async function run(
  form: FormData,
  extra: z.ZodObject,
  call: (
    client: Awaited<ReturnType<typeof requireAccess>> extends infer A
      ? A extends { client: infer C }
        ? C
        : never
      : never,
    input: Record<string, string>,
  ) => PromiseLike<{ error: { message: string } | null }>,
  ok: string,
) {
  const p = base.extend(extra.shape).safeParse(Object.fromEntries(form));
  if (!p.success) {
    const id = z.uuid().safeParse(form.get("meetingId"));
    return id.success
      ? back(id.data, "error", "datos")
      : redirect("/repertorio");
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const data = p.data as Record<string, string>;
  const { error } = await call(access.client, data);
  if (error) return back(data.meetingId, "error", rpcErrorCode(error.message));
  revalidatePath(`/material/${data.meetingId}`);
  return back(data.meetingId, "ok", ok);
}

export async function markPrepared(form: FormData) {
  return run(
    form,
    z.object({}),
    (c, i) =>
      c.rpc("mark_material_prepared", {
        p_meeting: i.meetingId,
        p_block: i.blockKey,
      }),
    "preparado",
  );
}

export async function addNote(form: FormData) {
  return run(
    form,
    z.object({
      title: z.string().trim().min(1).max(120),
      lyrics: z.string().trim().min(1).max(20000),
    }),
    (c, i) =>
      c.rpc("add_material_note", {
        p_meeting: i.meetingId,
        p_block: i.blockKey,
        p_title: i.title,
        p_lyrics: i.lyrics,
      }),
    "nota",
  );
}

export async function addLink(form: FormData) {
  return run(
    form,
    z.object({
      label: z.string().trim().min(1).max(80),
      url: z.string().trim().min(1).max(2048),
    }),
    (c, i) =>
      c.rpc("add_block_link", {
        p_meeting: i.meetingId,
        p_block: i.blockKey,
        p_label: i.label,
        p_url: i.url,
      }),
    "enlace",
  );
}
