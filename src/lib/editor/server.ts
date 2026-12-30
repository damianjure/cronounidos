import "server-only";
import { cache } from "react";
import { accessContext } from "@/lib/auth";
import {
  snapshotSchema,
  type BlockTemplateShape,
  type Catalog,
  fieldDefinition,
} from "./model";
import { z } from "zod";
import { isDbError } from "@/lib/db-errors";
import { reviewSchema, type MeetingReview } from "./review";
import { isProducer } from "@/lib/nav";
import { loadNavContext } from "@/lib/nav-context";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";
import { SESSION_NOTICE } from "@/lib/session-expired";
import { readAll } from "@/lib/read-all";
export class EditorPermissionDeniedError extends Error {
  readonly reason =
    "Crear y editar reuniones es para Admin y el equipo de Coordinación.";

  constructor() {
    super("No tenés permiso para editar esta reunión. Pedíselo a Admin.");
    this.name = "EditorPermissionDeniedError";
  }
}

/** R-1: the meeting does not exist, or is not visible to this person. */
export class MeetingNotFoundError extends Error {
  constructor() {
    super("No encontramos esta reunión.");
    this.name = "MeetingNotFoundError";
  }
}

export const editorContext = cache(async function editorContext() {
  const a = await accessContext();
  if (a.state !== "approved") throw new Error(SESSION_NOTICE);
  const { data, error } = await permissionRpc(a.client, "can_edit_meetings", {
    p_org: a.orgId,
  });
  if (error) throw new Error("No se pudieron verificar los permisos.");
  if (!data) throw new EditorPermissionDeniedError();
  return a;
});
/**
 * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
 * Responsable del equipo dueño de un ensayo lo edita con el mismo editor
 * (`can_edit_rehearsal`, migración 20261216130000). Se pregunta por la reunión,
 * nunca por la iglesia: una reunión común o de otro equipo sigue cerrada.
 */
export const meetingEditorContext = cache(async function meetingEditorContext(
  meetingId: string,
) {
  const a = await accessContext();
  if (a.state !== "approved") throw new Error(SESSION_NOTICE);
  const [editor, rehearsal] = await Promise.all([
    permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
    a.client.rpc("can_edit_rehearsal", { p_meeting: meetingId }),
  ]);
  if (editor.error || rehearsal.error)
    throw new Error("No se pudieron verificar los permisos.");
  if (editor.data !== true && rehearsal.data !== true)
    throw new EditorPermissionDeniedError();
  return a;
});
/** fail closed: no permission, no editor. */
export async function canEditMeetings(): Promise<boolean> {
  const a = await accessContext();
  if (a.state !== "approved") return false;
  const { data, error } = await permissionRpc(a.client, "can_edit_meetings", {
    p_org: a.orgId,
  });
  if (error) {
    console.error("can_edit_meetings failed", error.code ?? "unknown");
    return false;
  }
  return data === true;
}
// Publishing needs `publish` on top of the draft permissions; the database
// enforces it, this only decides whether the editor offers the button. It
// fails closed (no button, editor still usable) so a missing migration or a
// transient error never takes the draft down with it. Only the error code is
// logged: never SQL details.
export async function canPublish() {
  const a = await editorContext();
  try {
    const { data, error } = await permissionRpc(
      a.client,
      "can_publish_meetings",
      { p_org: a.orgId },
    );
    if (error) {
      console.error("can_publish_meetings failed", error.code ?? "unknown");
      return false;
    }
    return data === true;
  } catch {
    console.error("can_publish_meetings failed", "unavailable");
    return false;
  }
}
/**
 * Who creates, changes or deletes meeting templates: Admin and the Coordinador.
 * Mirrors private.manages_general_bases, so nothing is offered that the
 * database refuses. Fails closed.
 */
