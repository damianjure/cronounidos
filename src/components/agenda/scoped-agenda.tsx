"use client";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import {
  claimTask,
  finishTask,
  releaseTask,
} from "@/app/(interno)/cronograma/[id]/ver/actions";
import { ActivityDesk } from "@/components/agenda/activity-desk";
import { AgendaView } from "@/components/agenda/agenda-view";
import { useWide } from "@/components/meeting/meeting-desk";
import {
  scopeAgenda,
  type AgendaBlock,
  type AgendaScope,
} from "@/lib/agenda/model";

// V2 · etapa 6: las tres vistas de la misma reunión. «Lo mío» es lo que
// la persona hace (antes «Mío»); «Mi equipo» suma lo de sus equipos.
const LABELS: Record<AgendaScope, string> = {
  all: "Todo",
  team: "Mi equipo",
  mine: "Lo mío",
};
const ORDER: AgendaScope[] = ["all", "team", "mine"];
type ViewTask = {
  id: string;
  title: string;
  required: boolean;
  done: boolean;
  responsibleName: string | null;
  mine: boolean;
  claimable: boolean;
};
export type ViewTasks = { failed: boolean; team: ViewTask[]; mine: ViewTask[] };

// Todo / Mi equipo / Lo mío over the same schedule, as chips. The
// default is General: the
// choice is local to this screen and nothing about it goes into the URL.
export function ScopedAgenda({
  blocks,
  editHref,
  personalized,
  wholeMeeting = false,
  readiness,
  tasks,
  meetingId,
  volver,
  desk = false,
}: {
  blocks: AgendaBlock[];
  editHref?: string;
  personalized: boolean;
  /** A post of the whole meeting: every activity is part of «Lo mío». */
  wholeMeeting?: boolean;
  /** Shows «Armado» without planning: a draft read by a team Responsable. */
  readiness?: boolean;
  tasks?: ViewTasks;
  meetingId?: string;
  volver?: string;
  /** On a computer: the programme drawn and the chosen activity beside. */
  desk?: boolean | "draft";
}) {
  const [scope, setScope] = useState<AgendaScope>("all");
  const wide = useWide() && !!desk && !!meetingId;
  if (!personalized)
    return wide ? (
      <ActivityDesk
        blocks={blocks}
        hideEmpty={false}
        whole={false}
        meetingId={meetingId!}
        editHref={editHref}
        readiness={readiness}
        draft={desk === "draft"}
      >
        {null}
      </ActivityDesk>
    ) : (
      <AgendaView blocks={blocks} editHref={editHref} readiness={readiness} />
    );
  const everything = scope === "mine" && wholeMeeting;
  const { visible } = scopeAgenda(blocks, everything ? "all" : scope);
  const listed = tasks ? (scope === "mine" ? tasks.mine : tasks.team) : [];
  const pending = listed.filter((t) => !t.done).length;
  const origin = volver ? (
    <input type="hidden" name="volver" value={volver} />
  ) : null;
  const folded =
    scope === "all" || everything
      ? undefined
      : {
          ids: new Set(
            blocks.filter((b) => !visible.includes(b)).map((b) => b.id),
          ),
          note: scope === "mine" ? "no participás" : "fuera de tu equipo",
        };
  const filter = (
    <>
      <div className="filter-chips agenda-chips" role="group" aria-label="Ver">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={scope === s}
            onClick={() => setScope(s)}
          >
            {LABELS[s]}
          </button>
        ))}
      </div>
      {everything && blocks.length > 0 && (
        <p className="muted">Tu puesto es de toda la reunión.</p>
      )}
      {scope !== "all" && !visible.length && (
        <p className="empty muted">
          {scope === "mine"
            ? "No tenés actividades asignadas en esta reunión."
            : "Tu equipo no tiene actividades en esta reunión."}
        </p>
      )}
    </>
  );
  const list = wide ? (
    <ActivityDesk
      blocks={blocks}
      folded={folded}
      hideEmpty={scope !== "all"}
      whole={wholeMeeting}
      meetingId={meetingId!}
      editHref={editHref}
      readiness={readiness}
      draft={desk === "draft"}
    >
      {filter}
    </ActivityDesk>
  ) : (
    <>
      {filter}
      <AgendaView
        blocks={blocks}
        editHref={editHref}
        readiness={readiness}
        hideEmpty={scope !== "all"}
        folded={folded}
      />
    </>
  );
  return (
    <>
      {list}
      {tasks && (tasks.failed || listed.length > 0) && (
        <details className="view-tasks" open={tasks.failed || pending > 0}>
          <summary>
            {(tasks.failed || pending > 0) && (
              <span className="attention">
                <AlertTriangle size={16} strokeWidth={2} aria-hidden="true" />
              </span>
            )}
            {tasks.failed
              ? "Tus tareas"
              : pending
                ? `Tus tareas · ${pending} pendiente${pending === 1 ? "" : "s"}`
                : "Tus tareas · todo hecho"}
          </summary>
          {tasks.failed ? (
            <p className="notice error" role="alert">
              No se pudieron cargar las tareas. Volvé a abrir la reunión para
              reintentar.
            </p>
          ) : (
            <ul className="member-list">
              {listed.map((t) => {
                // One solid button for the list: the first task with an action.
                const solid =
                  t.id ===
                  listed.find((x) => x.claimable || (x.mine && !x.done))?.id;
                return (
                  <li key={t.id} className="home-assignment">
                    <div>
                      <strong>{t.title}</strong>
                      <p className="muted">
                        {t.required ? "Necesaria" : "Opcional"}
                        {t.done ? " · Hecha" : ""}
                        {!t.done && t.mine ? " · Vos te encargás" : ""}
                        {!t.mine && t.responsibleName
                          ? ` · ${t.responsibleName} se encarga`
                          : ""}
                      </p>
                    </div>
                    {meetingId && (t.claimable || (t.mine && !t.done)) && (
                      <div>
                        {t.claimable && (
                          <form action={claimTask}>
                            {origin}
                            <input
                              type="hidden"
                              name="meetingId"
                              value={meetingId}
                            />
                            <input type="hidden" name="taskId" value={t.id} />
                            <SubmitButton
                              variant={solid ? "default" : "outline"}
                              pendingText="Guardando…"
                            >
                              Me encargo
                            </SubmitButton>
                          </form>
                        )}
                        {t.mine && !t.done && (
                          <>
                            <form action={finishTask}>
                              {origin}
                              <input
                                type="hidden"
                                name="meetingId"
                                value={meetingId}
                              />
                              <input type="hidden" name="taskId" value={t.id} />
                              <SubmitButton
                                variant={solid ? "default" : "outline"}
                                pendingText="Guardando…"
                              >
                                Terminar
                              </SubmitButton>
                            </form>
                            <form action={releaseTask}>
                              {origin}
                              <input
                                type="hidden"
                                name="meetingId"
                                value={meetingId}
                              />
                              <input type="hidden" name="taskId" value={t.id} />
                              <SubmitButton
                                variant="outline"
                                pendingText="Guardando…"
                              >
                                Soltar
                              </SubmitButton>
                            </form>
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </details>
      )}
    </>
  );
}
