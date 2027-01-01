"use server";
import { UNREADABLE_SAVE_ANSWER } from "@/lib/editor/save-outcome";
import { weekdayDateLabel } from "@/lib/date-label";
import {
  PAST_DATE_WARNING,
  confirmWarnings,
  isPastDate,
} from "@/lib/new-meeting-warnings";
import { redirect } from "next/navigation";
import { weeklyDates } from "@/lib/editor/series";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
import { editorContext, meetingEditorContext } from "@/lib/editor/server";
import {
  dropExample,
  findExample,
  keepExample,
} from "@/lib/editor/example-template";
import { safeUrl } from "@/lib/editor/model";
import {
  agendaTemplateSchema,
  type AgendaTemplate,
} from "@/lib/editor/public-agenda";
import { readAgendaTemplate } from "@/lib/editor/agenda-template";
import { isDbError } from "@/lib/db-errors";
import { reviewSchema, type MeetingReview } from "@/lib/editor/review";
import { NOTHING_SAVED, UNCONFIRMED_CREATION } from "@/lib/new-meeting";
import { cancelErrorMessage } from "@/lib/editor/cancel-message";
import {
  publishNotifiedSchema,
  publishPreviewSchema,
  type PublishNotified,
  type PublishPreview,
} from "@/lib/editor/publish-preview";
import { conflicts } from "@/lib/staffing/model";
import {
  buildDayPrograms,
  dayOffer,
  type DayMeetingRow,
  type DayOffer,
} from "@/lib/worship/day";
import { personCreateInput } from "@/lib/person-create-input";
import {
  snapshotSchema,
  metadataSchema,
  copyOptionsSchema,
  readableError,
  DEFAULT_TIMEZONE,
  type EditorSnapshot,
  type CopyOptions,
  type Metadata,
} from "@/lib/editor/model";
const UNREADABLE_SNAPSHOT =
  "No se pudo leer la respuesta del servidor. Recargá para ver el estado actual.";
type EditorResult =
  { ok: true; snapshot: EditorSnapshot } | { ok: false; message: string };
// editorContext throws readable messages (lost session or permission); keep
// them as values so they survive the Server Action boundary.
async function editorAccess() {
  try {
    return { ok: true as const, access: await editorContext() };
  } catch (error) {
    return {
      ok: false as const,
      message:
        error instanceof Error
          ? error.message
          : "Tu sesión venció. Ingresá de nuevo para editar.",
    };
  }
}
// Plan 4.3: el Responsable del equipo dueño edita su ensayo con el mismo editor
// (`can_edit_rehearsal`); el resto de las reuniones sigue pidiendo el permiso de
// siempre. Misma forma de respuesta para no cambiar el cliente.
type EditorClient = Awaited<ReturnType<typeof editorContext>>["client"];
async function meetingEditorAccess(meetingId: string) {
  try {
    return { ok: true as const, access: await meetingEditorContext(meetingId) };
  } catch (error) {
    return {
      ok: false as const,
      message:
        error instanceof Error
          ? error.message
          : "Tu sesión venció. Ingresá de nuevo para editar.",
    };
  }
}
// Returns errors instead of throwing: production builds replace messages
// thrown from Server Actions with a generic React error.
export async function saveMeeting(
  input: EditorSnapshot,
  publish = false,
): Promise<EditorResult> {
  // CRONO-5: invalid input or an unreadable answer are values, not a ZodError
  // that would reach the client as React's generic error.
  const parsedInput = snapshotSchema.safeParse(input);
  if (!parsedInput.success)
    return {
      ok: false,
      message: "Los datos de la reunión no son válidos. Recargá la página.",
    };
  const snapshot = parsedInput.data;
  const editor = await meetingEditorAccess(snapshot.meetingId);
  if (!editor.ok) return editor;
  const { data, error } = await editor.access.client.rpc(
    publish ? "publish_editor_snapshot" : "save_editor_snapshot",
    {
      p_meeting: snapshot.meetingId,
      p_expected_version: snapshot.version,
      p_metadata: snapshot.metadata,
      p_blocks: snapshot.blocks,
    },
  );
  if (error) return { ok: false, message: readableError(error) };
  const saved = snapshotSchema.safeParse(data);
  if (!saved.success)
    return {
      ok: false,
      message: UNREADABLE_SAVE_ANSWER,
    };
  return { ok: true, snapshot: saved.data };
}
// What is stored right now; lets the editor check a save or publish whose
// answer was lost before it reports anything.
export async function readEditorSnapshot(
  meetingId: string,
): Promise<EditorResult> {
  const id = z.uuid().safeParse(meetingId);
  if (!id.success) return { ok: false, message: "Reunión inválida." };
  const editor = await meetingEditorAccess(id.data);
  if (!editor.ok) return editor;
  const { data, error } = await editor.access.client.rpc(
    "get_editor_snapshot",
    {
      p_meeting: id.data,
    },
  );
  if (error) return { ok: false, message: readableError(error) };
  const read = snapshotSchema.safeParse(data);
  if (!read.success) return { ok: false, message: UNREADABLE_SNAPSHOT };
  return { ok: true, snapshot: read.data };
}
// V2 · etapa 7: lo que la ventana de publicación muestra. Una lectura fallida
// no se disfraza de «sin pendientes»: el editor pide reintentar antes de publicar.
async function readPublishPreview(
  client: EditorClient,
  meetingId: string,
): Promise<
  { ok: true; preview: PublishPreview } | { ok: false; message: string }
