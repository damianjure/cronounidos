import { requestList } from "./music/repertoire";

/** «Pedidos»: what I have to answer, what I asked and wait for, what is closed. */
export type RequestFolder = "me-piden" | "pedi" | "resueltos";

type RequestRow = ReturnType<typeof requestList.parse>[number];
/** Whether a pending request waits for the reader's answer. */
export const asksMe = (r: RequestRow) => r.canAnswer && !(r.mine && !r.alone);

/**
 * «Me piden» is what I can answer, except my own request when the team has
 * somebody else to answer it. «Pedí yo» is every other pending request (an
 * Admin or Producción also sees other people's requests there).
 */
export function requestsIn(
  rows: RequestRow[],
  folder: RequestFolder,
): RequestRow[] {
  if (folder === "resueltos") return rows.filter((r) => r.state === "answered");
  return rows.filter(
    (r) => r.state === "pending" && asksMe(r) === (folder === "me-piden"),
  );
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
