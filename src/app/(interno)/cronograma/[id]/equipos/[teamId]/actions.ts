"use server";

import { justifyIfGiven } from "@/lib/justify-unavailable";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { safeUrl } from "@/lib/editor/model";
import { openMoment } from "@/lib/open-moment";
import { returnsToPersonas } from "@/lib/staffing/return-to";

// The team page, or «Personas» when the form came from there (the destination
// is built from the validated ids, never from the form).
// `open` keeps the moment that was being edited unfolded on the way back.
async function teamPage(form: FormData, meeting: string, team: string) {
  return (await returnsToPersonas(form, meeting))
    ? { path: `/cronograma/${meeting}/personas`, open: "" }
    : {
        path: `/cronograma/${meeting}/equipos/${team}`,
        open: openMoment(form),
      };
}

export async function editTeamResponsible(form: FormData) {
  const parsed = z
    .object({
      meetingId: z.uuid(),
      teamId: z.uuid(),
      blockId: z.uuid(),
      version: z.coerce.number().int().positive(),
      action: z.enum(["add", "remove"]),
      personId: z.uuid().nullable(),
      roleId: z.uuid().nullable(),
      assignmentId: z.uuid().nullable(),
    })
    .safeParse({
      meetingId: form.get("meetingId"),
      teamId: form.get("teamId"),
      blockId: form.get("blockId"),
      version: form.get("version"),
      action: form.get("action"),
      personId: form.get("personId") || null,
      roleId: form.get("roleId") || null,
      assignmentId: form.get("assignmentId") || null,
    });
  if (!parsed.success) redirect("/cronograma?error=datos");
  const value = parsed.data;
  const { path, open } = await teamPage(form, value.meetingId, value.teamId);
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/pendiente");
  // Optional reason to add someone who marked the meeting day as unavailable.
  if (value.action === "add" && value.personId) {
    const rejected = await justifyIfGiven(
      a.client,
      value.meetingId,
      value.personId,
      form.get("unavailableReason"),
    );
    if (rejected)
      redirect(
        `${path}?error=${isDbError(rejected, "invalidReason") ? "motivo" : "guardar"}${open}`,
      );
  }
  const { error } = await a.client.rpc("edit_team_block_responsible", {
    p_meeting: value.meetingId,
    p_team: value.teamId,
    p_block: value.blockId,
    p_expected_version: value.version,
    p_action: value.action,
    p_person: value.personId,
    p_role: value.roleId,
    p_assignment: value.assignmentId,
  });
  if (error)
    redirect(
      `${path}?error=${isDbError(error, "versionConflict") ? "conflicto" : isDbError(error, "personUnavailable") ? "disponibilidad" : "guardar"}${open}`,
    );
  revalidatePath(path);
  revalidatePath("/cronograma");
  redirect(`${path}?ok=responsables${open}`);
}

type TeamBlockIds = {
  meeting: string;
  team: string;
  block: string;
  version: number;
};
// Tail shared by the team-block actions: access, one RPC, conflict/generic
// error mapping, revalidation and the success redirect.
async function callTeamBlockRpc(
  form: FormData,
  rpc: string,
  ids: TeamBlockIds,
  args: Record<string, unknown>,
  ok: string,
): Promise<never> {
  const { path, open } = await teamPage(form, ids.meeting, ids.team);
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/pendiente");
  const { error } = await a.client.rpc(rpc, {
    p_meeting: ids.meeting,
    p_team: ids.team,
    p_block: ids.block,
    p_expected_version: ids.version,
    ...args,
  });
  if (error)
    redirect(
      `${path}?error=${isDbError(error, "versionConflict") ? "conflicto" : "guardar"}${open}`,
    );
  revalidatePath(path);
  revalidatePath("/cronograma");
  redirect(`${path}?ok=${ok}${open}`);
}