> {
  const [{ data, error }, clashes, teamsWithoutPositions] = await Promise.all([
    client.rpc("meeting_summary", { p_meeting: meetingId }),
    client.rpc("get_staffing_conflicts", { p_meeting: meetingId }),
    readTeamsWithoutPositions(client, meetingId),
  ]);
  // Quien publica sin poder planificar no recibe el resumen: se publica con el
  // aviso de siempre, sin inventar números.
  if (isDbError(error, "forbidden")) return { ok: false, message: "forbidden" };
  const parsed = publishPreviewSchema.safeParse(data);
  // Los solapamientos piden permiso para asignar: sin él no se cuentan.
  const hidden = isDbError(clashes.error, "forbidden");
  const found = conflicts.safeParse(clashes.data);
  if (
    error ||
    !parsed.success ||
    (!hidden && (clashes.error || !found.success))
  )
    return {
      ok: false,
      message:
        "No pudimos leer los pendientes de la reunión. Reintentá antes de publicar.",
    };
  const withTeams = { ...parsed.data, teamsWithoutPositions };
  if (!found.success) return { ok: true, preview: withTeams };
  const overlaps = found.data.filter((c) => !c.justification).length;
  return { ok: true, preview: { ...withTeams, overlaps } };
}
// How many people the last publish told. Extra information: if it cannot be read
// the page only says that the changes were published.
export async function loadPublishNotified(
  meetingId: string,
): Promise<PublishNotified | null> {
  const id = z.uuid().safeParse(meetingId);
  if (!id.success) return null;
  const editor = await meetingEditorAccess(id.data);
  if (!editor.ok) return null;
  const { data, error } = await editor.access.client.rpc(
    "publish_notified_count",
    { p_meeting: id.data },
  );
  const parsed = publishNotifiedSchema.safeParse(data);
  return error || !parsed.success ? null : parsed.data;
}
// Teams of the meeting (meeting_teams) with no position at all. A read that
// fails only drops this line of the notice: it never blocks publishing.
async function readTeamsWithoutPositions(
  client: EditorClient,
  meetingId: string,
): Promise<string[] | undefined> {
  try {
    const [teams, positions] = await Promise.all([
      client
        .from("meeting_teams")
        .select("team_id,teams(name)")
        .eq("meeting_id", meetingId),
      client
        .from("meeting_required_positions")
        .select("team_id")
        .eq("meeting_id", meetingId),
    ]);
    if (teams.error || positions.error) return undefined;
    const covered = new Set((positions.data ?? []).map((p) => p.team_id));
    return (teams.data ?? [])
      .filter((t) => !covered.has(t.team_id))
      .flatMap((t) => {
        const team = Array.isArray(t.teams) ? t.teams[0] : t.teams;
        return team?.name ? [team.name] : [];
      })
      .sort((a, b) => a.localeCompare(b, "es"));
  } catch {
    return undefined;
  }
}
// Lámina 7A: los bloques de la versión publicada, para mostrar qué cambia.
async function readPublishedBlocks(
  client: EditorClient,
  meetingId: string,
): Promise<
  | {
      ok: true;
      blocks: { clientKey: string; name: string; durationSeconds: number }[];
      /** The date readers see today; absent when never published. */
      date?: string;
    }
  | { ok: false; message: string }
> {
  const meeting = await client
    .from("meetings")
    .select("published_revision_id,date")
    .eq("id", meetingId)
    .maybeSingle();
  if (meeting.error) return { ok: false, message: "No se pudo leer." };
  if (!meeting.data?.published_revision_id) return { ok: true, blocks: [] };
  const rows = await client
    .from("meeting_blocks")
    .select("client_key,name,duration_seconds,kind")
    .eq("revision_id", meeting.data.published_revision_id)
    .neq("kind", "header")
    .order("sort_order");
  if (rows.error) return { ok: false, message: "No se pudo leer." };
  return {
    ok: true,
    date: meeting.data.date,
    blocks: (rows.data ?? []).map((r) => ({
      clientKey: r.client_key,
      name: r.name,
      durationSeconds: r.duration_seconds,
    })),
  };
}
/**
 * What the publish window asks before opening. One action, not two: Next runs
 * the actions of a page one after another, so two calls waited in line and
 * checked the same permission twice.
 */
