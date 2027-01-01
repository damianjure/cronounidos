import { MAX_PUBLIC_LINES, publicLineSchema } from "./public-agenda";
import { DRAFT_REQUIRED_MESSAGE } from "./review";
import { exactDuration } from "./duration-step";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import type { PreacherEntry } from "@/lib/preacher";
import { countLabel, searchText } from "./presentation";
export const safeUrl = z
  .string()
  .url()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password;
    } catch {
      return false;
    }
  }, "Pegá un enlace que empiece con https://");
export const fieldDefinition = z
  .object({
    key: z
      .string()
      .regex(
        /^[a-z][a-z0-9_]{0,49}$/,
        "Usá letras minúsculas, números y guion bajo; empezá con una letra.",
      )
      .refine(
        (k) =>
          ![
            "duration",
            "duration_seconds",
            "team_id",
            "person_id",
            "song_id",
            "role_id",
          ].includes(k),
        "Usá las entidades correspondientes para campos estructurales.",
      ),
    label: z
      .string()
      .trim()
      .min(1, "Ingresá una etiqueta.")
      .max(100, "La etiqueta admite hasta 100 caracteres."),
    type: z.enum(["text", "number", "url", "date", "select", "checkbox"]),
    options: z
      .array(z.string().trim().min(1, "Ingresá una opción.").max(100))
      .max(50)
      .optional(),
  })
  .superRefine((field, ctx) => {
    if (field.type === "select" && !field.options?.length)
      ctx.addIssue({
        code: "custom",
        message: "Agregá opciones para el campo de selección.",
      });
    if (field.options && new Set(field.options).size !== field.options.length)
      ctx.addIssue({
        code: "custom",
        message: "Las opciones no pueden repetirse.",
      });
  });
