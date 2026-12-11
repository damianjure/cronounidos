import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import type { AttentionRow } from "@/lib/meeting-summary-attention";
import { summaryIsOver, type MeetingSummaryData } from "@/lib/summary-meeting";

export function SummaryAttention({
  summary,
  rows,
}: {
  summary: MeetingSummaryData;
  rows: AttentionRow[];
}) {
  return (
    <section
      className="panel summary-attention"
      aria-labelledby="attention-title"
    >
      <h2 id="attention-title">Necesitan atención</h2>
      {!summaryIsOver(summary.status) && rows.length > 0 ? (
        <ul className="tap-list">
          {rows.map((row) => (
            <li key={row.key} className="tap-row">
              <Link href={row.href}>
                <span className="pill" data-tone={row.tone}>
                  {row.label}
                </span>
                <span className="tap-row-text">
                  <strong>{row.title}</strong>
                  {row.team && <small>{row.team}</small>}
                </span>
                <ChevronRight
                  size={18}
                  aria-hidden="true"
                  className="tap-row-arrow"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nada pendiente en esta reunión.</p>
      )}
    </section>
  );
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * «Puestos» and «Tareas» as two tiles (the ones of the closed face): a small
 * label, the big «confirmed/total», one short line, and a link to where it is
 * managed. A zero count is not drawn.
 */
export function SummaryTiles({
  summary,
  personasHref,
  tasksHref,
}: {
  summary: MeetingSummaryData;
  personasHref?: string;
  tasksHref?: string;
}) {
  const { positions: p, tasks: t } = summary;
  // The whole tile is the one link (or a plain tile when there is no target).
  const tile = (
    label: string,
    href: string | undefined,
    children: ReactNode,
  ) => {
    const body = (
      <>
        <span className="summary-tile-label">{label}</span>
        {children}
        {href && (
          <ChevronRight
            size={18}
            aria-hidden="true"
            className="summary-tile-arrow"
          />
        )}
      </>
    );
    return href ? (
      <Link className="summary-tile" href={href}>
        {body}
      </Link>
    ) : (
      <div className="summary-tile">{body}</div>
    );
  };
  return (
    <div className="recap-stats summary-tiles">
      {tile(
        "Puestos",
        personasHref,
        <>
          <strong>
            {p.confirmed}/{p.total}
          </strong>
          <span className="summary-tile-line">
            {p.pending > 0 && (
              <span className="pill" data-tone="pending">
                {plural(p.pending, "pendiente", "pendientes")}
              </span>
            )}
            {p.unassigned > 0 && (
              <span
                className="pill"
                data-tone={p.criticalUnassigned > 0 ? "alert" : "pending"}
              >
                {p.unassigned} sin asignar
              </span>
            )}
          </span>
        </>,
      )}
      {tile(
        "Tareas",
        tasksHref,
        <>
          <strong>
            {t.requiredDone}/{t.required}
          </strong>
          <span className="summary-tile-line muted">
            necesarias hechas
            {t.unclaimed > 0 && ` · ${t.unclaimed} sin encargado`}
          </span>
        </>,
      )}
    </div>
  );
}

export function SummaryLive({
  summary,
  href,
}: {
  summary: MeetingSummaryData;
  href?: string;
}) {
  const state = summary.live;
  const closedBy = summary.scope === "team" ? null : summary.closedBy;
  return (
    <>
      <p>
        {state === "running"
          ? "En vivo ahora."
          : state === "finished"
            ? `Reunión terminada${closedBy ? `. Cerró ${closedBy}` : ""}.`
            : state === "interrupted"
              ? "El vivo quedó interrumpido: hay que retomarlo desde en vivo."
              : "Todavía no empezó."}
      </p>
      {href && (
        <p>
          <Link className="button button-outline" href={href}>
            Abrir en vivo
          </Link>
        </p>
      )}
    </>
  );
}

export function SummaryProgramLinks({
  id,
  canEdit,
}: {
  id: string;
  canEdit: boolean;
}) {
  return (
    <p>
      <Link className="button button-outline" href={`/cronograma/${id}/ver`}>
        Ver cronograma
      </Link>{" "}
      {canEdit && (
        <Link className="button button-outline" href={`/cronograma/${id}`}>
          Editar
        </Link>
      )}
    </p>
  );
}

export function TeamRecap({ summary }: { summary: MeetingSummaryData }) {
  const over = summaryIsOver(summary.status);
  const { positions: p, tasks: t } = summary;
  return (
    <section className="panel" aria-labelledby="team-recap-title">
      <h2 id="team-recap-title">Recap de tu equipo</h2>
      {over ? (
        <>
          <p>
            {p.confirmed} de {p.total} puestos confirmados
          </p>
          {t.required > 0 && (
            <p>
              {t.requiredDone} de {t.required} tareas necesarias hechas
            </p>
          )}
        </>
      ) : (
        <>
          <SummaryTiles summary={summary} />
          <h3>En vivo</h3>
          <SummaryLive summary={summary} />
        </>
      )}
    </section>
  );
}