export async function loadPublishCheck(meetingId: string) {
  const id = z.uuid().safeParse(meetingId);
  const editor = id.success
    ? await meetingEditorAccess(id.data)
    : { ok: false as const, message: "Reunión inválida." };
  if (!editor.ok)
    return { preview: editor, published: editor, template: editor };
  const client = editor.access.client;
  const [preview, published, template] = await Promise.all([
    readPublishPreview(client, meetingId),
    readPublishedBlocks(client, meetingId),
    readAgendaTemplate(client, editor.access.orgId),
  ]);
  return { preview, published, template };
}
/** «Usar esto en las próximas reuniones»: the database says who may. */
export async function savePublicAgendaTemplate(input: AgendaTemplate) {
  const parsed = agendaTemplateSchema.safeParse(input);
  const editor = await editorAccess();
  if (!parsed.success || !editor.ok) return { ok: false };
  const { error } = await editor.access.client.rpc(
    "save_public_agenda_template",
    { p_org: editor.access.orgId, p_definition: parsed.data },
  );
  return { ok: !error };
}
type ReviewResult =
  { ok: true; review: MeetingReview } | { ok: false; message: string };
async function readReview(
  client: Awaited<ReturnType<typeof editorContext>>["client"],
  meetingId: string,
): Promise<ReviewResult> {
  const { data, error } = await client.rpc("get_meeting_review", {
    p_meeting: meetingId,
  });
  if (error) return { ok: false, message: readableError(error) };
  const review = reviewSchema.safeParse(data);
  if (!review.success)
    return {
      ok: false,
      message:
        "No se pudo leer el estado de la revisión. Recargá para ver el estado actual.",
    };
  return { ok: true, review: review.data };
}
// «Enviar a revisión»: the draft must be saved (version) and the database
// decides who may send it. Errors travel as values like saveMeeting.
export async function submitForReview(
  meetingId: string,
  version: number,
): Promise<ReviewResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !z.number().int().positive().safeParse(version).success
  )
    return { ok: false, message: "Datos inválidos." };
  const editor = await editorAccess();
  if (!editor.ok) return editor;
  const { error } = await editor.access.client.rpc(
    "submit_meeting_for_review",
    { p_meeting: meetingId, p_expected_version: version },
  );
  if (error) return { ok: false, message: readableError(error) };
  return readReview(editor.access.client, meetingId);
}
// Only who can publish may return a pending review, always with a reason.
export async function returnReview(
  meetingId: string,
  reason: string,
): Promise<ReviewResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Reunión inválida." };
  const text = z.string().trim().min(1).max(500).safeParse(reason);
  if (!text.success)
    return { ok: false, message: "Escribí el motivo de la devolución." };
  const editor = await editorAccess();
  if (!editor.ok) return editor;
  const { error } = await editor.access.client.rpc("return_meeting_review", {
    p_meeting: meetingId,
    p_reason: text.data,
  });
  if (error) return { ok: false, message: readableError(error) };
  return readReview(editor.access.client, meetingId);
}
// Same contract as saveMeeting: thrown messages would not reach the client.
export async function duplicateMeeting(
  sourceId: string,
  metadata: Metadata,
  options: CopyOptions,
  requestId: string,
): Promise<{ ok: true; meetingId: string } | { ok: false; message: string }> {
  if (
    !z.uuid().safeParse(sourceId).success ||
    !metadataSchema.safeParse(metadata).success ||
    !copyOptionsSchema.safeParse(options).success ||
    !z.uuid().safeParse(requestId).success
  )
    return { ok: false, message: "Los datos de la copia no son válidos." };
  const editor = await editorAccess();
  if (!editor.ok) return editor;
  const { data, error, status } = await editor.access.client.rpc(
    "copy_meeting_once",
    {
      p_org: editor.access.orgId,
      p_request: requestId,
      p_source: sourceId,
      p_metadata: metadata,
      p_options: options,
    },
  );
  if (error)
    return { ok: false, message: creationFailure(error, status, {}).message };
  const copy = copiedSchema.safeParse(data);
  if (!copy.success) return { ok: false, message: UNCONFIRMED_CREATION };
  return { ok: true, meetingId: copy.data.meetingId };
}
// A past date or a meeting already at that time is allowed, but only after
// «Crear igual»; every warning is said at once. A series skips the overlaps.
async function timeWarnings(
  a: Awaited<ReturnType<typeof editorContext>>,
  when: { date: string; startLocalTime: string },
  series = false,
): Promise<FormResult | null> {
  const warnings = isPastDate(when.date) ? [PAST_DATE_WARNING] : [];
  let see: string | undefined;
  if (!series) {
    const found = await a.client.rpc("meeting_time_overlaps", {
      p_org: a.orgId,
      p_date: when.date,
      p_start: when.startLocalTime,
    });
    // A failed read is not «no overlaps»: the warning must not be skipped.
    if (found.error || !Array.isArray(found.data))
      return {
        message:
          "No pudimos comprobar si hay otra reunión a esa hora. Reintentá en unos segundos.",
      };
    const rows = found.data as {
      id: string;
      title: string;
      starts_at: string;
      kind: "identical" | "partial";
    }[];
    if (rows.length) {
      const names = rows
        .map((r) => `«${r.title}» (${r.starts_at.slice(0, 5)})`)
        .join(", ");
      const same = rows.find((r) => r.kind === "identical");
      warnings.push(
        same
          ? `Ya hay una reunión a esa hora: ${names}.`
          : `Esta reunión empieza dentro de otra: ${names}.`,
      );
      see = (same ?? rows[0]).id;
    }
  }
  return warnings.length
    ? {
        message: confirmWarnings(warnings),
        fieldErrors: { overlap: "overlap", ...(see ? { see } : {}) },
      }
    : null;
}
// «Copiar la anterior»: the same operation as «Duplicar reunión», keeping the
// source's type, series and time zone.
/**
 * A usual meeting already has one that day: ask first, as
 * `create_meeting_from_base` does. A failed read creates nothing.
 */
