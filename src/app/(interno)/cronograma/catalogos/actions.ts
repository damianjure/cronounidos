"use server";

import { isConfirmed } from "@/lib/confirmed";
import { isDbError } from "@/lib/db-errors";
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
import {
  parseActivityLines,
  templateDefinition,
} from "@/lib/editor/template-form";
import { newMeetingHref } from "@/lib/new-meeting";
import {
  meetingBaseDefaults,
  meetingBaseInput,
  meetingBaseProblem,
} from "@/lib/meeting-base-input";
import {
  isRepeatedBase,
  REPEATED_BASE_MESSAGE,
} from "@/lib/repeated-meeting-base";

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

// Answered to the form (see KeepForm), so the panel stays open.
const SHORT_NAME = "Escribí un nombre de al menos 2 letras.";
const BAD_DATA = "Los datos enviados no son válidos.";
const BAD_FIELDS = "Revisá el nombre y los campos del tipo.";
const CHANGED =
  "Otro cambio modificó este registro. Recargá e intentá de nuevo.";
const NOT_SAVED = "No se pudo guardar el cambio.";
// Activity types and block templates live in the second tab.
const ACTIVITY_TAB = "/cronograma/catalogos?vista=tipos";

function done(key: string) {
  revalidatePath("/cronograma/catalogos");
  redirect(`/cronograma/catalogos?${key}=1`);
}

/**
 * No index forbids repeated type names, so the screen does. Keeping a name that
 * is already repeated stays allowed, and a failed read blocks nothing.
 */
async function refuseRepeatedName(
  a: Awaited<ReturnType<typeof editorContext>>,
  table: "meeting_types" | "block_types",
  id: string,
  name: string,
) {
  const { data, error } = await a.client
    .from(table)
    .select("id,name")
    .eq("org_id", a.orgId);
  if (error) return;
  const same = (other: string) =>
    other.trim().toLocaleLowerCase("es") === name.toLocaleLowerCase("es");
  const rows = (data ?? []) as { id: string; name: string }[];
  if (rows.some((row) => row.id === id && same(row.name))) return;
  if (rows.some((row) => row.id !== id && same(row.name)))
    return { message: "Ya hay un tipo con ese nombre. Elegí otro." };
}

export async function saveBlockType(form: FormData) {
  const a = await editorContext();
  const id = String(form.get("id") || "");
  const name = nameSchema.safeParse(form.get("name"));
  let parsedFields: unknown;
  try {
    parsedFields = JSON.parse(String(form.get("fields") || "[]"));
  } catch {
    return { message: BAD_FIELDS };
  }
  const fields = fieldSchema.safeParse(parsedFields);
  if (!name.success) return { message: SHORT_NAME };
  if (!fields.success) return { message: BAD_FIELDS };
  const repeated = await refuseRepeatedName(a, "block_types", id, name.data);
  if (repeated) return repeated;
  if (id) {
    const idResult = idSchema.safeParse(id);
    const version = versionSchema.safeParse(form.get("version"));
    if (!idResult.success || !version.success) return { message: BAD_DATA };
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
    if (error || !data) return { message: CHANGED };
  } else {
    const { error } = await a.client.from("block_types").insert({
      org_id: a.orgId,
      name: name.data,
      field_schema_json: fields.data,
    });
    if (error) return { message: NOT_SAVED };
  }
  done("tipo");
}

export async function deleteBlockType(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?vista=tipos&error=datos");
  if (!isConfirmed(form))
    redirect("/cronograma/catalogos?vista=tipos&error=confirmar");
  const a = await editorContext();
  const { data, error } = await a.client
    .from("block_types")
    .delete()
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  // 0 rows (already gone, or RLS filtered it) is not a saved change.
  if (error) redirect(`${ACTIVITY_TAB}&error=uso`);
  if (!data) redirect(`${ACTIVITY_TAB}&error=conflicto`);
  done("tipo");
}