const fieldValues = z.record(
  z.string(),
  z.union([z.string().max(12000), z.number().finite(), z.boolean(), z.null()]),
);
const uuid = z.uuid();
const responsibleSchema = z.object({
  assignmentId: uuid.nullable(),
  personId: uuid,
  teamId: uuid.nullable(),
  roleId: uuid.nullable(),
});
const MAX_BLOCK_GUESTS = 20;
// One-time guest (speaker, preacher): not a person, not an assignment.
export const guestSchema = z.object({
  name: z.string().trim().min(1, "Poné un nombre.").max(120),
  role: z.string().trim().max(80).default(""),
});
const subactivitySchema = z.object({
  clientKey: uuid,
  title: z.string().trim().min(1, "Poné un título.").max(200),
  teamId: uuid.nullable(),
  personId: uuid.nullable().default(null),
  offsetSeconds: z.number().int().min(0).max(86400),
  durationSeconds: z.number().int().min(0).max(86400),
  notes: z.string().max(12000),
  fieldSchema: z.array(fieldDefinition).max(50),
  customFields: fieldValues,
});
const MAX_BLOCK_PARTS = 30;
// Sequential part of a block (U6): never confused with parallel sub-activities.
const partSchema = z.object({
  clientKey: uuid,
  title: z.string().trim().min(1, "Poné un título.").max(200),
  personId: uuid.nullable().default(null),
  durationSeconds: z.number().int().min(0).max(86400),
  note: z.string().max(500).default(""),
  // Indication per area (team id → text up to 140 characters).
  areaNotes: z.record(uuid, z.string().trim().max(140)).default({}),
});
export const blockSchema = z.object({
  id: uuid.nullable(),
  clientKey: uuid,
  blockTypeId: uuid.nullable(),
  teamId: uuid.nullable(),
  name: z.string().trim().min(1, "Poné un nombre.").max(200),
  durationSeconds: z.number().int().min(0).max(86400),
  visibility: z.enum(["public", "internal"]),
  // How it reads in the public agenda; absent: its own name.
  publicName: z.string().trim().max(200).optional(),
  // "free" is time without an activity ("Tiempo libre"); "header" is a named
  // section title with no time. Older snapshots have no kind: they are
  // activities.
  kind: z.enum(["activity", "free", "header"]).optional(),
  notes: z.string().max(12000),
  // "Indicación para en vivo": shown to the operator in the Sigue card.
  liveNote: z.string().trim().max(140).default(""),
  fieldSchema: z.array(fieldDefinition).max(50),
  customFields: fieldValues,
  songIds: z.array(uuid).max(100),
  // Musical key per performance, by song id (e.g. "Re", "Sol#m").
  songKeys: z.record(uuid, z.string().trim().max(12)).default({}),
  // Lead voice per performance: song id -> person id (same organization).
  songLeads: z.record(uuid, uuid).default({}),
  // Part of the block in which each song is played: song id -> part client key.
  songParts: z.record(uuid, uuid).default({}),
  announcementIds: z.array(uuid).max(100),
  messageIds: z.array(uuid).max(100),
  resourceIds: z.array(uuid).max(100),
  responsibles: z.array(responsibleSchema).max(100),
  guests: z.array(guestSchema).max(MAX_BLOCK_GUESTS).default([]),
  parts: z.array(partSchema).max(MAX_BLOCK_PARTS).default([]),
  subactivities: z.array(subactivitySchema).max(100),
});
/** The only zone offered in the editor; stored values from before stay valid. */
export const DEFAULT_TIMEZONE = "America/Argentina/Buenos_Aires";
export const metadataSchema = z.object({
  title: z.string().trim().min(1, "Poné un título.").max(200),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((s) => {
      const d = new Date(s + "T00:00:00Z");
      return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
    }, "Fecha inválida."),
  startLocalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timezone: z
    .string()
    .min(1)
    .max(100)
    .refine((t) => {
      try {
        new Intl.DateTimeFormat("es", { timeZone: t });
        return true;
      } catch {
        return false;
      }
    }, "Escribí la zona horaria así: America/Argentina/Buenos_Aires"),
  meetingTypeId: uuid.nullable(),
  seriesId: uuid.nullable(),
  // Lines of the public agenda with no activity behind; absent: none.
  publicLines: z.array(publicLineSchema).max(MAX_PUBLIC_LINES).optional(),
});
// Which field of the sub-activity to change so that it ends inside its block.
const overflowFix = (
  sub: { offsetSeconds: number; durationSeconds: number },
  block: number,
) => {
  if (sub.offsetSeconds < block)
    return `poné «Dura» en ${exactDuration(block - sub.offsetSeconds)} o menos`;
  if (sub.durationSeconds <= block)
    return `poné «Empieza a los» en ${exactDuration(block - sub.durationSeconds)} o menos`;
  return `poné «Empieza a los» en 0 min y «Dura» en ${exactDuration(block)} o menos`;
};
export const snapshotSchema = z
  .object({
    meetingId: uuid,
    version: z.number().int().positive(),
    revisionId: uuid.nullable(),
    publishedRevisionId: uuid.nullable(),
    metadata: metadataSchema,
    blocks: z.array(blockSchema).max(200),
  })
  .superRefine((value, ctx) => {
    const keys = new Set<string>();
    for (const [index, b] of value.blocks.entries()) {
      if (keys.has(b.clientKey))
        ctx.addIssue({
          code: "custom",
          message: "Actividades repetidas.",
          path: ["blocks", index],
        });
      keys.add(b.clientKey);
      if (isHeaderBlock(b) && b.durationSeconds !== 0)
        ctx.addIssue({
          code: "custom",
          message: "Un encabezado no lleva tiempo.",
          path: ["blocks", index, "durationSeconds"],
        });
      if (
        (isFreeBlock(b) || isHeaderBlock(b)) &&
        (b.responsibles.length || b.subactivities.length || b.guests.length)
      )
        ctx.addIssue({
          code: "custom",
          message: isHeaderBlock(b)
            ? "Un encabezado no lleva responsables ni actividades en simultáneo."
            : "El tiempo libre no lleva responsables ni actividades en simultáneo.",
          path: ["blocks", index],
        });
      if (b.parts.length) {
        const total = b.parts.reduce((n, p) => n + p.durationSeconds, 0);
        if (isFreeBlock(b) || isHeaderBlock(b) || total !== b.durationSeconds)
          ctx.addIssue({
            code: "custom",
            message: "Las partes deben sumar la duración de la actividad.",
            path: ["blocks", index, "parts"],
          });
      }
      validateFields(b.fieldSchema, b.customFields, (msg) =>
        ctx.addIssue({
          code: "custom",
          message: msg,
          path: ["blocks", index, "customFields"],
        }),
      );
      for (const sub of b.subactivities) {
        const end = sub.offsetSeconds + sub.durationSeconds;
        if (end > b.durationSeconds)
          ctx.addIssue({
            code: "custom",
            message: `«${sub.title}» va de ${exactDuration(sub.offsetSeconds)} a ${exactDuration(end)} y «${b.name}» dura ${exactDuration(b.durationSeconds)}: ${overflowFix(sub, b.durationSeconds)}.`,
            path: ["blocks", index, "subactivities"],
          });
        validateFields(sub.fieldSchema, sub.customFields, (msg) =>
          ctx.addIssue({
            code: "custom",
            message: msg,
            path: ["blocks", index, "subactivities"],
          }),
        );
      }
    }
  });
