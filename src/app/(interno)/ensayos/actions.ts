"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { rehearsalError } from "@/lib/rehearsal";

// V2 · etapa 5: ensayos de equipo. Toda regla vive en las funciones de la base;
// acá solo se valida la forma y se vuelve a la pantalla con un aviso.
const uuid = z.uuid();
async function client() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  return access.client;
}
function back(id: string, key: "error" | "ok", value: string): never {
  revalidatePath(`/ensayos/${id}`);
  return redirect(`/ensayos/${id}?${key}=${encodeURIComponent(value)}`);
}
const createForm = z.object({
  team: uuid,
  title: z.string().trim().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
});
export async function createRehearsal(data: FormData) {
  const parsed = createForm.safeParse({
    team: data.get("team"),
    title: data.get("title"),
    date: data.get("date"),
    time: data.get("time"),
  });
  if (!parsed.success) return redirect("/ensayos/nuevo?error=datos");
  const c = await client();
  const { data: created, error } = await c.rpc("create_team_rehearsal", {
    p_team: parsed.data.team,
    p_metadata: {
      title: parsed.data.title,
      date: parsed.data.date,
      startLocalTime: parsed.data.time,
      timezone: "America/Argentina/Buenos_Aires",
    },
  });
  const id = z.object({ id: uuid }).safeParse(created);
  if (error || !id.success)
    return redirect(
      `/ensayos/nuevo?error=${error?.message.includes("Forbidden") ? "permiso" : "guardar"}`,
    );
  revalidatePath("/ensayos");
  return redirect(`/ensayos/${id.data.id}?ok=creado`);
}
const inviteForm = z.object({ meeting: uuid, team: uuid });
export async function inviteTeam(data: FormData) {
  const p = inviteForm.safeParse({
    meeting: data.get("meeting"),
    team: data.get("team"),
  });
  if (!p.success) return redirect("/ensayos");
  const { error } = await (
    await client()
  ).rpc("invite_team_to_rehearsal", {
    p_meeting: p.data.meeting,
    p_team: p.data.team,
  });
  return back(
    p.data.meeting,
    error ? "error" : "ok",
    error ? rehearsalError(error.message) : "Invitación enviada.",
  );
}
const invitationForm = z.object({ meeting: uuid, invitation: uuid });
export async function cancelInvitation(data: FormData) {
  const p = invitationForm.safeParse({
    meeting: data.get("meeting"),
    invitation: data.get("invitation"),
  });
  if (!p.success) return redirect("/ensayos");
  const { error } = await (
    await client()
  ).rpc("cancel_rehearsal_invitation", { p_invitation: p.data.invitation });
  return back(
    p.data.meeting,
    error ? "error" : "ok",
    error ? rehearsalError(error.message) : "Invitación cancelada.",
  );
}
/** E18 T11: retira a un equipo que ya aceptó (pide confirmar en la pantalla). */
export async function withdrawTeam(data: FormData) {
  const p = invitationForm.safeParse({
    meeting: data.get("meeting"),
    invitation: data.get("invitation"),
  });
  if (!p.success) return redirect("/ensayos");
  if (data.get("confirm") !== "yes")
    return back(p.data.meeting, "error", "Confirmá el retiro para continuar.");
  const { error } = await (
    await client()
  ).rpc("withdraw_rehearsal_team", { p_invitation: p.data.invitation });
  return back(
    p.data.meeting,
    error ? "error" : "ok",
    error ? rehearsalError(error.message) : "Equipo retirado.",
  );
}
const respondForm = z.object({
  invitation: uuid,
  accept: z.enum(["si", "no"]),
});
export async function respondInvitation(data: FormData) {
  const p = respondForm.safeParse({
    invitation: data.get("invitation"),
    accept: data.get("accept"),
  });
  if (!p.success) return redirect("/inicio");
  const { error } = await (
    await client()
  ).rpc("respond_rehearsal_invitation", {
    p_invitation: p.data.invitation,
    p_accept: p.data.accept === "si",
  });
  revalidatePath("/inicio");
  return redirect(
    `/inicio?ensayo=${error ? "error" : p.data.accept === "si" ? "aceptado" : "rechazado"}`,
  );
}
const blockForm = z.object({
  meeting: uuid,
  name: z.string().trim().min(1).max(120),
  minutes: z.coerce.number().int().min(1).max(600),
});
async function mutate(
  meeting: string,
  change: (
    blocks: ReturnType<typeof emptyBlock>[],
  ) => ReturnType<typeof emptyBlock>[],
  publish: boolean,
) {
  const c = await client();
  const read = await c.rpc("get_rehearsal_snapshot", { p_meeting: meeting });
  const snap = snapshotSchema.safeParse(read.data);
  if (read.error || !snap.success)
    return back(meeting, "error", rehearsalError(read.error?.message ?? ""));
  const { error } = await c.rpc(
    publish ? "publish_rehearsal_snapshot" : "save_rehearsal_snapshot",
    {
      p_meeting: meeting,
      p_expected_version: snap.data.version,
      p_metadata: snap.data.metadata,
      p_blocks: change(snap.data.blocks as never),
    },
  );
  return back(
    meeting,
    error ? "error" : "ok",
    error
      ? rehearsalError(error.message)
      : publish
        ? "Ensayo publicado."
        : "Guardado.",
  );
}
export async function addBlock(data: FormData) {
  const p = blockForm.safeParse({
    meeting: data.get("meeting"),
    name: data.get("name"),
    minutes: data.get("minutes"),
  });
  if (!p.success) return redirect("/ensayos");
  return mutate(
    p.data.meeting,
    (blocks) => [
      ...blocks,
      {
        ...emptyBlock(p.data.name),
        durationSeconds: p.data.minutes * 60,
        visibility: "internal" as never,
      },
    ],
    false,
  );
}
const removeForm = z.object({ meeting: uuid, key: z.string().min(1) });
export async function removeBlock(data: FormData) {
  const p = removeForm.safeParse({
    meeting: data.get("meeting"),
    key: data.get("key"),
  });
  if (!p.success) return redirect("/ensayos");
  return mutate(
    p.data.meeting,
    (blocks) => blocks.filter((b) => (b.id ?? b.clientKey) !== p.data.key),
    false,
  );
}
export async function publishRehearsal(data: FormData) {
  const p = z
    .object({ meeting: uuid })
    .safeParse({ meeting: data.get("meeting") });
  if (!p.success) return redirect("/ensayos");
  return mutate(p.data.meeting, (blocks) => blocks, true);
}
