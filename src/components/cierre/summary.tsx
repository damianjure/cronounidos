import Link from "next/link";
import { summaryIsOver, type MeetingSummaryData } from "@/lib/summary-meeting";

const KIND = { critical: "Crítico", required: "Requerido", task: "Tarea" };
// Urgency is the one accent of this screen (red and amber); the rest is gray.
const TONE = { critical: "alert", required: "pending", task: undefined };

export function SummaryAttention({
  summary,
  missingLeads,
}: {
  summary: MeetingSummaryData;
  missingLeads: string[];
}) {
  return (
    <section className="panel" aria-labelledby="attention-title">
      <h2 id="attention-title">Necesitan atención</h2>
      {!summaryIsOver(summary.status) &&
      (summary.attention.length > 0 || missingLeads.length > 0) ? (
        <ul className="member-list">
          {summary.attention.map((a, i) => (
            <li key={`${i}-${a.kind}-${a.label}`} className="home-assignment">
              <div>
                <span className="pill" data-tone={TONE[a.kind]}>
                  {KIND[a.kind]}
                </span>{" "}
                {a.label}
              </div>
            </li>
          ))}
          {missingLeads.map((team) => (
            <li key={`lead-${team}`} className="home-assignment">
              <div>
                <span className="pill">Pendiente</span> Falta elegir responsable
                · {team}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nada pendiente en esta reunión.</p>
      )}
    </section>
  );
}

export function SummaryPositions({
  positions: p,
}: {
  positions: MeetingSummaryData["positions"];
}) {
  return (
    <p>
      Sin asignar {p.unassigned} · Pendientes {p.pending} · Confirmados{" "}
      {p.confirmed} de {p.total}
    </p>
  );
}

export function SummaryTasks({
  tasks: t,
}: {
  tasks: MeetingSummaryData["tasks"];
}) {
  return (
    <p>
      Necesarias hechas {t.requiredDone} de {t.required} · Sin encargado{" "}
      {t.unclaimed}
    </p>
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
    <p>
      {state === "running"
        ? "En vivo ahora."
        : state === "finished"
          ? `Reunión terminada${closedBy ? `. Cerró ${closedBy}` : ""}.`
          : state === "interrupted"
            ? "El vivo quedó interrumpido: hay que retomarlo desde en vivo."
            : "Todavía no empezó."}
      {href && (
        <>
          {" "}
          <Link href={href}>Abrir en vivo</Link>
        </>
      )}
    </p>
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
          <h3>Puestos</h3>
          <SummaryPositions positions={p} />
          <h3>Tareas</h3>
          <SummaryTasks tasks={t} />
          <h3>Vivo</h3>
          <SummaryLive summary={summary} />
        </>
      )}
    </section>
  );
}
