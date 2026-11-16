"use server";

import { isConfirmed } from "@/lib/confirmed";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { editorContext } from "@/lib/editor/server";
import { designTokens } from "@/lib/design-tokens";
import {
  blockSchema,
  fieldDefinition,
  snapshotSchema,
} from "@/lib/editor/model";
import {
  blockTemplateDefinition,
  templateBlocks,
} from "@/lib/editor/templates";

const nameSchema = z.string().trim().min(2).max(120);
const fieldSchema = z
  .array(fieldDefinition)
  .max(50)
  .superRefine((fields, ctx) => {
    if (new Set(fields.map((field) => field.key)).size !== fields.length)
      ctx.addIssue({ code: "custom", message: "Campos repetidos." });
  });
const idSchema = z.uuid();
const versionSchema = z.coerce.number().int().positive();

function done(key: string) {
  revalidatePath("/cronograma/catalogos");
  redirect(`/cronograma/catalogos?${key}=1`);
}

export async function saveBlockType(form: FormData) {
  const a = await editorContext();
  const id = String(form.get("id") || "");
  const name = nameSchema.safeParse(form.get("name"));
  let parsedFields: unknown;
  try {
    parsedFields = JSON.parse(String(form.get("fields") || "[]"));
  } catch {
    redirect("/cronograma/catalogos?error=campos");
  }
  const fields = fieldSchema.safeParse(parsedFields);
  if (!name.success || !fields.success)
    redirect("/cronograma/catalogos?error=campos");
  if (id) {
    const idResult = idSchema.safeParse(id);
    const version = versionSchema.safeParse(form.get("version"));
    if (!idResult.success || !version.success)
      redirect("/cronograma/catalogos?error=datos");
    const { data, error } = await a.client
      .from("block_types")
      .update({
        name: name.data,
        field_schema_json: fields.data,
        version: version.data + 1,
      })
      .eq("org_id", a.orgId)
      .eq("id", idResult.data)
      .eq("version", version.data)
      .select("id")
      .maybeSingle();
    if (error || !data) redirect("/cronograma/catalogos?error=conflicto");
  } else {
    const { error } = await a.client.from("block_types").insert({
      org_id: a.orgId,
      name: name.data,
      field_schema_json: fields.data,
    });
    if (error) redirect("/cronograma/catalogos?error=guardar");
  }
  done("tipo");
}

export async function deleteBlockType(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  if (!isConfirmed(form)) redirect("/cronograma/catalogos?error=confirmar");
  const a = await editorContext();
  const { data, error } = await a.client
    .from("block_types")
    .delete()
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  // 0 rows (already gone, or RLS filtered it) is not a saved change.
  if (error) redirect("/cronograma/catalogos?error=uso");
  if (!data) redirect("/cronograma/catalogos?error=conflicto");
  done("tipo");
}

export async function saveTemplate(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("meetingId"));
  const name = nameSchema.safeParse(form.get("name"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!id.success || !name.success || !version.success)
    redirect("/cronograma/catalogos?error=datos");
  const { data, error } = await a.client.rpc("get_editor_snapshot", {
    p_meeting: id.data,
  });
  if (error || !data) redirect("/cronograma/catalogos?error=reunion");
  const snapshot = snapshotSchema.safeParse(data);
  if (!snapshot.success) redirect("/cronograma/catalogos?error=reunion");
  if (snapshot.data.version !== version.data)
    redirect("/cronograma/catalogos?error=conflicto");
  const { data: requiredPositions, error: positionsError } = await a.client.rpc(
    "template_position_definition",
    { p_meeting: id.data, p_version: snapshot.data.version },
  );
  if (positionsError) redirect("/cronograma/catalogos?error=conflicto");
  const { error: insertError } = await a.client
    .from("meeting_templates")
    .insert({
      org_id: a.orgId,
      name: name.data,
      definition_json: {
        blocks: templateBlocks(snapshot.data),
        requiredPositions,
      },
    });
  if (insertError) redirect("/cronograma/catalogos?error=guardar");
  done("plantilla");
}