export type FieldDefinition = z.infer<typeof fieldDefinition>;
export type EditorBlock = z.infer<typeof blockSchema>;
export type EditorSnapshot = z.infer<typeof snapshotSchema>;
export type Metadata = z.infer<typeof metadataSchema>;
export const copyOptionsSchema = z.object({
  structure: z.boolean(),
  responsibles: z.boolean(),
  songs: z.boolean(),
  announcements: z.boolean(),
  notes: z.boolean(),
  resources: z.boolean(),
});
export type CopyOptions = z.infer<typeof copyOptionsSchema>;
export const defaultCopyOptions: CopyOptions = {
  structure: true,
  responsibles: true,
  // A copy brings no songs: the Setlist is loaded meeting by meeting.
  songs: false,
  announcements: true,
  notes: false,
  resources: true,
};
export type CatalogItem = { id: string; name: string; description?: string };
/**
 * Plan 4.3: el modo simple del ensayo no elige canciones, personas ni
 * plantillas, así que no lee el catálogo de la iglesia (que pide permiso de
 * planificación completa). Mismo tipo, sin filas.
 */
export const emptyCatalog: Catalog = {
  teams: [],
  people: [],
  roles: [],
  blockTypes: [],
  songs: [],
  announcements: [],
  messages: [],
  resources: [],
  meetingTypes: [],
  series: [],
};
export type Catalog = {
  teams: CatalogItem[];
  /** `teams`: ids of the person's teams, to tell same names apart.
   *  `blocked`: suspended or deleted account, so it is not offered.
   *  `noAccount`: nothing the app sends can reach them. */
  people: (CatalogItem & {
    teams?: string[];
    blocked?: boolean;
    noAccount?: boolean;
  })[];
  roles: (CatalogItem & { teamId: string | null })[];
  /** `lastSeconds`: what it lasted in the last meeting that used the type. */
  blockTypes: (CatalogItem & {
    fieldSchema: FieldDefinition[];
    lastSeconds?: number;
  })[];
  songs: (CatalogItem & {
    spotifyUrl?: string | null;
    youtubeUrl?: string | null;
  })[];
  announcements: CatalogItem[];
  /** `preacher`: only what this person may see of it. */
  messages: (CatalogItem & { preacher?: PreacherEntry })[];
  resources: (CatalogItem & {
    url: string | null;
    storagePath: string | null;
  })[];
  meetingTypes: CatalogItem[];
  series: CatalogItem[];
  /** Reusable blocks with their parts (E19); absent in older fixtures. */
  blockTemplates?: (CatalogItem & { definition: BlockTemplateShape })[];
};
export type BlockTemplateShape = {
  name: string;
  durationSeconds: number;
  visibility?: "public" | "internal";
  blockTypeId?: string | null;
  notes?: string;
  liveNote?: string;
  parts: {
    clientKey: string;
    title: string;
    durationSeconds: number;
    note: string;
    areaNotes: Record<string, string>;
  }[];
};
export function validateFields(
  schema: FieldDefinition[],
  values: EditorBlock["customFields"],
  error: (message: string) => void,
) {
  const defs = new Map(schema.map((f) => [f.key, f]));
  if (defs.size !== schema.length) error("Campos repetidos.");
  for (const [key, value] of Object.entries(values)) {
    const field = defs.get(key);
    if (!field) {
      error(`Campo desconocido: ${key}`);
      continue;
    }
    if (value === null || value === "") continue;
    const valid =
      field.type === "text"
        ? typeof value === "string"
        : field.type === "number"
          ? typeof value === "number"
          : field.type === "checkbox"
            ? typeof value === "boolean"
            : field.type === "select"
              ? typeof value === "string" && !!field.options?.includes(value)
              : field.type === "url"
                ? safeUrl.safeParse(value).success
                : typeof value === "string" &&
                  metadataSchema.shape.date.safeParse(value).success;
    if (!valid) error(`Revisá el campo ${field.label}.`);
  }
}
/** What an activity lasts when nothing says otherwise. */
export const DEFAULT_SECONDS = 300;
export function emptyBlock(
  name = "Nueva actividad",
  type?: Catalog["blockTypes"][number],
): EditorBlock {
  return {
    id: null,
    clientKey: crypto.randomUUID(),
    blockTypeId: type?.id ?? null,
    teamId: null,
    name: type?.name ?? name,
    durationSeconds: type?.lastSeconds ?? DEFAULT_SECONDS,
    visibility: "public",
    notes: "",
    liveNote: "",
    fieldSchema: type?.fieldSchema ?? [],
    customFields: {},
    songIds: [],
    songKeys: {},
    songLeads: {},
    songParts: {},
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    guests: [],
    parts: [],
    subactivities: [],
  };
}
// «Juan Carlos Pérez» → first name «Juan Carlos», last name «Pérez».
export function splitFullName(full: string) {
  const words = full.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { firstName: words[0] ?? "", lastName: "" };
  return {
    firstName: words.slice(0, -1).join(" "),
    lastName: words[words.length - 1],
  };
}