export async function saveTemplate(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("meetingId"));
  const name = nameSchema.safeParse(form.get("name"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!id.success) redirect("/cronograma/catalogos?error=datos");
  // The editor sends this: stay there.
  const back = `/cronograma/${id.data}`;
  if (!name.success || !version.success) redirect(`${back}?guardada=error`);
  const { data, error } = await a.client.rpc("get_editor_snapshot", {
    p_meeting: id.data,
  });
  if (error || !data) redirect(`${back}?guardada=error`);
  const snapshot = snapshotSchema.safeParse(data);
  if (!snapshot.success) redirect(`${back}?guardada=error`);
  if (snapshot.data.version !== version.data)
    redirect(`${back}?guardada=error`);
  const { data: requiredPositions, error: positionsError } = await a.client.rpc(
    "template_position_definition",
    { p_meeting: id.data, p_version: snapshot.data.version },
  );
  if (positionsError) redirect(`${back}?guardada=error`);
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
  if (insertError) redirect(`${back}?guardada=error`);
  revalidatePath("/cronograma/catalogos");
  redirect(`${back}?guardada=plantilla`);
}

/** A template written in Ajustes; `insert` is gated by the `plan` policy. */
export async function createTemplate(form: FormData) {
  const a = await editorContext();
  const name = nameSchema.safeParse(form.get("name"));
  if (!name.success) return { message: SHORT_NAME };
  const lines = parseActivityLines(
    String(form.get("activities") || "").slice(0, 12000),
  );
  if (!lines.ok) return { message: lines.message };
  const positions = z
    .array(
      z.object({
        teamId: idSchema,
        roleId: idSchema,
        quantity: z.coerce.number().int().min(0).max(20),
      }),
    )
    .max(200)
    .safeParse(
      form.getAll("position").map((value) => {
        const [teamId, roleId, quantity] = String(value).split(":");
        return { teamId, roleId, quantity };
      }),
    );
  if (!positions.success) return { message: BAD_DATA };
  if (!lines.activities.length && !positions.data.some((p) => p.quantity > 0))
    return { message: "Escribí al menos una actividad o un puesto." };
  const [types, roles] = await Promise.all([
    a.client
      .from("block_types")
      .select("id,name,field_schema_json")
      .eq("org_id", a.orgId),
    a.client.from("roles").select("id,team_id").eq("org_id", a.orgId),
  ]);
  if (types.error || roles.error) return { message: NOT_SAVED };
  // A position naming a role of another team or church would make the
  // template unusable.
  const known = new Set((roles.data ?? []).map((r) => `${r.team_id}:${r.id}`));
  if (!positions.data.every((p) => known.has(`${p.teamId}:${p.roleId}`)))
    return { message: BAD_DATA };
  const definition = templateDefinition(
    lines.activities,
    positions.data,
    (types.data ?? []).map((t) => ({
      id: t.id as string,
      name: t.name as string,
      fieldSchema: fieldSchema.catch([]).parse(t.field_schema_json),
    })),
  );
  const { error } = await a.client.from("meeting_templates").insert({
    org_id: a.orgId,
    name: name.data,
    definition_json: definition,
  });
  if (error) return { message: NOT_SAVED };
  revalidatePath("/cronograma/nueva");
  if (form.get("back") === "nueva") {
    revalidatePath("/cronograma/catalogos");
    redirect(
      newMeetingHref(
        String(form.get("date") ?? ""),
        String(form.get("volver") ?? ""),
      ),
    );
  }
  done("plantilla");
}