async function usualAlreadyThere(
  a: Extract<Awaited<ReturnType<typeof editorAccess>>, { ok: true }>["access"],
  baseId: string,
  dates: string[],
): Promise<FormResult | null> {
  const found = await a.client
    .from("meetings")
    .select("id,date")
    .eq("org_id", a.orgId)
    .eq("base_id", baseId)
    .neq("status", "cancelled")
    .in("date", dates)
    .order("date")
    .limit(1);
  if (found.error)
    return {
      message:
        "No pudimos comprobar si ya está creada. Reintentá en unos segundos.",
    };
  const existing = found.data?.[0];
  if (!existing) return null;
  return {
    message: `Ya se creó esta reunión habitual para el ${weekdayDateLabel(String(existing.date))}. Puede ser un duplicado.`,
    fieldErrors: { duplicate: String(existing.id) },
  };
}
async function copyPrevious(form: FormData): Promise<FormResult> {
  const source = z.uuid().safeParse(form.get("copySource"));
  if (!source.success) return { message: "Elegí de cuál copiar." };
  const editor = await editorAccess();
  if (!editor.ok) return { message: editor.message };
  const a = editor.access;
  const row = await a.client
    .from("meetings")
    .select("meeting_type_id,series_id,timezone,base_id")
    .eq("id", source.data)
    .eq("org_id", a.orgId)
    .maybeSingle();
  if (row.error || !row.data)
    return {
      message:
        "No pudimos leer la reunión a copiar. Reintentá en unos segundos.",
    };
  const metadata = metadataSchema.safeParse({
    title: form.get("title"),
    date: form.get("date"),
    startLocalTime: form.get("startLocalTime"),
    timezone: row.data.timezone,
    meetingTypeId: row.data.meeting_type_id,
    seriesId: row.data.series_id,
  });
  if (!metadata.success)
    return { message: "Revisá la fecha, la hora y el título." };
  // «Crear otra reunión» already went through the time warnings.
  const forced = form.get("forceDuplicate") === "yes";
  const requestId = attemptId(form);
  if (!forced && form.get("ack") !== "yes") {
    const warned = await timeWarnings(a, metadata.data);
    // After a lost answer the clash is the copy this attempt created.
    if (warned && !(await alreadyCreated(a, requestId))) return warned;
  }
  if (!forced && form.get("sameDayOk") !== "yes" && row.data.base_id) {
    const there = await usualAlreadyThere(a, String(row.data.base_id), [
      metadata.data.date,
    ]);
    if (there && !(await alreadyCreated(a, requestId))) return there;
  }
  const options = Object.fromEntries(
    Object.keys(copyOptionsSchema.shape).map((key) => [
      key,
      form.get(`copy_${key}`) === "on",
    ]),
  );
  const { data, error, status } = await a.client.rpc("copy_meeting_once", {
    p_org: a.orgId,
    p_request: requestId,
    p_source: source.data,
    p_metadata: metadata.data,
    p_options: options,
  });
  if (error) return creationFailure(error, status, {});
  const copy = copiedSchema.safeParse(data);
  if (!copy.success) return unconfirmedCreation({});
  // With people copied, the meeting says which posts stayed free and why.
  const from =
    options.structure && options.responsibles ? `&copiada=${source.data}` : "";
  redirect(`/cronograma/${copy.data.meetingId}?creada=1${from}`);
}
export async function createMeeting(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  if (form.get("copySource")) return copyPrevious(form);
  const parsed = metadataSchema.safeParse({
    title: form.get("title"),
    date: form.get("date"),
    startLocalTime: form.get("startLocalTime"),
    timezone: form.get("timezone") || DEFAULT_TIMEZONE,
    meetingTypeId: form.get("meetingTypeId") || null,
    seriesId: form.get("seriesId") || null,
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(
        parsed.error.issues,
        Object.fromEntries(
          [
            ["title", "Ingresá un título de hasta 200 caracteres."],
            ["date", "Ingresá una fecha válida."],
            ["startLocalTime", "Ingresá una hora válida."],
            [
              "timezone",
              "Escribí la zona horaria así: America/Argentina/Buenos_Aires",
            ],
            ["meetingTypeId", "Seleccioná un tipo válido."],
            ["seriesId", "Seleccioná una serie válida."],
          ].map(([name, message]) => [name, { name, message }]),
        ),
      ),
    };
  const editor = await editorAccess();
  if (!editor.ok) return { message: editor.message };
  const a = editor.access;
  // E19 T7: «Nombre de la serie» is a free name below the title: an existing
  // series with that name (ignoring case) is reused, otherwise it is created.
  // It happens inside the transaction that creates the meeting or the weekly
  // series, so a rejected submit never leaves an orphan series behind.
  const seriesName = String(form.get("seriesName") || "").trim();
  // «Ejemplo»: the meeting is made from a template like any other, kept the
  // first time just before creating it.
  const fromExample = form.get("example") === "1";
  let keptNow = false;
  let example = fromExample ? await findExample(a) : null;
  if (example === undefined)
    return { message: NOTHING_SAVED, fieldErrors: { retry: "notCreated" } };
  let template = example?.id ?? (form.get("templateId") || null);
  if (template && !z.uuid().safeParse(template).success)
    return {
      message: "Plantilla inválida.",
      fieldErrors: { templateId: "Seleccioná una plantilla válida." },
    };
  // E18 T9: same start = identical (choose one); a start inside another meeting
  // = partial overlap (allowed, with a warning). Only for a single meeting.
  const until = String(form.get("repeatUntil") || "");
  // E19 T4: a template deadline already past on the chosen date must be
  // replaced before anything is created («Sin plazo» or another day).
  const pastMode = String(form.get("pastDue") || "");
  const pastDate = String(form.get("pastDueDate") || "");
  let pastDue: { mode: "none" } | { mode: "date"; date: string } | null = null;
  if (template && !until) {
    const past = await a.client.rpc("template_past_deadlines", {
      p_org: a.orgId,
      p_template: template,
      p_date: parsed.data.date,
    });
    // A failed read is not «no past deadlines»: ask to retry, create nothing.
    if (past.error || typeof past.data !== "number")
      return {
        message:
          "No pudimos comprobar los plazos de la plantilla. Reintentá en unos segundos.",
      };
    if (past.data > 0) {
      if (pastMode === "none") pastDue = { mode: "none" };
      else if (pastMode === "date" && /^\d{4}-\d{2}-\d{2}$/.test(pastDate))
        pastDue = { mode: "date", date: pastDate };
      else
        return {
          message:
            "Algunos plazos de la plantilla ya pasaron para esta fecha. Elegí «Sin plazo» u otra fecha límite.",
          fieldErrors: { pastDue: "pastDue" },
        };
    }
  }
  // One id per attempt, made by the form: repeating it never creates twice.
  const requestId = attemptId(form);
  const forced = form.get("forceDuplicate") === "yes";
  // «Crear otra» on «Ya hay una ese día» (boceto I): answers the duplicate of
  // the usual meeting; the time warnings still run.
  const another = forced || (!until && form.get("sameDayOk") === "yes");
  if (!forced && form.get("ack") !== "yes") {
    const warned = await timeWarnings(a, parsed.data, Boolean(until));
    // After a lost answer the clash is the meeting this attempt created.
    if (warned && !(await alreadyCreated(a, requestId))) return warned;
  }
  // Plan 4.1: qué equipos participan. Se valida antes de llamar a la base.
  const teams: string[] = [];
  for (const raw of form.getAll("teamIds")) {
    const team = z.uuid().safeParse(raw);
    if (!team.success)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { teamIds: "Elegí equipos válidos." },
      };
    if (!teams.includes(team.data)) teams.push(team.data);
  }
  if (fromExample) {
    keptNow = !example;
    example ??= await keepExample(a);
    if (!example)
      return { message: NOTHING_SAVED, fieldErrors: { retry: "notCreated" } };
    template = example.id;
    // It asks no «¿Qué equipos participan?»: the ones of its posts.
    teams.push(...example.teamIds.filter((id) => !teams.includes(id)));
  }
  const baseId = String(form.get("baseId") || "");
  if (baseId && !z.uuid().safeParse(baseId).success)
    return {
      message: "Reunión habitual inválida.",
      fieldErrors: { baseId: "Seleccioná una reunión habitual válida." },
    };
  if (until) {
    let dates: string[];
    try {
      dates = weeklyDates(parsed.data.date, until);
    } catch (problem) {
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: {
          repeatUntil:
            problem instanceof Error
              ? problem.message
              : "Revisá la fecha final.",
        },
      };
    }
    if (baseId && !forced) {
      const there = await usualAlreadyThere(a, baseId, dates);
      if (there && !(await alreadyCreated(a, requestId))) return there;
    }
    const { data, error, status } = await a.client.rpc(
      "create_meeting_series_once",
      {
        p_org: a.orgId,
        p_request: requestId,
        p_metadata: parsed.data,
        p_template: template,
        p_dates: dates,
        // «Copiarlas» is the default; «Empezar vacías» applies to every date.
        p_copy_indications: form.get("indications") !== "empty",
        p_base: baseId || null,
        p_teams: teams,
        p_series_name: seriesName || null,
      },
    );
    if (error) return creationFailure(error, status, {});
    if (!copiedSchema.safeParse(data).success) return unconfirmedCreation({});
    revalidatePath("/cronograma");
    return redirect(`/cronograma?serie=${dates.length}`);
  }
  // UX 1b: one transaction creates the meeting (and its series), copies the
  // template tasks and saves the teams; a failure leaves nothing behind. From a
  // habitual base (E19 T6) the answers asked for that date are linked, and a
  // second meeting from the same base and date asks first.
  const { data, error, status } = await a.client.rpc("create_meeting_whole", {
    p_org: a.orgId,
    p_request: requestId,
    p_metadata: parsed.data,
    p_template: template,
    p_base: baseId || null,
    p_force: another,
    p_teams: teams,
    // «Copiarlas» is the default; the area tasks always arrive empty (A18).
    p_copy_indications: form.get("indications") !== "empty",
    p_past_due: pastDue,
    p_series_name: seriesName || null,
  });
  // The deadline choice stays on screen for the retry.
  const keep: Record<string, string> = pastMode ? { pastDue: "pastDue" } : {};
  if (error) {
    const failure = creationFailure(error, status, keep);
    // Certain that no meeting was made: nor is the example left behind.
    if (keptNow && example && failure.fieldErrors?.retry !== "unconfirmed")
      await dropExample(a, example.id);
    return failure;
  }
  const made = madeMeetingSchema.safeParse(data);
  if (!made.success) return unconfirmedCreation(keep);
  if (made.data.duplicate)
    return {
      message:
        "Ya se creó esta reunión habitual para esa fecha. Puede ser un duplicado.",
      fieldErrors: { duplicate: made.data.meetingId },
    };
  redirect(`/cronograma/${made.data.meetingId}?creada=1`);
}

