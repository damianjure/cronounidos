"use server";
import { isConfirmed } from "@/lib/confirmed";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { noteErrorCode } from "@/lib/team-notes";

const ids = (form: FormData, name: string) =>
  form.getAll(name).filter((v): v is string => typeof v === "string");

const createInput = z.object({
  body: z.string().trim().min(1).max(2000),
  meetingId: z.union([z.uuid(), z.literal("")]),
  teams: z.array(z.uuid()).min(1).max(6),
  mentions: z.array(z.uuid()).max(50),
});
export async function sendNote(form: FormData) {
  const p = createInput.safeParse({
    body: form.get("body"),
    meetingId: form.get("meetingId") ?? "",
    teams: ids(form, "team"),
    mentions: ids(form, "mention"),
  });
  // A note with no team ticked says so; any other bad field keeps the old text.
  if (!p.success)
    return redirect(
      `/bandeja?tab=enviado&error=${ids(form, "team").length === 0 ? "equipo" : "datos"}`,
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("create_team_note", {
    p_org: access.orgId,
    p_meeting: p.data.meetingId || null,
    p_teams: p.data.teams,
    p_mentions: p.data.mentions,
    p_body: p.data.body,
  });
  if (error)
    return redirect(`/bandeja?tab=enviado&error=${noteErrorCode(error)}`);
  revalidatePath("/bandeja");
  return redirect(`/notas/${data}?ok=enviada`);
}

const replyInput = z.object({
  noteId: z.uuid(),
  body: z.string().trim().min(1).max(500),
});
export async function replyNote(form: FormData) {
  const p = replyInput.safeParse(Object.fromEntries(form));
  if (!p.success) {
    const id = z.uuid().safeParse(form.get("noteId"));
    return redirect(
      id.success ? `/notas/${id.data}?error=datos` : "/bandeja?tab=leer",
    );
  }
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("reply_team_note", {
    p_note: p.data.noteId,
    p_body: p.data.body,
  });
  if (error)
    return redirect(`/notas/${p.data.noteId}?error=${noteErrorCode(error)}`);
  revalidatePath("/bandeja");
  return redirect(`/notas/${p.data.noteId}?ok=respondida`);
}

const idInput = z.object({ noteId: z.uuid() });
export async function deleteNote(form: FormData) {
  const p = idInput.safeParse(Object.fromEntries(form));
  if (!p.success) return redirect("/bandeja?tab=enviado&error=datos");
  if (!isConfirmed(form))
    return redirect("/bandeja?tab=enviado&error=confirmar");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("delete_team_note", {
    p_note: p.data.noteId,
  });
  if (error)
    return redirect(`/bandeja?tab=enviado&error=${noteErrorCode(error)}`);
  revalidatePath("/bandeja");
  return redirect("/bandeja?tab=enviado&ok=eliminada");
}

const stateInput = z.object({
  noteId: z.uuid(),
  change: z.enum(["archive", "unarchive", "unread"]),
  // Where to land afterwards: only the Archivadas folder, never a free address.
  volver: z.literal("archivadas").optional(),
});
export async function changeNoteState(form: FormData) {
  const p = stateInput.safeParse(Object.fromEntries(form));
  if (!p.success) return redirect("/bandeja?tab=leer&error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("set_team_note_state", {
    p_note: p.data.noteId,
    p_read: p.data.change === "unread" ? false : null,
    p_archived:
      p.data.change === "archive"
        ? true
        : p.data.change === "unarchive"
          ? false
          : null,
  });
  if (error) return redirect(`/bandeja?tab=leer&error=${noteErrorCode(error)}`);
  revalidatePath("/bandeja");
  return redirect(
    p.data.volver ? `/bandeja?tab=leer#${p.data.volver}` : "/bandeja?tab=leer",
  );
}
