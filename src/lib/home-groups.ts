import { SUMMARY_ROWS } from "@/lib/list-cuts";
// Inicio in three blocks: «Ahora» (one card), «Para hacer» (at most five rows)
// and «Tus fechas». Pure decisions only; the page owns the data and the
// permissions, so nothing here changes what a role sees.
import type { BandejaItem } from "./bandeja";

/** «Para hacer» shows at most this many rows (simplificar por rol, etapa F). */
export const FOR_YOU_LIMIT = SUMMARY_ROWS;

/**
 * The first row of «Para hacer»: how many things wait for an answer, from the
 * same list as the Bandeja's number. `null` is a read that failed: it says so
 * and never shows a number. Nothing waiting draws no row. When the cards above
 * already show some of them (`shownAbove`: how many, or true for one), the row
 * counts only the rest.
 */
export function bandejaRow(
  pending: number | null,
  shownAbove: boolean | number = 0,
) {
  const shown = Number(shownAbove);
  const rest = pending === null ? null : pending - shown;
  if (rest !== null && rest <= 0) return null;
  const more = shown > 0 ? " más" : "";
  return {
    tag: "Bandeja",
    label:
      rest === null
        ? "No pudimos leer lo que espera tu respuesta"
        : rest === 1
          ? `1 cosa${more} espera tu respuesta`
          : `${rest} cosas${more} esperan tu respuesta`,
    action: "Ver",
    description: "Abrir la Bandeja",
    href: "/bandeja",
  };
}

type StaffRow = {
  key: "pedido" | "turno" | "otras";
  count: number;
  title: string;
  detail: string;
  href: string;
};

const joined = (words: string[]) =>
  words.length > 1
    ? `${words.slice(0, -1).join(", ")} y ${words.at(-1)}`
    : (words[0] ?? "");

/**
 * «Para hacer» for Coordinación and Admin: the Bandeja's own list told as a
 * few rows, so they add up to its number by construction. `covered` is how
 * many of those items a card above the rows already asks for.
 */
export function staffRows({
  items,
  covered,
  requests,
  turnPost,
  day,
}: {
  items: BandejaItem[];
  covered: number;
  requests: { id: string; to: string; body: string; date: string }[];
  /** The person's post in a meeting of theirs, if known. */
  turnPost: (meetingId: string) => string | null | undefined;
  day: (iso: string) => string;
}): StaffRow[] {
  const asked = items.filter((i) => i.kind === "pedido").length;
  const turns = items.filter((i) => i.kind === "turno");
  const rest = items.length - asked - turns.length - covered;
  const rows: StaffRow[] = [];
  if (asked > 0) {
    const [first] = requests;
    const one = asked === 1 && first;
    const body = one && first.body.trim();
    rows.push({
      key: "pedido",
      count: asked,
      title: one ? `Pedido para ${first.to}` : "Pedidos sin responder",
      detail: body
        ? `«${body.length > 60 ? `${body.slice(0, 59).trimEnd()}…` : body}» · ${day(first.date)}`
        : `Para ${joined([...new Set(requests.map((r) => r.to))])}`,
      href: one
        ? `/bandeja?tab=responder#pedido-${first.id}`
        : "/bandeja?tab=responder",
    });
  }
  if (turns.length > 0) {
    const ids = turns.map((t) => t.key.slice("turno-".length));
    const posts = [...new Set(ids.map(turnPost))];
    const dates = [
      ...new Set(turns.flatMap((t) => (t.date ? [day(t.date)] : []))),
    ];
    const shown =
      dates.length > 3
        ? `${dates.slice(0, 3).join(", ")} y ${dates.length - 3} más`
        : joined(dates);
    rows.push({
      key: "turno",
      count: turns.length,
      title:
        turns.length === 1
          ? "Fecha tuya sin responder"
          : "Fechas tuyas sin responder",
      detail: [shown, posts.length === 1 ? posts[0] : null]
        .filter(Boolean)
        .join(" · "),
      href:
        ids.length === 1
          ? `/bandeja?tab=responder&meeting=${ids[0]}`
          : "/bandeja?tab=responder",
    });
  }
  if (rest > 0) {
    const others = rows.length + covered > 0;
    rows.push({
      key: "otras",
      count: rest,
      title:
        rest === 1
          ? others
            ? "Otra respuesta pendiente"
            : "Respuesta pendiente"
          : others
            ? "Otras respuestas pendientes"
            : "Respuestas pendientes",
      detail: "En Bandeja",
      href: "/bandeja",
    });
  }
  return rows;
}

/** The first FOR_YOU_LIMIT items, the total for the title and how many are left. */
export function forYou<T>(items: T[]) {
  return {
    shown: items.slice(0, FOR_YOU_LIMIT),
    total: items.length,
    more: Math.max(0, items.length - FOR_YOU_LIMIT),
  };
}

export type AhoraKind =
  | "live"
  | "respond"
  | "open-posts"
  | "team"
  | "participation"
  | "preparing"
  | "prepare-new"
  | "permissions-failed"
  | "up-to-date";

/**
 * The one card of «Ahora»: the first that applies, in this order — meeting in
 * progress, the person's own assignment to confirm, a post of their team to fill
 * in a draft (after a vacancy of the team in a sooner meeting), something that asks for an
 * answer (invitations, proposals and pending requests), the team's staffing,
 * the next meeting, then «Estás al día». Never «Estás al día» above a pending
 * list or when a required read failed.
 */
export function ahoraKind(input: {
  live: boolean;
  /** Invitations, Responsable proposals, rehearsal invitations and requests to answer. */
  responses: number;
  showsAssignment: boolean;
  /** Posts of a draft that the person's team was asked for and nobody holds yet. */
  openPosts?: boolean;
  /** A team Responsable with the team's staffing for the next meeting. */
  teamStaffing?: boolean;
  /** That staffing has a vacancy in a meeting before the draft's. */
  teamSooner?: boolean;
  /** Next meeting for those who edit, follow area progress or serve as Pastor. */
  preparing: boolean;
  canEdit: boolean;
  permissionsFailed: boolean;
  forYouTotal: number;
  /** Assignments, upcoming meetings or requests could not be read: never «al día». */
  readFailed: boolean;
}): AhoraKind | null {
  if (input.live) return "live";
  if (input.showsAssignment) return "participation";
  if (input.openPosts)
    return input.teamStaffing && input.teamSooner ? "team" : "open-posts";
  if (input.responses > 0) return "respond";
  if (input.teamStaffing) return "team";
  if (input.preparing) return "preparing";
  if (input.permissionsFailed) return "permissions-failed";
  if (input.canEdit) return "prepare-new";
  if (input.forYouTotal === 0 && !input.readFailed) return "up-to-date";
  return null;
}