export async function renameTemplate(form: FormData) {
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const name = nameSchema.safeParse(form.get("name"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!name.success) return { message: SHORT_NAME };
  if (!id.success || !version.success) return { message: BAD_DATA };
  const { data, error } = await a.client
    .from("meeting_templates")
    .update({ name: name.data, definition_version: version.data + 1 })
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .eq("definition_version", version.data)
    .select("id")
    .maybeSingle();
  if (error || !data) return { message: CHANGED };
  done("plantilla");
}

export async function replaceTemplateDefinition(form: FormData) {
  if (!isConfirmed(form)) redirect("/cronograma/catalogos?error=confirmar");
  const a = await editorContext();
  const id = idSchema.safeParse(form.get("id"));
  const meetingId = idSchema.safeParse(form.get("meetingId"));
  const version = versionSchema.safeParse(form.get("version"));
  if (!id.success || !version.success)
    redirect("/cronograma/catalogos?error=datos");
  if (!meetingId.success) redirect("/cronograma/catalogos?error=sin-reunion");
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
  if (!id.success || !version.success) return { message: BAD_DATA };
  if (rawTargets.length < 1) return { message: "Elegí una reunión." };
  if (rawTargets.length > 20) return { message: "Elegí hasta 20 reuniones." };
  if (!confirmed) return { message: "Confirmá el cambio para continuar." };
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
    return { message: BAD_DATA };
  const { error } = await a.client.rpc("apply_template_selected", {
    p_template: id.data,
    p_template_version: version.data,
    p_targets: targets,
  });
  if (error) {
    // Cambió la plantilla o la reunión, hay un borrador sin resolver o está cerrada.
    const conflict =
      isDbError(error, "versionConflict") ||
      isDbError(error, "templateVersionConflict") ||
      isDbError(error, "existingDraft") ||
      isDbError(error, "meetingClosed");
    return { message: conflict ? CHANGED : NOT_SAVED };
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
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  revalidatePath("/cronograma");
  return { ok: true, message: "Plantilla de actividad guardada." };
}

export async function deleteBlockTemplate(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/cronograma/catalogos?vista=tipos&error=datos");
  if (!isConfirmed(form))
    redirect("/cronograma/catalogos?vista=tipos&error=confirmar");
  const a = await editorContext();
  const { error } = await a.client.rpc("delete_block_template", {
    p_id: id.data,
  });
  if (error) redirect(`${ACTIVITY_TAB}&error=guardar`);
  revalidatePath("/cronograma/catalogos");
  redirect(`${ACTIVITY_TAB}&plantilla=1`);
}

// E19 T9: meeting types (S8). `meeting_types` is written under the same
// planning permission as the other catalogs (RLS: `plan`), so no migration.
// The stored color is a required legacy column the screens do not show: the
// neutral token mirror is used instead of asking for a color.
export async function saveMeetingType(form: FormData) {
  const a = await editorContext();
  const id = String(form.get("id") || "");
  const name = z.string().trim().min(2).max(80).safeParse(form.get("name"));
  if (!name.success) return { message: SHORT_NAME };
  if (id && !idSchema.safeParse(id).success) return { message: BAD_DATA };
  const repeated = await refuseRepeatedName(a, "meeting_types", id, name.data);
  if (repeated) return repeated;
  const query = a.client.from("meeting_types");
  const { error } = id
    ? await query.update({ name: name.data }).eq("org_id", a.orgId).eq("id", id)
    : await query.insert({
        org_id: a.orgId,
        name: name.data,
        color: designTokens.background.light,
      });
  if (error) return { message: NOT_SAVED };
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
  const input = meetingBaseInput(form);
  if (!input.success) return { message: meetingBaseProblem(input) };
  const { id, team, name, weekdays, start } = input.data;
  if (await isRepeatedBase(a.client, a.orgId, input.data))
    return { message: REPEATED_BASE_MESSAGE };
  const request = {
    p_org: a.orgId,
    p_id: id || null,
    p_team: team || null,
    p_name: name,
    p_weekdays: weekdays,
    p_start: start,
  };
  // Only the screen that shows the extra fields sends them; a save from
  // elsewhere leaves them as they were.
  const defaults = meetingBaseDefaults(form);
  if (defaults && !defaults.success)
    return { message: "Los datos enviados no son válidos." };
  const { error } = defaults
    ? await a.client.rpc("save_usual_meeting", {
        ...request,
        p_title: defaults.data.title || null,
        p_type: defaults.data.type || null,
        p_template: defaults.data.template || null,
        p_teams: defaults.data.teams,
      })
    : await a.client.rpc("save_meeting_base", request);
  if (error)
    return {
      message: isDbError(error, "forbidden")
        ? "No tenés permiso para este cambio."
        : NOT_SAVED,
    };
  revalidatePath("/cronograma/catalogos");
  const from = form.get("volver") === "nueva" ? "&volver=nueva" : "";
  redirect(`/cronograma/catalogos?base=1${from}`);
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