/** Who a select offers: not blocked accounts, unless already chosen there. */
export function offerable<T extends { id: string; blocked?: boolean }>(
  people: T[],
  chosen: Iterable<string | null> = [],
) {
  const kept = new Set(chosen);
  return people.filter((p) => !p.blocked || kept.has(p.id));
}

// Directory suggestions while typing: accent and case insensitive.
export function matchPeople<T extends { name: string }>(
  people: T[],
  query: string,
  limit = 8,
) {
  const q = searchText(query);
  if (!q) return [];
  return people.filter((p) => searchText(p.name).includes(q)).slice(0, limit);
}
export type AddGuestResult =
  | { ok: true; guests: z.infer<typeof guestSchema>[] }
  | { ok: false; reason: "full" | "duplicate" };
// Same limits as guestSchema, checked before the snapshot is saved.
export function addGuest(
  guests: z.infer<typeof guestSchema>[],
  name: string,
  role: string,
): AddGuestResult {
  const clean = name.trim().slice(0, 120);
  if (guests.length >= MAX_BLOCK_GUESTS) return { ok: false, reason: "full" };
  if (guests.some((g) => searchText(g.name) === searchText(clean)))
    return { ok: false, reason: "duplicate" };
  return {
    ok: true,
    guests: [...guests, { name: clean, role: role.trim().slice(0, 80) }],
  };
}
export const FREE_TIME_NAME = "Tiempo libre";
export function isFreeBlock(block: Pick<EditorBlock, "kind">) {
  return block.kind === "free";
}
export function isHeaderBlock(block: Pick<EditorBlock, "kind">) {
  return block.kind === "header";
}
export const HEADER_NAME = "Nueva sección";
// A section title: named, no time, nothing assigned to it.
export function headerBlock(name = HEADER_NAME): EditorBlock {
  return { ...emptyBlock(name), kind: "header", durationSeconds: 0 };
}
export function freeBlock(): EditorBlock {
  return { ...emptyBlock(FREE_TIME_NAME), kind: "free" };
}
export function reorder(blocks: EditorBlock[], key: string, target: number) {
  const source = blocks.findIndex((b) => b.clientKey === key);
  if (source < 0 || target < 0 || target >= blocks.length) return blocks;
  const result = [...blocks];
  const [moved] = result.splice(source, 1);
  result.splice(target, 0, moved);
  return result;
}
/** Inserts a block at `index` (end when omitted); a null block (cancelled
 * dialog) leaves the very same list so nothing is created or altered. */
