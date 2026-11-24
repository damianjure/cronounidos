import Link from "next/link";
import { timeLabel } from "@/lib/date-label";
import { songsSummary, type integranteView } from "@/lib/live/now-next";

// En vivo for someone who only follows the meeting (screen 9): what is on now,
// «Te toca» and the whole program. Plain markup, no hooks: the page feeds it.
export function LiveFollow({
  meetingId,
  view,
  finished,
  closedAt,
  timezone,
  songs,
  showSummary,
}: {
  meetingId: string;
  view: ReturnType<typeof integranteView> | null;
  finished: boolean;
  closedAt: string | null;
  timezone: string;
  songs: string[];
  showSummary: boolean;
}) {
  const clock = (instant: number) => timeLabel(instant, timezone);
  if (finished)
    return (
      <section className="follow-closed" aria-label="Reunión terminada">
        <p>
          <strong>
            Esta reunión terminó
            {closedAt ? ` a las ${clock(Date.parse(closedAt))}` : ""}.
          </strong>{" "}
          Gracias por servir.
        </p>
        {showSummary && (
          <Link
            className="list-action"
            href={`/cronograma/${meetingId}/resumen`}
          >
            Ver resumen ›
          </Link>
        )}
      </section>
    );
  if (!view) return null;
  return (
    <>
      <section
        className="follow-now"
        aria-label="Ahora"
        data-state={view.status}
      >
        <p className="follow-tag">
          {view.status === "interrupted" ? "Interrumpida" : "Ahora"}
        </p>
        <h2>
          {view.status === "interrupted"
            ? "La jornada está interrumpida"
            : (view.now?.name ??
              (view.status === "ready"
                ? "Todavía no empezó"
                : "Entre actividades"))}
        </h2>
        {view.now && view.status === "running" && (
          <p className="follow-left">
            {view.now.overtime
              ? "se pasó del tiempo previsto"
              : `quedan ${view.now.remainingMinutes} min`}
          </p>
        )}
        <Link className="list-action" href={`/en-vivo/${meetingId}`}>
          Abrir en vivo ›
        </Link>
      </section>
      {view.turn && (
        <section className="follow-turn" aria-label="Te toca">
          <p className="follow-tag">
            Te toca · {clock(view.turn.startsAt)}
            {view.status === "running"
              ? ` · en ${view.turn.inMinutes} min`
              : ""}
          </p>
          <h2>
            {view.turn.name}
            {view.turn.role ? ` · ${view.turn.role}` : ""}
          </h2>
          {songsSummary(songs) && (
            <p className="muted">{songsSummary(songs)}</p>
          )}
        </section>
      )}
      <details className="follow-program">
        <summary>Ver todo el programa</summary>
        <ol>
          {view.program.map((b) => (
            <li
              key={b.id}
              data-state={b.status}
              data-current={b.current || undefined}
            >
              <time>{clock(b.at)}</time>
              <span>
                {b.name}
                {b.mine && <small> · Vos</small>}
              </span>
              <small>
                {b.current
                  ? "Ahora"
                  : b.status === "finished"
                    ? "Hecho"
                    : b.mine
                      ? "Te toca"
                      : ""}
              </small>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
