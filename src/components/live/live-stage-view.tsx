"use client";
// The stage view: what is read from across the room.
import type { ReactNode, RefObject } from "react";
import { LogOut } from "lucide-react";
import { timeLabel } from "@/lib/date-label";
import {
  durationLabel,
  minutesLabel,
  type LiveSnapshot,
} from "@/lib/live/model";
import { stageRhythmState } from "@/lib/live/presentation";
import { guestLabel } from "@/lib/agenda/model";
import { partIndicator } from "@/lib/program/parts";
import { stageNextNote } from "@/lib/live/stage-note";
import type { liveMenu } from "@/lib/live/menu";
import { StageMessage } from "./stage-message";
import { useActivityTone } from "@/components/activity-capsule";
import type { LiveView } from "./live-view";

export function LiveStageView({
  stageDialog,
  closeStage,
  onCancel,
  snapshot,
  now,
  view,
  menu,
  error,
  actions,
}: {
  stageDialog: RefObject<HTMLDialogElement | null>;
  closeStage: () => void;
  /** Android's Back and Escape, before the view closes. */
  onCancel: (event: { preventDefault: () => void }) => void;
  snapshot: LiveSnapshot;
  now: number;
  view: LiveView;
  menu: ReturnType<typeof liveMenu>;
  /** Why the last command did not go through. */
  error: string | null;
  /** The console's own bar; false for whoever only watches (VIVO-7). */
  actions: ReactNode;
}) {
  const {
    active,
    next,
    focus,
    overtime,
    nowTag,
    status,
    rhythm,
    stageRhythm,
    heading,
    progress,
    clock,
    nextTag,
    nextWhen,
    nextName,
    nextAll,
    nextPeople,
  } = view;
  const tone = useActivityTone();
  const toneOf = (block: NonNullable<typeof active | typeof next>) =>
    tone({
      name: block.name,
      free: block.kind === "free",
      teams: block.people.map((p) => p.team),
    });
  return (
    <dialog
      ref={stageDialog}
      className="live-stage"
      aria-labelledby="live-stage-now"
      aria-modal="true"
      onCancel={onCancel}
      onClose={closeStage}
    >
      <div className="live-stage-top">
        <span>{snapshot.title}</span>
        <time>{timeLabel(now, snapshot.timezone, { seconds: true })}</time>
        <button
          type="button"
          className="icon-button"
          autoFocus
          aria-label="Salir de vista escenario"
          title="Salir de vista escenario"
          onClick={() => stageDialog.current?.close()}
        >
          <LogOut size={20} aria-hidden="true" />
        </button>
      </div>
      {snapshot.stageMessage && (
        <StageMessage body={snapshot.stageMessage.body} />
      )}
      <section
        className="live-band live-now"
        data-team={active ? toneOf(active) : undefined}
        data-active={!!active || undefined}
        data-overtime={overtime || undefined}
        data-free={focus.free || undefined}
      >
        <div className="live-stage-head">
          <p className="live-tag">{active ? nowTag : "Ahora"}</p>
          {active && status && rhythm && (
            <span
              className="live-stage-status"
              data-long={
                (stageRhythm?.short ?? rhythm).length > 16 || undefined
              }
              data-state={stageRhythmState(
                active.deviationSeconds,
                overtime,
                status.state,
              )}
              title={stageRhythm?.full}
            >
              <span
                aria-hidden={
                  (stageRhythm && stageRhythm.short !== stageRhythm.full) ||
                  undefined
                }
              >
                {stageRhythm?.short ?? rhythm}
              </span>
              {stageRhythm && stageRhythm.short !== stageRhythm.full && (
                <span className="visually-hidden">{stageRhythm.full}</span>
              )}
            </span>
          )}
        </div>
        <h2 id="live-stage-now" className="live-stage-now">
          {heading}
        </h2>
        {active && (
          <>
            <p
              className="live-stage-timer"
              data-state={status?.state}
              aria-label={overtime ? "Tiempo excedido" : "Tiempo restante"}
            >
              {overtime
                ? `+${durationLabel(focus.overtimeSeconds)}`
                : durationLabel(focus.remainingSeconds)}
            </p>
            <div className="live-progress" aria-hidden="true">
              <span style={{ width: `${progress}%` }} />
            </div>
            <p className="live-stage-meta">
              {overtime ? "de más" : "restantes"} · de{" "}
              {minutesLabel(active.durationSeconds)}
              {focus.resumesAt
                ? ` · se retoma a las ${clock(focus.resumesAt)}`
                : ""}
            </p>
            {active.parts.length > 0 && (
              <p className="live-stage-meta" aria-label="Parte en curso">
                {partIndicator(active)}
              </p>
            )}
          </>
        )}
      </section>
      {next ? (
        <section
          className="live-band live-next"
          data-team={toneOf(next)}
          data-same-team={
            (active && toneOf(active) === toneOf(next)) || undefined
          }
          data-prepare={focus.prepare || undefined}
        >
          <p className="live-tag">
            {nextTag} · {nextWhen}
          </p>
          <p className="live-stage-next">{nextName}</p>
          {snapshot.canOperate && stageNextNote(menu, next) && (
            <p className="live-stage-next-note">{stageNextNote(menu, next)}</p>
          )}
          {next.guests.length > 0 && (
            <p className="live-stage-meta">
              Invitado: {next.guests.map(guestLabel).join(" · ")}
            </p>
          )}
          {nextPeople &&
            (nextPeople.mode === "names" ? (
              nextPeople.people.length > 0 && (
                <p className="live-stage-meta">
                  {nextAll
                    .map((p) => p.name ?? p.role ?? "Persona asignada")
                    .join(" · ")}
                </p>
              )
            ) : (
              <p className="live-stage-meta">
                {nextPeople.teams.replace(/ \(\d+\)/g, "")} · {nextPeople.total}{" "}
                personas
              </p>
            ))}
        </section>
      ) : (
        <p className="live-band live-stage-next">
          {focus.last
            ? "Después: cierre de la reunión"
            : "Sin actividades pendientes"}
        </p>
      )}
      {(error || actions) && (
        <div className="live-stage-actions">
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          {actions}
        </div>
      )}
    </dialog>
  );
}