export function insertBlockAt(
  blocks: EditorBlock[],
  block: EditorBlock | null,
  index?: number,
) {
  if (!block) return blocks;
  const at =
    index === undefined
      ? blocks.length
      : Math.min(Math.max(index, 0), blocks.length);
  return [...blocks.slice(0, at), block, ...blocks.slice(at)];
}
/** Removes a block; returns its position so the removal can be undone. */
export function removeBlock(blocks: EditorBlock[], key: string) {
  const index = blocks.findIndex((b) => b.clientKey === key);
  if (index < 0) return { blocks, removed: null, index: -1 };
  return {
    blocks: blocks.filter((b) => b.clientKey !== key),
    removed: blocks[index],
    index,
  };
}
/** What deleting a block would take with it, for the confirmation dialog.
 * Songs stay in the Library; the rest lives only in the block. Area tasks are
 * attached to the meeting and team, not to a block, so they are not listed. */
export function describeBlockContent(
  block: Pick<
    EditorBlock,
    | "songIds"
    | "notes"
    | "liveNote"
    | "parts"
    | "subactivities"
    | "guests"
    | "resourceIds"
  >,
) {
  const lines: string[] = [];
  if (block.songIds.length)
    lines.push(
      `${countLabel(block.songIds.length, "canción", "canciones")} (quedan en la Biblioteca)`,
    );
  if (block.notes.trim() || block.liveNote.trim())
    lines.push("indicaciones (se quitan con la actividad)");
  if (block.parts.length)
    lines.push(
      `${countLabel(block.parts.length, "parte (se quita", "partes (se quitan")} con la actividad)`,
    );
  if (block.subactivities.length)
    lines.push(
      `${countLabel(block.subactivities.length, "actividad en simultáneo (se quita", "actividades en simultáneo (se quitan")} con la actividad)`,
    );
  if (block.guests.length)
    lines.push(
      `${countLabel(block.guests.length, "invitado (se quita", "invitados (se quitan")} con la actividad)`,
    );
  if (block.resourceIds.length)
    lines.push(
      `${countLabel(block.resourceIds.length, "recurso", "recursos")} (se desvinculan; siguen en la Biblioteca)`,
    );
  return { empty: lines.length === 0, lines };
}
export function zonedStart(metadata: Metadata) {
  const target = Date.parse(`${metadata.date}T${metadata.startLocalTime}:00Z`);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: metadata.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const wall = (instant: number) => {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(instant)).map((p) => [p.type, p.value]),
    );
    return Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
  };
  const offsets = new Set(
    Array.from({ length: 9 }, (_, i) => {
      const instant = target + (i - 4) * 6 * 3600000;
      return wall(instant) - instant;
    }),
  );
  const candidates = [...offsets].map((offset) => target - offset);
  const matching = candidates.filter((instant) => wall(instant) === target);
  // Match PostgreSQL: standard-time (later instant) for overlaps/gaps.
  return Math.max(...(matching.length ? matching : candidates));
}
export function plannedTimes(metadata: Metadata, blocks: EditorBlock[]) {
  if (
    !metadataSchema.shape.date.safeParse(metadata.date).success ||
    !metadataSchema.shape.startLocalTime.safeParse(metadata.startLocalTime)
      .success ||
    !metadataSchema.shape.timezone.safeParse(metadata.timezone).success
  )
    return blocks.map(() => ({
      start: 0,
      end: 0,
      dayOffset: 0,
      label: "—",
      endLabel: "—",
    }));
  let cursor = zonedStart(metadata);
  const format = new Intl.DateTimeFormat("es-AR", {
    timeZone: metadata.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: metadata.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return blocks.map((b) => {
    const start = cursor;
    cursor += b.durationSeconds * 1000;
    const parts = Object.fromEntries(
      day.formatToParts(new Date(start)).map((p) => [p.type, p.value]),
    );
    const localDay = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
    );
    return {
      start,
      end: cursor,
      dayOffset: Math.round(
        (localDay - Date.parse(metadata.date + "T00:00:00Z")) / 86400000,
      ),
      label: format.format(new Date(start)),
      endLabel: format.format(new Date(cursor)),
    };
  });
}
export function copyForPreview(
  source: EditorSnapshot,
  options: CopyOptions,
  change: { title?: string; date?: string } = {},
): EditorSnapshot {
  return {
    ...source,
    meetingId: crypto.randomUUID(),
    version: 1,
    revisionId: null,
    publishedRevisionId: null,
    metadata: { ...source.metadata, ...change },
    blocks: options.structure
      ? source.blocks.map((b) => {
          return {
            ...b,
            id: null,
            clientKey: crypto.randomUUID(),
            notes: options.notes ? b.notes : "",
            customFields: options.notes ? { ...b.customFields } : {},
            songIds: [],
            songKeys: {},
            songLeads: {},
            songParts: {},
            announcementIds: options.announcements
              ? [...b.announcementIds]
              : [],
            messageIds: options.notes ? [...b.messageIds] : [],
            resourceIds: options.resources ? [...b.resourceIds] : [],
            responsibles: options.responsibles
              ? b.responsibles.map((a) => ({ ...a, assignmentId: null }))
              : [],
            // Parts keep the structure; people and notes follow the copy options.
            parts: b.parts.map((p) => ({
              ...p,
              clientKey: crypto.randomUUID(),
              personId: options.responsibles ? p.personId : null,
              note: options.notes ? p.note : "",
              areaNotes: options.notes ? { ...p.areaNotes } : {},
            })),
            subactivities: b.subactivities.map((s) => ({
              ...s,
              clientKey: crypto.randomUUID(),
              notes: options.notes ? s.notes : "",
              customFields: options.notes ? { ...s.customFields } : {},
              personId: options.responsibles ? s.personId : null,
            })),
          };
        })
      : [],
  };
}
/** The editor offers «Recargar» instead of «Reintentar» for this one. */
export const VERSION_CONFLICT_MESSAGE =
  "Otra persona modificó la reunión. Recargá antes de volver a guardar.";
export function readableError(
  error: { code?: string; message?: string } | null,
) {
  if (!error)
    return "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.";
  if (isDbError(error, "versionConflict")) return VERSION_CONFLICT_MESSAGE;
  if (isDbError(error, "publishPermissionRequired"))
    return "No tenés permiso para publicar. Pedile a quien publica que lo revise.";
  if (isDbError(error, "reviewOutOfDate"))
    return "El borrador cambió después de enviarse a revisión. Pedí que lo reenvíen (o devolvelo) antes de publicar.";
  if (isDbError(error, "draftRevisionRequired")) return DRAFT_REQUIRED_MESSAGE;
  if (isDbError(error, "noPendingReview"))
    return "Ya no hay cambios pendientes de revisión. Recargá la página.";
  if (isDbError(error, "forbidden"))
    return "No tenés permisos suficientes para editar esta reunión.";
  if (isDbError(error, "personUnavailable"))
    return "Una persona marcó que no está disponible ese día. Registrá el motivo al agregarla o quitala.";
  return "No se pudo guardar. Se restauró el estado anterior; revisá los datos. Reintentá.";
}