const copiedSchema = z.object({ meetingId: z.uuid() });

/** One id per attempt, made by the form: repeating it never creates twice. */
const attemptId = (form: FormData) =>
  z
    .uuid()
    .catch(() => crypto.randomUUID())
    .parse(form.get("requestId"));

const madeMeetingSchema = z.object({
  duplicate: z.boolean(),
  meetingId: z.uuid(),
});

/** Did this person's attempt already create a meeting? A failed read is «no». */
async function alreadyCreated(
  a: Awaited<ReturnType<typeof editorContext>>,
  requestId: string,
) {
  const { data } = await a.client.rpc("meeting_create_done", {
    p_org: a.orgId,
    p_request: requestId,
  });
  return data === true;
}

function unconfirmedCreation(keep: Record<string, string>): FormResult {
  return {
    message: UNCONFIRMED_CREATION,
    fieldErrors: { ...keep, retry: "unconfirmed" },
  };
}

/** «No se guardó nada» is only said when the database answered that. */
function creationFailure(
  error: { code?: string; message?: string },
  status: number | undefined,
  keep: Record<string, string>,
): FormResult {
  // A SQLSTATE or PostgREST code means the transaction was rolled back; a
  // connection failure (class 08, 40003) or no code leaves it unknown.
  const rolledBack =
    status !== 0 &&
    /^(PGRST\d+|(?!08|40003)[0-9A-Z]{5})$/.test(error.code ?? "");
  if (!rolledBack) return unconfirmedCreation(keep);
  if (isDbError(error, "seriesArchived"))
    return {
      message: "Revisá el nombre de la serie.",
      fieldErrors: {
        ...keep,
        seriesName: "Esa serie está archivada. Reactivala para usarla.",
      },
    };
  const explained = isDbError(error, "pastDeadline")
    ? "Algunos plazos de la plantilla ya pasaron para esta fecha. Elegí «Sin plazo» u otra fecha límite."
    : isDbError(error, "invalidDeadline")
      ? "La nueva fecha límite no puede haber pasado."
      : isDbError(error, "retryInputChanged")
        ? "Este intento ya creó una reunión con otros datos. Buscala en Reuniones."
        : isDbError(error, "forbidden")
          ? readableError(error)
          : NOTHING_SAVED;
  return {
    message: explained,
    fieldErrors: {
      ...keep,
      ...(isDbError(error, "pastDeadline") ||
      isDbError(error, "invalidDeadline")
        ? { pastDue: "pastDue" }
        : {}),
      retry: "notCreated",
    },
  };
}