export async function renameTemplate(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const name = nameSchema.safeParse(form.get("name"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!id.success || !name.success || !version.success)
    redirect("/cronograma/catalogos?error=datos");
  const { data, error } = await a.client
    .from("meeting_templates")
    .update({ name: name.data, definition_version: version.data + 1 })
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .eq("definition_version", version.data)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/cronograma/catalogos?error=conflicto");
  done("plantilla");
}

export async function replaceTemplateDefinition(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const meetingId = idSchema.safeParse(form.get("meetingId"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!id.success || !meetingId.success || !version.success)
    redirect("/cronograma/catalogos?error=datos");
  const { data: source, error: sourceError } = await a.client.rpc(
    "get_editor_snapshot",
    { p_meeting: meetingId.data },
  );
  const snapshot = snapshotSchema.safeParse(source);
  if (sourceError || !snapshot.success)
    redirect("/cronograma/catalogos?error=reunion");
  const { data: requiredPositions, error: positionsError } = await a.client.rpc(
    "template_position_definition",
    { p_meeting: meetingId.data, p_version: snapshot.data.version },
  );
  if (positionsError) redirect("/cronograma/catalogos?error=conflicto");
  const { data, error } = await a.client
    .from("meeting_templates")
    .update({
      definition_json: {
        blocks: templateBlocks(snapshot.data),
        requiredPositions,
      },
      definition_version: version.data + 1,
    })
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .eq("definition_version", version.data)
    .select("id")
    .maybeSingle();
  if (error || !data) redirect("/cronograma/catalogos?error=conflicto");
  done("plantilla");
}

export async function deleteTemplate(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  if (!isConfirmed(form)) redirect("/cronograma/catalogos?error=confirmar");
  const a = await editorContext();
  const { data, error } = await a.client
    .from("meeting_templates")
    .delete()
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  // 0 rows (already gone, or RLS filtered it) is not a saved change.
  if (error) redirect("/cronograma/catalogos?error=uso");
  if (!data) redirect("/cronograma/catalogos?error=conflicto");
  done("plantilla");
}

export async function applyTemplateSelected(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const version = versionSchema.safeParse(form.get("version"));
  const confirmed = form.get("confirm") === "yes";
  const rawTargets = form.getAll("targets");
  if (
    !id.success ||
    !version.success ||
    !confirmed ||
    rawTargets.length < 1 ||
    rawTargets.length > 20
  )
    redirect("/cronograma/catalogos?error=datos");
  const targets = rawTargets.map((raw) => {
    const [meetingId, rawVersion] = String(raw).split(":");
    const meeting = idSchema.safeParse(meetingId);
    const revision = versionSchema.safeParse(rawVersion);
    if (!meeting.success || !revision.success) return null;
    return { id: meeting.data, version: revision.data };
  });
  if (
    targets.some((target) => !target) ||
    new Set(targets.map((target) => target?.id)).size !== targets.length
  )
    redirect("/cronograma/catalogos?error=datos");
  const { error } = await a.client.rpc("apply_template_selected", {
    p_template: id.data,
    p_template_version: version.data,
    p_targets: targets,
  });
  if (error) {
    const conflict = /conflict|draft|closed/i.test(error.message);
    redirect(
      `/cronograma/catalogos?error=${conflict ? "conflicto" : "guardar"}`,
    );
  }
  revalidatePath("/cronograma");
  revalidatePath("/");
  done("plantilla");
}

// E19 T3: a block with its parts as a reusable template. Applying one copies it
// into the draft; editing the copy never touches the stored template.
export async function saveBlockTemplate(input: {
  name: string;
  block: unknown;
}): Promise<{ ok: boolean; message: string }> {
  // CRONO-5: a lost session is a message, not a generic error.
  const a = await editorContext().catch(() => null);
  if (!a) return { ok: false, message: "Volvé a ingresar para guardar." };
  const name = nameSchema.safeParse(input.name);
  const block = blockSchema.safeParse(input.block);
  if (!name.success || !block.success)
    return { ok: false, message: "Revisá el nombre y la actividad." };
  const { error } = await a.client.rpc("save_block_template", {
    p_org: a.orgId,
    p_name: name.data,
    p_definition: blockTemplateDefinition(block.data),
  });
  if (error)
    return {
      ok: false,
      message: "No se pudo guardar la plantilla de bloque. Reintentá.",
    };
  revalidatePath("/cronograma");
  return { ok: true, message: "Plantilla de bloque guardada." };
}

export async function deleteBlockTemplate(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  if (!isConfirmed(form)) redirect("/cronograma/catalogos?error=confirmar");
  const a = await editorContext();
  const { error } = await a.client.rpc("delete_block_template", {
    p_id: id.data,
  });
  if (error) redirect("/cronograma/catalogos?error=guardar");
  done("plantilla");
}

// E19 T9: meeting types (S8). `meeting_types` is written under the same
// planning permission as the other catalogs (RLS: `plan`), so no migration.
// The stored color is a required legacy column the screens do not show: the
// neutral token mirror is used instead of asking for a color.
export async function saveMeetingType(form: FormData) {
  const a = await editorContext();
  const id = String(form.get("id") || "");
  const name = z.string().trim().min(2).max(80).safeParse(form.get("name"));
  if (!name.success || (id && !idSchema.safeParse(id).success))
    redirect("/cronograma/catalogos?error=datos");
  const query = a.client.from("meeting_types");
  const { error } = id
    ? await query.update({ name: name.data }).eq("org_id", a.orgId).eq("id", id)
    : await query.insert({
        org_id: a.orgId,
        name: name.data,
        color: designTokens.background.light,
      });
  if (error) redirect("/cronograma/catalogos?error=guardar");
  revalidatePath("/cronograma/nueva");
  revalidatePath("/cronograma/catalogos");
  redirect("/cronograma/catalogos?tipoReunion=1");
}

export async function deleteMeetingType(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  if (!isConfirmed(form)) redirect("/cronograma/catalogos?error=confirmar");
  const a = await editorContext();
  const { data, error } = await a.client
    .from("meeting_types")
    .delete()
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  // 0 rows (already gone, or RLS filtered it) is not a saved change.
  if (error) redirect("/cronograma/catalogos?error=uso");
  if (!data) redirect("/cronograma/catalogos?error=conflicto");
  revalidatePath("/cronograma/nueva");
  redirect("/cronograma/catalogos?tipoReunion=1");
}

// E19 T5: habitual bases.
export async function saveMeetingBase(form: FormData) {
  const a = await editorContext();
  const id = String(form.get("id") || "");
  const team = String(form.get("teamId") || "");
  const name = z.string().trim().min(1).max(120).safeParse(form.get("name"));
  const weekdays = z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .safeParse(form.getAll("weekday"));
  const start = z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .safeParse(form.get("start"));
  if (
    !name.success ||
    !weekdays.success ||
    !start.success ||
    (id && !idSchema.safeParse(id).success) ||
    (team && !idSchema.safeParse(team).success)
  )
    redirect("/cronograma/catalogos?error=datos");
  const { error } = await a.client.rpc("save_meeting_base", {
    p_org: a.orgId,
    p_id: id || null,
    p_team: team || null,
    p_name: name.data,
    p_weekdays: weekdays.data,
    p_start: start.data,
  });
  if (error)
    redirect(
      `/cronograma/catalogos?error=${error.message.includes("Forbidden") ? "permiso" : "guardar"}`,
    );
  revalidatePath("/cronograma/catalogos");
  redirect("/cronograma/catalogos?base=1");
}

export async function setMeetingBaseArchived(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  const { error } = await a.client.rpc("set_meeting_base_archived", {
    p_id: id.data,
    p_archived: form.get("archived") === "yes",
  });
  if (error) redirect("/cronograma/catalogos?error=permiso");
  revalidatePath("/cronograma/catalogos");
  redirect("/cronograma/catalogos?base=1");
}

// E19 T7: rename a whole series with the confirmed count; archive instead of delete.
export async function renameSeries(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const name = z.string().trim().min(1).max(120).safeParse(form.get("name"));
  const count = z.coerce.number().int().min(0).safeParse(form.get("count"));
  if (!id.success || !name.success || !count.success)
    redirect("/cronograma/catalogos?error=datos");
  const { error } = await a.client.rpc("rename_series", {
    p_series: id.data,
    p_name: name.data,
    p_expected_count: count.data,
  });
  if (error) {
    const why = error.message.includes("private meetings")
      ? "serieprivada"
      : error.message.includes("Series changed")
        ? "conflicto"
        : error.message.includes("name taken")
          ? "seriedup"
          : "guardar";
    redirect(`/cronograma/catalogos?error=${why}`);
  }
  revalidatePath("/cronograma/catalogos");
  redirect("/cronograma/catalogos?serie=1");
}

export async function setSeriesArchived(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  const { error } = await a.client.rpc("set_series_archived", {
    p_series: id.data,
    p_archived: form.get("archived") === "yes",
  });
  if (error) redirect("/cronograma/catalogos?error=permiso");
  revalidatePath("/cronograma/catalogos");
  redirect("/cronograma/catalogos?serie=1");
}
