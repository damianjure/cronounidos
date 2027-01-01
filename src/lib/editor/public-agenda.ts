import { z } from "zod";
import type { EditorBlock, EditorSnapshot } from "./model";

// What the public agenda shows is chosen once, when publishing (owner,
// 31/12/2026). `visibility` and `publicName` of each activity hold the answer;
// «not in the agenda» is nothing visible and no line of its own.

export const MAX_PUBLIC_LINES = 10;
/** How long before the start a line may be: doors open, coffee. */
export const MAX_MINUTES_BEFORE = 360;
/** A line with no activity behind it, in minutes from the start. */
export const publicLineSchema = z.object({
  text: z.string().trim().min(1).max(200),
  offsetMinutes: z.number().int().min(-MAX_MINUTES_BEFORE).max(1440),
});
export type PublicLine = z.infer<typeof publicLineSchema>;

const templateItem = z.object({
  name: z.string().trim().min(1).max(200),
  publicName: z.string().trim().max(200).default(""),
  show: z.boolean(),
});
/** The church's template: what is shown every time something is published. */
export const agendaTemplateSchema = z.object({
  on: z.boolean(),
  items: z.array(templateItem).max(200),
  lines: z.array(publicLineSchema).max(MAX_PUBLIC_LINES).default([]),
});
export type AgendaTemplate = z.infer<typeof agendaTemplateSchema>;

export type AgendaRow = {
  clientKey: string;
  /** Its name in the program. */
  name: string;
  free: boolean;
  show: boolean;
  /** How it reads outside; empty: its own name. */
  publicName: string;
};
export type AgendaChoice = {
  on: boolean;
  rows: AgendaRow[];
  lines: PublicLine[];
};

const sameName = (name: string) => name.trim().toLocaleLowerCase("es");

/**
 * What the publish question starts with. The first time, the template; without
 * one, what each activity already had. Publishing again keeps what was
 * published, and only the new activities follow the template. With a template,
 * an activity it does not know stays hidden until somebody chooses it.
 */
export function startingChoice(
  blocks: EditorBlock[],
  lines: PublicLine[],
  template: AgendaTemplate | null,
  published: ReadonlySet<string> | null,
): AgendaChoice {
  const known = new Map(template?.items.map((i) => [sameName(i.name), i]));
  const listed = blocks.filter((b) => b.kind !== "header");
  const was =
    published !== null &&
    (lines.length > 0 ||
      listed.some(
        (b) => published.has(b.clientKey) && b.visibility === "public",
      ));
  const rows = listed.map((block): AgendaRow => {
    const base = {
      clientKey: block.clientKey,
      name: block.name,
      free: block.kind === "free",
    };
    const item = known.get(sameName(block.name));
    if (template && !(was && published.has(block.clientKey)))
      return {
        ...base,
        show: item?.show ?? false,
        publicName: item?.publicName ?? "",
      };
    return {
      ...base,
      show: block.visibility === "public",
      publicName: block.publicName ?? "",
    };
  });
  const first = published === null;
  const chosen = first && template ? template.lines : lines;
  return {
    on: !first
      ? was
      : template
        ? template.on
        : chosen.length > 0 || rows.some((r) => r.show),
    rows,
    lines: chosen,
  };
}

const ownLines = (choice: AgendaChoice) =>
  choice.lines
    .map((l) => ({ ...l, text: l.text.trim() }))
    .filter((l) => l.text !== "");

/** The program as it is sent, with the choice written on it. */
export function withAgendaChoice(
  snapshot: EditorSnapshot,
  choice: AgendaChoice,
): EditorSnapshot {
  const rows = new Map(choice.rows.map((r) => [r.clientKey, r]));
  const lines = choice.on ? ownLines(choice) : [];
  return {
    ...snapshot,
    metadata: {
      ...snapshot.metadata,
      publicLines: lines.length ? lines : undefined,
    },
    blocks: snapshot.blocks.map((block) => {
      const row = rows.get(block.clientKey);
      if (!row) return block;
      const publicName = row.publicName.trim();
      return {
        ...block,
        visibility: choice.on && row.show ? "public" : "internal",
        publicName:
          publicName && publicName !== block.name.trim()
            ? publicName
            : undefined,
      };
    }),
  };
}

/**
 * «Usar esto en las próximas reuniones»: this choice first, and what the
 * template knew of activities this meeting does not have stays.
 */
export function rememberedTemplate(
  template: AgendaTemplate | null,
  choice: AgendaChoice,
): AgendaTemplate {
  const items = new Map<string, AgendaTemplate["items"][number]>();
  for (const row of choice.rows) {
    const key = sameName(row.name);
    const before = items.get(key);
    // Two activities with one name: if either was hidden, the next ones are.
    if (before && !before.show) continue;
    items.set(key, {
      name: row.name.trim(),
      publicName: row.publicName.trim(),
      show: row.show,
    });
  }
  for (const item of template?.items ?? [])
    if (!items.has(sameName(item.name))) items.set(sameName(item.name), item);
  return {
    on: choice.on,
    items: [...items.values()].slice(0, 200),
    lines: ownLines(choice),
  };
}

/** «Se ven 4 de 7 actividades», plus the lines of its own. */
export function agendaSummary(choice: AgendaChoice) {
  const lines = ownLines(choice).length;
  const shown = choice.rows.filter((r) => r.show).length;
  const total = choice.rows.length;
  const activities =
    shown === 0
      ? "No se ve ninguna actividad"
      : `${shown === 1 ? "Se ve" : "Se ven"} ${shown} de ${total} ${total === 1 ? "actividad" : "actividades"}`;
  return lines
    ? `${activities} y ${lines} ${lines === 1 ? "renglón tuyo" : "renglones tuyos"}`
    : activities;
}

/**
 * «11:30» for 30 minutes after an 11:00 start, and back. A time up to six hours
 * before the start is before it; any other one comes after, past midnight too.
 */
export function lineTime(start: string, offsetMinutes: number) {
  const [h, m] = start.split(":").map(Number);
  const at = (h * 60 + m + offsetMinutes + 1440) % 1440;
  return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
}
export function lineOffset(start: string, time: string) {
  const minutes = (v: string) => {
    const [h, m] = v.split(":").map(Number);
    return h * 60 + m;
  };
  const after = (minutes(time) - minutes(start) + 1440) % 1440;
  return after >= 1440 - MAX_MINUTES_BEFORE ? after - 1440 : after;
}

/**
 * The template as the settings screen edits it: what it knows, then the
 * church's activities it does not know yet. Those are hidden, as when
 * publishing; without a template they show what a new activity shows.
 */
export function templateChoice(
  template: AgendaTemplate | null,
  activities: { name: string; show: boolean }[],
): AgendaChoice {
  const rows = new Map<string, AgendaRow>();
  const add = (name: string, show: boolean, publicName = "") => {
    const key = sameName(name);
    if (key && !rows.has(key))
      rows.set(key, { clientKey: key, name, free: false, show, publicName });
  };
  for (const item of template?.items ?? [])
    add(item.name, item.show, item.publicName);
  for (const { name, show } of activities) add(name, template ? false : show);
  return {
    on: template?.on ?? true,
    rows: [...rows.values()],
    lines: template?.lines ?? [],
  };
}
