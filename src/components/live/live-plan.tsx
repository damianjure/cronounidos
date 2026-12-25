"use client";
// «Planificado vs. real»: every activity with its plan and what happened.
import { durationLabel, type LiveSnapshot } from "@/lib/live/model";
import { startOffsetLabel } from "@/lib/live/presentation";
import { freeTimeLabel } from "@/lib/agenda/model";
import type { LiveView } from "./live-view";

export function LivePlan({
  snapshot,
  view,
  mobileLayout,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  mobileLayout: boolean;
}) {
  const { timing, active, next, finished, clock, nextTag } = view;
  const done = finished
    ? []
    : timing.blocks.filter((b) => b.status === "finished");
  const rest = finished
    ? timing.blocks
    : timing.blocks.filter((b) => b.status !== "finished");
  const row = (b: (typeof timing.blocks)[number]) => {
    const role =
      b.id === active?.id ? "now" : b.id === next?.id ? "next" : undefined;
    return (
      <li
        key={b.id}
        className="live-row"
        data-focus={role}
        aria-current={b.id === snapshot.activeBlockId ? "step" : undefined}
      >
        <h3>
          {b.kind === "free" ? freeTimeLabel(b.name) : b.name}
          {role && (
            <span className="live-tag">
              {role === "now" ? "Ahora" : nextTag}
            </span>
          )}
        </h3>
        <p>
          {b.status === "running"
            ? "En curso"
            : b.status === "finished"
              ? "Finalizada"
              : finished
                ? "No ejecutada"
                : "Pendiente"}
        </p>
        <p>
          Previsto: {clock(Date.parse(b.plannedStart))} —{" "}
          {clock(Date.parse(b.plannedStart) + b.durationSeconds * 1000)}
        </p>
        <dl className="live-facts">
          <dt>Real</dt>
          <dd>
            {b.actualStart
              ? `${clock(Date.parse(b.actualStart))} – ${b.actualEnd ? clock(Date.parse(b.actualEnd)) : "en curso"}`
              : finished
                ? "No ejecutada"
                : "No iniciada"}
          </dd>
          {b.actualStart && (
            <>
              <dt>Duración</dt>
              <dd>{durationLabel(b.elapsedSeconds)}</dd>
              <dt>Inicio respecto al plan</dt>
              <dd>{startOffsetLabel(b.deviationSeconds)}</dd>
            </>
          )}
        </dl>
        {b.status === "pending" && !finished && (
          <p>Inicio estimado: {clock(b.estimatedStart)}</p>
        )}
      </li>
    );
  };
  return (
    <section className="panel live-plan" aria-label="Ejecución de actividades">
      <details open={!mobileLayout} className="live-plan-fold">
        <summary>
          <strong>Planificado vs. real</strong>
        </summary>
        <p className="muted">Versión operativa {snapshot.version}</p>
        {done.length > 0 && (
          <details>
            <summary>
              {done.length} finalizada{done.length === 1 ? "" : "s"}
            </summary>
            <ol className="member-list">{done.map(row)}</ol>
          </details>
        )}
        <ol className="member-list">{rest.map(row)}</ol>
      </details>
    </section>
  );
}