// Returns a value (not a redirect) so the form can check the real state when
// the answer is lost (acta L2436).
export async function cancelMeeting(input: {
  meetingId: string;
  version: number;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const meeting = z.uuid().safeParse(input.meetingId);
  const version = z.number().int().positive().safeParse(input.version);
  if (!meeting.success || !version.success)
    return { ok: false, message: "Datos inválidos." };
  const editor = await editorAccess();
  if (!editor.ok) return editor;
  const { error } = await editor.access.client.rpc("cancel_editor_meeting", {
    p_meeting: meeting.data,
    p_expected_version: version.data,
  });
  if (error) return { ok: false, message: cancelErrorMessage(error) };
  revalidatePath("/cronograma");
  revalidatePath("/");
  revalidatePath(`/reuniones/${meeting.data}`);
  return { ok: true };
}
// What is stored for a meeting right now; lets the cancel form check a
// cancellation whose answer was lost before it reports anything.
export async function readMeetingState(
  meetingId: string,
): Promise<
  | { ok: true; state: { status: string; version: number } }
  | { ok: false; message: string }
> {
  const id = z.uuid().safeParse(meetingId);
  if (!id.success) return { ok: false, message: "Reunión inválida." };
  const editor = await editorAccess();
  if (!editor.ok) return editor;
  const { data, error } = await editor.access.client
    .from("meetings")
    .select("status,version")
    .eq("id", id.data)
    .maybeSingle();
  if (error || !data)
    return { ok: false, message: "No pudimos leer el estado de la reunión." };
  return { ok: true, state: { status: data.status, version: data.version } };
}
// «Pegar un enlace» from a block: creates a link resource (the same row and
// the same database rule as «Recursos» in Contenidos: INSERT needs `plan`, which
// every editor holds) and the editor links it to the block when it saves.
const blockLinkInput = z.object({
  url: safeUrl,
  title: z.string().trim().min(1).max(200),
  note: z.string().trim().max(500),
});
export async function createBlockLink(input: {
  url: string;
  title: string;
  note: string;
}): Promise<
  | { ok: true; id: string; name: string; url: string }
  | { ok: false; message: string }
> {
  const parsed = blockLinkInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "Pegá un enlace que empiece con https:// y escribí un título de hasta 200 caracteres.",
    };
  const a = await editorContext().catch(() => null);
  if (!a)
    return {
      ok: false,
      message: "Tu sesión venció. Ingresá de nuevo para agregar el enlace.",
    };
  const { data, error } = await a.client
    .from("resources")
    .insert({
      org_id: a.orgId,
      title: parsed.data.title,
      url: parsed.data.url,
      resource_type: "link",
      note: parsed.data.note || null,
    })
    .select("id")
    .single();
  if (error || !data)
    return {
      ok: false,
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  revalidatePath("/cronograma/contenidos");
  return {
    ok: true,
    id: data.id,
    name: parsed.data.title,
    url: parsed.data.url,
  };
}

// «Pasar las diapositivas a Multimedia»: Producción marks the activity; the
// database re-checks who may, the meeting being open and the block being its own.
const slidesShareInput = z.object({
  meetingId: z.uuid(),
  blockKey: z.uuid(),
  shared: z.boolean(),
});
export async function setMessageSlidesShared(input: {
  meetingId: string;
  blockKey: string;
  shared: boolean;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const parsed = slidesShareInput.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "No se pudo cambiar. Reintentá." };
  const a = await meetingEditorAccess(parsed.data.meetingId);
  if (!a.ok) return a;
  const { error } = await a.access.client.rpc("set_message_slides_shared", {
    p_meeting: parsed.data.meetingId,
    p_block: parsed.data.blockKey,
    p_shared: parsed.data.shared,
  });
  if (!error) return { ok: true };
  return {
    ok: false,
    message: isDbError(error, "meetingClosed")
      ? "La reunión está cerrada: ya no se puede cambiar."
      : isDbError(error, "forbidden")
        ? "No tenés permiso para cambiar esto."
        : "No se pudo cambiar. Revisá la conexión. Reintentá.",
  };
}

// «Crear persona» from the editor: the same directory create as /personas,
// with the same permission (`assign`), without contacts or access.
export async function quickCreatePerson(input: {
  requestId: string;
  firstName: string;
  lastName: string;
  teamId: string | null;
}): Promise<
  { ok: true; personId: string; name: string } | { ok: false; message: string }
> {
  const parsed = personCreateInput.safeParse({
    requestId: input.requestId,
    firstName: input.firstName,
    lastName: input.lastName,
    active: true,
    email: "",
    phone: "",
    teams: input.teamId ? [{ teamId: input.teamId, roleIds: [] }] : [],
    access: null,
  });
  if (!parsed.success)
    return { ok: false, message: "Completá nombre y apellido." };
  const a = await editorContext().catch(() => null);
  if (!a)
    return {
      ok: false,
      message: "Tu sesión venció. Ingresá de nuevo para crear la persona.",
    };
  const { requestId, ...payload } = parsed.data;
  const result = await a.client
    .rpc("create_directory_person", {
      p_org: a.orgId,
      p_request: requestId,
      p_data: payload,
    })
    .then(
      (r) => r,
      () => ({ data: null, error: true }),
    );
  if (result.error || !z.uuid().safeParse(result.data).success)
    return {
      ok: false,
      message:
        "No se pudo crear la persona. Revisá tus permisos y la conexión. Reintentá.",
    };
  revalidatePath("/personas");
  return {
    ok: true,
    personId: result.data as string,
    name: `${payload.firstName} ${payload.lastName}`,
  };
}

// E19 T6: how many answers asked from a base for that date will be linked.
// Null when nothing was asked, or the caller may not see it.
export async function baseAnswerSummary(
  baseId: string,
  date: string,
): Promise<
  | {
      ok: true;
      summary: {
        total: number;
        can: number;
        cannot: number;
        pending: number;
      } | null;
    }
  | { ok: false }
> {
  if (!z.uuid().safeParse(baseId).success || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return { ok: false };
  const a = await editorContext().catch(() => null);
  if (!a) return { ok: false };
  const { data, error } = await a.client.rpc("base_answer_summary", {
    p_base: baseId,
    p_date: date,
  });
  if (error) return { ok: false };
  return { ok: true, summary: data ?? null };
}

// Alabanza (S7): si Música dejó un borrador para ese día, «Nueva reunión» lo
// ofrece en vez de crear otra reunión. Es solo una lectura —no crea, no adopta y
// no agrega permisos—: usa la misma puerta del alta (`editorContext`), así que
// quien ya puede editar reuniones ve la oferta y quien no, no la ve.
export async function worshipDayOffer(
  date: string,
  meetingTypeId: string | null = null,
): Promise<{ ok: true; offer: DayOffer | null } | { ok: false }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false };
  const chosen = meetingTypeId || null;
  if (chosen && !z.uuid().safeParse(chosen).success) return { ok: false };
  const a = await editorContext().catch(() => null);
  if (!a) return { ok: false };
  const meetings = await a.client
    .from("meetings")
    .select(
      "id,title,status,published_revision_id,draft_revision_id,owner_team_id,meeting_type_id",
    )
    .eq("org_id", a.orgId)
    .eq("date", date)
    .neq("status", "cancelled");
  // Una lectura que falla no se disfraza de «el día está libre».
  if (meetings.error) return { ok: false };
  const rows = (meetings.data ?? []) as DayMeetingRow[];
  if (rows.length === 0) return { ok: true, offer: null };
  // El borrador de Alabanza se reconoce por el tipo guardado (S2) y por la
  // revisión vigente: el título nunca decide.
  const worship = await a.client
    .from("block_types")
    .select("id")
    .eq("org_id", a.orgId)
    .eq("kind", "worship");
  // Sin el tipo de Alabanza no hay nada que retomar; el aviso del día sigue.
  const worshipTypes = (worship.error ? [] : (worship.data ?? [])).map((t) =>
    String(t.id),
  );
  const revisions = rows
    .map((row) => row.draft_revision_id ?? row.published_revision_id)
    .filter((id): id is string => Boolean(id));
  const blocks =
    worshipTypes.length && revisions.length
      ? await a.client
          .from("meeting_blocks")
          .select("revision_id")
          .in("revision_id", revisions)
          .in("block_type_id", worshipTypes)
      : null;
  const live = await a.client
    .from("meeting_live_state")
    .select("meeting_id")
    .in(
      "meeting_id",
      rows.map((row) => row.id),
    );
  // Un fallo acá solo quita la marca: el bloque de Alabanza no se inventa y una
  // sesión en vivo desconocida no vuelve «borrador» a un programa publicado.
  return {
    ok: true,
    offer: dayOffer(
      buildDayPrograms({
        meetings: rows,
        worshipRevisionIds: (blocks?.error ? [] : (blocks?.data ?? [])).map(
          (block) => String(block.revision_id),
        ),
        liveMeetingIds: (live.error ? [] : (live.data ?? [])).map((row) =>
          String(row.meeting_id),
        ),
      }),
      chosen,
    ),
  };
}
