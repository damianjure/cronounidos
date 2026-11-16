import { dateLabel } from "@/lib/date-label";
const statuses = ["draft", "published", "finished", "cancelled"] as const;
export type MeetingStatus = (typeof statuses)[number];
type Params = Record<string, string | string[] | undefined>;
/** ADM-13: the one place that names the organisation's time zone. */
export const ARGENTINA_ZONE = "America/Argentina/Buenos_Aires";
export function argentinaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: ARGENTINA_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key)!.value)
    .join("-");
}
export function listFilters(params: Params, now = new Date()) {
  const page =
    typeof params.page === "string" && /^[1-9]\d{0,2}$/.test(params.page)
      ? Number(params.page)
      : 1;
  return {
    view:
      params.view === "history" ? ("history" as const) : ("upcoming" as const),
    status:
      typeof params.status === "string" &&
      statuses.includes(params.status as MeetingStatus)
        ? (params.status as MeetingStatus)
        : ("all" as const),
    q: typeof params.q === "string" ? params.q.trim().slice(0, 100) : "",
    page,
    today: argentinaDate(now),
  };
}
export function escapeSearch(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
export function listHref(filters: ReturnType<typeof listFilters>, page = 1) {
  const query = new URLSearchParams({ view: filters.view });
  if (filters.q) query.set("q", filters.q);
  if (filters.status !== "all") query.set("status", filters.status);
  if (page > 1) query.set("page", String(page));
  return `/cronograma?${query}`;
}
export function isSectionActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}
export function statusLabel(status: string) {
  return status === "published"
    ? "Publicada"
    : status === "cancelled"
      ? "Cancelada"
      : status === "finished"
        ? "Finalizada"
        : "Borrador";
}
export function liveLabel(status: string) {
  return status === "finished" ? "Ver ejecución" : "Modo en vivo";
}
export function stateHint(status: string) {
  return status === "published"
    ? "Visible para el equipo."
    : status === "cancelled"
      ? "No se va a realizar."
      : status === "finished"
        ? "Ya se realizó."
        : "Solo la ven quienes la editan.";
}

// The title often already carries the date ("ENP 2026 · Viernes 6 de
// noviembre"); repeating it below reads as a duplicate.
export function titleHasDate(title: string, date: string) {
  const day = String(Number(date.slice(8, 10)));
  const month = dateLabel(date).toLowerCase().split(" de ")[1]?.split(" ")[0];
  const t = title.toLowerCase();
  return (
    Boolean(month) && t.includes(month!) && new RegExp(`\\b${day}\\b`).test(t)
  );
}
