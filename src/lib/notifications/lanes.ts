import {
  canRespond,
  type AssignmentNotice,
  type NoticeKind,
} from "@/lib/notifications/model";

/**
 * Avisos, de lo que pide una decisión a lo que solo informa:
 * - `decide`: hay que responder acá (confirmar la asignación o aprobar un
 *   cambio pendiente).
 * - `card`: informa, pero el aviso trae una acción propia (cambiar la
 *   respuesta, proponer un reemplazo) y sigue siendo tarjeta.
 * - `row`: solo informa; ocupa una fila.
 */
export type NoticeLane = "decide" | "card" | "row";

export type LaneContext = {
  /** Only the newest notice of an assignment offers an answer. */
  newest: boolean;
  /** The assignment is still waiting for an answer from this person. */
  waiting: boolean;
  /** A swap request on this assignment is still pending. */
  swapPending: boolean;
  /** The meeting was cancelled: the notice only informs. */
  cancelled?: boolean;
};

export function noticeLane(
  kind: NoticeKind,
  hasAssignment: boolean,
  ctx: LaneContext,
): NoticeLane {
  if (ctx.cancelled) return "row";
  if (kind === "planner_swap_request" && hasAssignment)
    return ctx.swapPending ? "decide" : "card";
  if (hasAssignment && canRespond(kind) && ctx.newest)
    return ctx.waiting ? "decide" : "card";
  return "row";
}

export type NoticeFilter = "sin-leer" | "todos";

/** Unread by default, or everything when there is nothing unread. */
export function noticeFilter(
  param: string | undefined,
  unread: number,
): NoticeFilter {
  if (param === "todos") return "todos";
  if (param === "sin-leer") return "sin-leer";
  return unread > 0 ? "sin-leer" : "todos";
}

export function keepNotice(
  filter: NoticeFilter,
  notice: Pick<AssignmentNotice, "read_at">,
) {
  return filter === "todos" || !notice.read_at;
}