export async function managesTemplates() {
  const a = await editorContext();
  const nav = await loadNavContext(
    a.client,
    a.orgId,
    a.user.id,
    permissionAsker(a.client),
  ).catch(() => null);
  return nav ? isProducer(nav) : false;
}
// The pending review (or returned reason) of a draft. Fails closed to «no
// review» so a missing migration never takes the editor down.
export async function loadReview(meetingId: string): Promise<MeetingReview> {
  const a = await editorContext();
  try {
    const { data, error } = await a.client.rpc("get_meeting_review", {
      p_meeting: meetingId,
    });
    if (error) {
      console.error("get_meeting_review failed", error.code ?? "unknown");
      return null;
    }
    const parsed = reviewSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    console.error("get_meeting_review failed", "unavailable");
    return null;
  }
}
export async function loadSnapshot(meetingId: string) {
  const a = await meetingEditorContext(meetingId);
  const { data, error } = await a.client.rpc("get_editor_snapshot", {
    p_meeting: meetingId,
  });
  // The database answers «Forbidden» for an unknown id and for another
  // organization's meeting alike: both read as «not found».
  if (isDbError(error, "forbidden")) throw new MeetingNotFoundError();
  if (error) throw new Error("No se pudo cargar el borrador. Reintentá.");
  return snapshotSchema.parse(data);
}
export async function loadCatalog(): Promise<Catalog> {
  const a = await editorContext();
  const specs = [
    ["teams", "id,name"],
    ["people", "id,first_name,last_name"],
    ["roles", "id,name,team_id"],
    ["block_types", "id,name,field_schema_json"],
    ["songs", "id,title,artist,spotify_url,youtube_url"],
    ["announcements", "id,title"],
    ["messages", "id,title"],
    ["resources", "id,title,url,storage_path"],
    ["meeting_types", "id,name"],
    ["series", "id,title"],
  ] as const;
  // Optional: without it the editor works, and same names just read alike.
  const membershipsRead = readAll(
    () =>
      a.client
        .from("team_memberships")
        .select("person_id,team_id")
        .eq("org_id", a.orgId),
    ["person_id", "team_id"],
  );
  // Optional too: without it everybody is offered, as before.
  const unreachableRead = readAll(
    () => a.client.rpc("unreachable_people", { p_org: a.orgId }),
    ["person_id"],
  );
  // Reusable block templates: optional, never blocks the editor if missing.
  const templatesRead = readAll(
    () =>
      a.client
        .from("block_templates")
        .select("id,name,definition_json")
        .eq("org_id", a.orgId)
        .order("name"),
    ["id"],
  );
  const results = await Promise.all(
    specs.map(async ([table, columns]) => {
      const build = () => {
        let query = a.client.from(table).select(columns).eq("org_id", a.orgId);
        if (
          ["teams", "people", "roles", "songs", "announcements"].includes(table)
        )
          query = query.eq("active", true);
        if (table === "series") query = query.is("archived_at", null);
        return query;
      };
      const { data, error } = await readAll(build, ["id"]);
      if (error) throw new Error(`No se pudo cargar el catálogo ${table}.`);
      return (data ?? []) as unknown as Record<string, unknown>[];
    }),
  );
  const memberships = await membershipsRead;
  const unreachable = await unreachableRead;
  const reasons = new Map(
    (Array.isArray(unreachable.data)
      ? (unreachable.data as { person_id: string; reason: string }[])
      : []
    ).map((row) => [row.person_id, row.reason]),
  );
  const teamsOf = new Map<string, string[]>();
  for (const row of (memberships.error
    ? []
    : (memberships.data ?? [])) as unknown as {
    person_id: string;
    team_id: string;
  }[])
    teamsOf.set(row.person_id, [
      ...(teamsOf.get(row.person_id) ?? []),
      row.team_id,
    ]);
  const items = (i: number) =>
    results[i].map((r) => ({
      id: String(r.id),
      name: String(r.name ?? r.title ?? `${r.first_name} ${r.last_name}`),
    }));
  const roles = items(2),
    blockTypes = items(3),
    resources = items(7);
  const templates = await templatesRead;
  const blockTemplates = (templates.error ? [] : (templates.data ?? [])).map(
    (r) => ({
      id: String(r.id),
      name: String(r.name),
      definition: r.definition_json as BlockTemplateShape,
    }),
  );
  return {
    blockTemplates,
    teams: items(0),
    people: items(1).map((p) => ({
      ...p,
      teams: teamsOf.get(p.id),
      ...(reasons.get(p.id) === "blocked" && { blocked: true }),
      ...(reasons.get(p.id) === "none" && { noAccount: true }),
    })),
    roles: results[2].map((r, i) => ({
      ...roles[i],
      teamId: r.team_id as string | null,
    })),
    blockTypes: results[3].map((r, i) => ({
      ...blockTypes[i],
      fieldSchema: z.array(fieldDefinition).parse(r.field_schema_json),
    })),
    songs: items(4).map((item, index) => ({
      spotifyUrl: results[4][index].spotify_url as string | null,
      youtubeUrl: results[4][index].youtube_url as string | null,
      ...item,
      description:
        typeof results[4][index].artist === "string"
          ? (results[4][index].artist as string)
          : undefined,
    })),
    announcements: items(5),
    messages: items(6),
    resources: results[7].map((r, i) => ({
      ...resources[i],
      url: r.url as string | null,
      storagePath: r.storage_path as string | null,
    })),
    meetingTypes: items(8),
    series: items(9),
  };
}
