import type { SupabaseClient } from "@supabase/supabase-js";
import { loadNavContext } from "./nav-context";
import { isProducer, type NavContext } from "./nav";
import { requestList } from "./music/repertoire";
import { noteList, type TeamNote } from "./team-notes";

/**
 * «Entre equipos»: one screen with a Notas tab and a Pedidos tab.
 * Which tabs a person sees mirrors the menu rules in navigationFor (nav.ts):
 * - Notas: anyone in a team, and Programa Responsable / Admin.
 * - Pedidos: anyone who is not an Integrante (an Integrante is a person whose
 *   only roles are Colabora / Solo ve in a team).
 * This only chooses what to show; pages and RPCs still enforce permissions.
 * A person with a single tab gets no tab bar: the screen is just that list.
 * Without a role context (it failed to load) both tabs stay, like the legacy menu.
 */
export type EntreEquiposTab = "notas" | "pedidos";

export function visibleTabs(
  context: NavContext | null,
): Record<EntreEquiposTab, boolean> {
  if (!context) return { notas: true, pedidos: true };
  const producer = isProducer(context);
  const programStaff =
    context.programLevel === "responsible" ||
    context.programLevel === "collaborator";
  const hasArea = context.areas.length > 0;
  const responsible = context.areas.some((a) => a.level === "responsible");
  const member =
    hasArea &&
    !producer &&
    !responsible &&
    !programStaff &&
    context.special !== "consulta";
  return { notas: hasArea || producer, pedidos: !member };
}

/** Notas counts what is unread in the inbox (archived notes do not nag). */
export const unreadNotes = (notes: TeamNote[]) =>
  notes.filter((n) => n.unread && !n.archived).length;

type RequestRow = ReturnType<typeof requestList.parse>[number];
/** Pedidos counts the pending requests this person has to answer. */
export const pendingToAnswer = (rows: RequestRow[]) =>
  rows.filter((r) => r.state === "pending" && r.canAnswer).length;

export type TabsState = {
  /** The current tab is always shown, even when the role would hide it (a link from a notice). */
  tabs: EntreEquiposTab[];
  counts: Partial<Record<EntreEquiposTab, number>>;
};

/**
 * Tabs and counts for the screen. The page already has its own list; the other
 * tab's count is read here, and a failed read just leaves that number out.
 */
export async function loadTabs(
  client: SupabaseClient,
  orgId: string,
  userId: string,
  current: EntreEquiposTab,
  own: { notes?: TeamNote[]; requests?: RequestRow[] },
): Promise<TabsState> {
  const context = await loadNavContext(client, orgId, userId).catch(() => null);
  const visible = visibleTabs(context);
  visible[current] = true;
  const counts: TabsState["counts"] = {};
  let notes = own.notes;
  let requests = own.requests;
  if (visible.notas && !notes) {
    const r = await client.rpc("list_team_notes", { p_org: orgId });
    const p = noteList.safeParse(r.data);
    if (!r.error && p.success) notes = p.data;
  }
  if (visible.pedidos && !requests) {
    const r = await client.rpc("list_requests");
    const p = requestList.safeParse(r.data);
    if (!r.error && p.success) requests = p.data;
  }
  if (visible.notas && notes) counts.notas = unreadNotes(notes);
  if (visible.pedidos && requests) counts.pedidos = pendingToAnswer(requests);
  const tabs = (["notas", "pedidos"] as const).filter((t) => visible[t]);
  return { tabs, counts };
}

/** «Notas»: the three folders of the wireframe (screen 10). */
export type NoteFolder = "bandeja" | "enviadas" | "archivadas";

/** `?ver=` picks the folder; the old `?archivadas=1` link keeps working. */
export function noteFolder(query: {
  ver?: string;
  archivadas?: string;
}): NoteFolder {
  if (query.ver === "enviadas") return "enviadas";
  if (query.ver === "archivadas" || query.archivadas === "1")
    return "archivadas";
  return "bandeja";
}

/** Bandeja = everything not archived; Enviadas = what I wrote and did not archive. */
export function notesIn(notes: TeamNote[], folder: NoteFolder): TeamNote[] {
  if (folder === "archivadas") return notes.filter((n) => n.archived);
  if (folder === "enviadas") return notes.filter((n) => n.mine && !n.archived);
  return notes.filter((n) => !n.archived);
}

/** «Pedidos»: what I have to answer, what I asked and wait for, what is closed. */
export type RequestFolder = "me-piden" | "pedi" | "resueltos";

export function requestFolder(query: {
  ver?: string;
  respondidos?: string;
}): RequestFolder | null {
  if (query.ver === "pedi") return "pedi";
  if (query.ver === "resueltos" || query.respondidos === "1")
    return "resueltos";
  if (query.ver === "me-piden") return "me-piden";
  return null;
}

/**
 * The request list does not say who sent each row, so «Pedí yo» is every
 * pending request I cannot answer (an Admin or Producción also sees other
 * people's requests there).
 */
export function requestsIn(
  rows: RequestRow[],
  folder: RequestFolder,
): RequestRow[] {
  if (folder === "resueltos") return rows.filter((r) => r.state === "answered");
  if (folder === "pedi")
    return rows.filter((r) => r.state === "pending" && !r.canAnswer);
  return rows.filter((r) => r.state === "pending" && r.canAnswer);
}

/** With no folder chosen: what I owe first, then what I wait for. */
export function defaultRequestFolder(rows: RequestRow[]): RequestFolder {
  if (requestsIn(rows, "me-piden").length) return "me-piden";
  if (requestsIn(rows, "pedi").length) return "pedi";
  return "me-piden";
}

/** «hace 2 h», «ayer», «hace 3 días»; older than a week is left to the caller. */
export function agoLabel(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.max(0, Math.floor((now - then) / 60000));
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "ayer";
  return days < 7 ? `hace ${days} días` : "";
}
