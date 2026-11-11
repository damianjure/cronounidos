"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import {
  claimTask,
  finishTask,
  releaseTask,
} from "@/app/(interno)/cronograma/[id]/ver/actions";
import { AgendaView } from "@/components/agenda/agenda-view";
import {
  scopeAgenda,
  type AgendaBlock,
  type AgendaScope,
} from "@/lib/agenda/model";

// V2 · etapa 6: las tres vistas de la misma reunión. «Mi programa» es lo que
// la persona hace (antes «Mío»); «Mi equipo» suma lo de sus equipos.
const LABELS: Record<AgendaScope, string> = {
  all: "General",
  team: "Mi equipo",
  mine: "Mi programa",
};
const ORDER: AgendaScope[] = ["all", "team", "mine"];
export type ViewTask = {
  id: string;
  title: string;
  required: boolean;
  done: boolean;
  responsibleName: string | null;
  mine: boolean;
  claimable: boolean;
};
export type ViewTasks = { failed: boolean; team: ViewTask[]; mine: ViewTask[] };

// Todo / Mío / Mi equipo over the same schedule. The default is Todo: the
// choice is local to this screen and nothing about it goes into the URL.
export function ScopedAgenda({
  blocks,
  editHref,
  personalized,
  tasks,
  meetingId,
}: {
  blocks: AgendaBlock[];
  editHref?: string;
  personalized: boolean;
  tasks?: ViewTasks;
  meetingId?: string;
}) {
  const [scope, setScope] = useState<AgendaScope>("all");
  // A shared literal name joins every copy in the document into one radio
  // group (e.g. the streamed copy before React swaps it in), and checking one
  // copy unchecks the other behind React's back.
  const group = useId();
  if (!personalized) return <AgendaView blocks={blocks} editHref={editHref} />;
  const { visible, hidden } = scopeAgenda(blocks, scope);
  const count = (s: AgendaScope) => scopeAgenda(blocks, s).visible.length;
  return (
    <>
      <fieldset className="agenda-scope">
        <legend>Ver actividades</legend>
        {ORDER.map((s) => (
          <label key={s}>
            <input
              type="radio"
              name={group}
              checked={scope === s}
              onChange={() => setScope(s)}
            />{" "}
            {LABELS[s]} ({count(s)})
          </label>
        ))}
      </fieldset>
      {scope !== "all" && (
        <p className="notice" role="status">
          Filtro activo: {LABELS[scope]}.{" "}
          {hidden > 0
            ? `${hidden} actividad${hidden === 1 ? " queda plegada" : "es quedan plegadas"} en una línea para conservar el orden.`
            : "No se pliega ninguna actividad."}{" "}
          <Button variant="outline" onClick={() => setScope("all")}>
            Volver a General
          </Button>
        </p>
      )}
      {scope !== "all" && !visible.length && (
        <p className="empty muted">
          {scope === "mine"
            ? "No tenés actividades asignadas en esta reunión."
            : "Tu equipo no tiene actividades en esta reunión."}
        </p>
      )}
      <AgendaView
        blocks={blocks}
        editHref={editHref}
        hideEmpty={scope !== "all"}
        folded={
          scope === "all"
            ? undefined
            : {
                ids: new Set(
                  blocks.filter((b) => !visible.includes(b)).map((b) => b.id),
                ),
                note: scope === "mine" ? "no participás" : "fuera de tu equipo",
              }
        }
      />
      {tasks && scope !== "all" && (
        <section aria-labelledby="view-tasks-title">
          <h3 id="view-tasks-title">Tareas de la reunión</h3>
          {tasks.failed ? (
            <p className="notice error" role="alert">
              No se pudieron cargar las tareas. Volvé a abrir la reunión para
              reintentar.
            </p>
          ) : (scope === "mine" ? tasks.mine : tasks.team).length ? (
            <ul className="member-list">
              {(scope === "mine" ? tasks.mine : tasks.team).map((t) => (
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
                          <input
                            type="hidden"
                            name="meetingId"
                            value={meetingId}
                          />
                          <input type="hidden" name="taskId" value={t.id} />
                          <SubmitButton pendingText="Guardando…">
                            Me encargo
                          </SubmitButton>
                        </form>
                      )}
                      {t.mine && !t.done && (
                        <>
                          <form action={finishTask}>
                            <input
                              type="hidden"
                              name="meetingId"
                              value={meetingId}
                            />
                            <input type="hidden" name="taskId" value={t.id} />
                            <SubmitButton pendingText="Guardando…">
                              Terminar
                            </SubmitButton>
                          </form>
                          <form action={releaseTask}>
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
              ))}
            </ul>
          ) : (
            <p className="muted">
              {scope === "mine"
                ? "No tenés tareas en esta reunión."
                : "No hay tareas para tu equipo en esta reunión."}
            </p>
          )}
        </section>
      )}
    </>
  );
}
