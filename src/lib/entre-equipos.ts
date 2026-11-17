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