export async function saveTeamNotes(form: FormData) {
  const meeting = z.uuid().safeParse(form.get("meetingId"));
  const team = z.uuid().safeParse(form.get("teamId"));
  const block = z.uuid().safeParse(form.get("blockId"));
  const version = z.coerce
    .number()
    .int()
    .positive()
    .safeParse(form.get("version"));
  const notes = z.string().max(12000).safeParse(form.get("notes"));
  if (
    !meeting.success ||
    !team.success ||
    !block.success ||
    !version.success ||
    !notes.success
  )
    redirect("/cronograma?error=datos");
  return callTeamBlockRpc(
    form,
    "save_team_block_notes",
    {
      meeting: meeting.data,
      team: team.data,
      block: block.data,
      version: version.data,
    },
    {
      p_notes: notes.data,
    },
    "1",
  );
}

export async function saveTeamFields(form: FormData) {
  const meeting = z.uuid().safeParse(form.get("meetingId"));
  const team = z.uuid().safeParse(form.get("teamId"));
  const block = z.uuid().safeParse(form.get("blockId"));
  const version = z.coerce
    .number()
    .int()
    .positive()
    .safeParse(form.get("version"));
  const raw = form.get("values");
  let decoded: unknown;
  try {
    decoded =
      typeof raw === "string" && raw.length <= 16384 ? JSON.parse(raw) : null;
  } catch {
    decoded = null;
  }
  const values = z
    .record(
      z.string(),
      z.union([
        z.string().max(12000),
        z.number().finite(),
        z.boolean(),
        z.null(),
      ]),
    )
    .safeParse(decoded);
  if (
    !meeting.success ||
    !team.success ||
    !block.success ||
    !version.success ||
    !values.success
  )
    redirect("/cronograma?error=datos");
  return callTeamBlockRpc(
    form,
    "save_team_block_fields",
    {
      meeting: meeting.data,
      team: team.data,
      block: block.data,
      version: version.data,
    },
    {
      p_values: values.data,
    },
    "campos",
  );
}

export async function addTeamLink(form: FormData) {
  const meeting = z.uuid().safeParse(form.get("meetingId"));
  const team = z.uuid().safeParse(form.get("teamId"));
  const block = z.uuid().safeParse(form.get("blockId"));
  const version = z.coerce
    .number()
    .int()
    .positive()
    .safeParse(form.get("version"));
  const title = z.string().trim().min(1).max(200).safeParse(form.get("title"));
  const url = safeUrl.safeParse(form.get("url"));
  if (
    !meeting.success ||
    !team.success ||
    !block.success ||
    !version.success ||
    !title.success
  )
    redirect("/cronograma?error=datos");
  if (!url.success) {
    // Say what failed and keep what was typed: back to the same team page.
    const { path, open } = await teamPage(form, meeting.data, team.data);
    const typed = (key: string, max: number) =>
      encodeURIComponent(String(form.get(key) ?? "").slice(0, max));
    redirect(
      `${path}?error=enlace&titulo=${typed("title", 200)}&enlace=${typed("url", 500)}${open}`,
    );
  }
  return callTeamBlockRpc(
    form,
    "add_team_block_url",
    {
      meeting: meeting.data,
      team: team.data,
      block: block.data,
      version: version.data,
    },
    {
      p_title: title.data,
      p_url: url.data,
    },
    "enlace",
  );
}

export async function removeTeamLink(form: FormData) {
  const meeting = z.uuid().safeParse(form.get("meetingId"));
  const team = z.uuid().safeParse(form.get("teamId"));
  const block = z.uuid().safeParse(form.get("blockId"));
  const resource = z.uuid().safeParse(form.get("resourceId"));
  const version = z.coerce
    .number()
    .int()
    .positive()
    .safeParse(form.get("version"));
  if (
    !meeting.success ||
    !team.success ||
    !block.success ||
    !resource.success ||
    !version.success
  )
    redirect("/cronograma?error=datos");
  return callTeamBlockRpc(
    form,
    "remove_team_block_resource",
    {
      meeting: meeting.data,
      team: team.data,
      block: block.data,
      version: version.data,
    },
    {
      p_resource: resource.data,
    },
    "desvinculado",
  );
}
