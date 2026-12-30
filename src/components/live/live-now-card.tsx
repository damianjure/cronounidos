"use client";
// «Ahora»: the running activity, its time and, once closed, the summary.
import Link from "next/link";
import { type LiveSnapshot } from "@/lib/live/model";
import { closingOffsetLabel, timerCaption } from "@/lib/live/presentation";
import { LiveNotes } from "@/components/live/live-notes";
import { useActivityTone, useTeamTone } from "@/components/activity-capsule";
import type { LiveView } from "./live-view";

export function LiveNowCard({
  snapshot,
  view,
  online,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  online: boolean;
}) {
  const {
    canStartClose,
    focus,
    active,
    finished,
    interrupted,
    allDone,
    clock,
    heading,
    overtime,
    timerText,
    status,
    nowTag,
    rhythm,
    progress,
    partNow,
  } = view;
  const tone = useActivityTone();
  const teamTone = useTeamTone();
  const activeTone =
    active &&
    tone({
      name: active.name,
      free: focus.free,
      teams: active.people.map((p) => p.team),
    });
  // The team named is the one the band is painted with.
  const activeTeam = active?.people.find(
    (p) => p.team && teamTone(p.team) === activeTone,
  )?.team;
  return (
    <section
      className="live-band live-now"
      data-team={activeTone ?? undefined}
      data-stale={!online || undefined}
      data-active={!!active || undefined}
      data-overtime={overtime || undefined}
      data-free={focus.free || undefined}
      aria-label="Actividad en curso"
    >
      {(active || interrupted) && (
        <p className="live-tag">
          {nowTag}
          {!focus.free && activeTeam ? ` · ${activeTeam}` : ""}
        </p>
      )}
      <h2>{heading}</h2>
      {allDone && !canStartClose && (
        <p className="muted" data-testid="live-all-done-note">
          Lo cierra el Coordinador de reunión o Admin.
        </p>
      )}
      {finished && snapshot.closedAt && (
        <>
          <dl className="live-facts">
            <dt>Cierre real</dt>
            <dd>{clock(Date.parse(snapshot.closedAt))}</dd>
            {snapshot.closedBy && (
              <>
                <dt>Cerró</dt>
                <dd>{snapshot.closedBy}</dd>
              </>
            )}
            <dt>Actividades</dt>
            <dd>
              {
                snapshot.blocks.filter(
                  (b) => b.actualStart && b.kind !== "free",
                ).length
              }{" "}
              de {snapshot.blocks.filter((b) => b.kind !== "free").length}{" "}
              ejecutadas
            </dd>
            <dt>Cierre respecto al plan</dt>
            <dd>
              {closingOffsetLabel(
                (Date.parse(snapshot.closedAt) -
                  (snapshot.blocks.length
                    ? Math.max(
                        ...snapshot.blocks.map(
                          (b) =>
                            Date.parse(b.plannedStart) +
                            b.durationSeconds * 1000,
                        ),
                      )
                    : Date.parse(snapshot.closedAt))) /
                  1000,
              )}
            </dd>
          </dl>
          {/* On a phone neither «Reunión» nor the bottom bar is
                        drawn here: without this the closing is four taps away. */}
          <Link
            className="button button-primary"
            href={`/cronograma/${snapshot.meetingId}/cierre`}
          >
            Ir al cierre
          </Link>
        </>
      )}
      {active && (
        <>
          {/* The operator reads what is left, not what has passed;
                        data-long (hours shown) shrinks it to fit one line. */}
          <p
            className="live-timer"
            data-state={status?.state}
            data-long={timerText.split(":").length > 2 || undefined}
            aria-label={overtime ? "Tiempo excedido" : "Tiempo restante"}
          >
            {timerText}
          </p>
          {/* Each fact wraps as a unit so a label never strands from its value. */}
          <p className="live-timer-caption">
            {timerCaption({
              online,
              overtime,
              remainingSeconds: focus.remainingSeconds,
              overtimeSeconds: focus.overtimeSeconds,
              planSeconds: active.durationSeconds,
              elapsedSeconds: active.elapsedSeconds,
            })}
            {focus.resumesAt && (
              <>
                {" "}
                · <span>se retoma a las {clock(focus.resumesAt)}</span>
              </>
            )}
          </p>
          {active.parts.length > 0 && (
            <p className="live-part" aria-label="Parte en curso">
              Parte{" "}
              {Math.max(
                1,
                active.parts.findIndex((p) => p.id === partNow?.id) + 1,
              )}{" "}
              de {active.parts.length}
              {partNow ? ` · ${partNow.title}` : ""}
              {partNow?.personName ? ` · ${partNow.personName}` : ""}
            </p>
          )}
          {!snapshot.canOperate && <LiveNotes block={active} />}
          <div className="live-progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </div>
          {rhythm && (
            <p className="live-deviation" aria-label="Ritmo">
              {rhythm}
            </p>
          )}
        </>
      )}
    </section>
  );
}
