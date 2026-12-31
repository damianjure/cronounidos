import { KeepForm } from "@/components/keep-form";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { TaskForm } from "@/components/area/task-form";
import { dateLabel } from "@/lib/date-label";
import type { areaPrepSchema } from "@/lib/area-prep";
import type { z } from "zod";
import {
  cancelAreaTask,
  deleteAreaTask,
  cancelTaskProposal,
  proposeTaskResponsible,
  reactivateAreaTask,
  restoreAreaTask,
  respondTaskResponsible,
  taskCantDo,
  resolveTaskReview,
  setAreaTaskDone,
} from "@/app/(interno)/mi-area/actions";

type Prep = z.infer<typeof areaPrepSchema>;

/** «Tareas»: the team's tasks for the meeting, and what was taken out. */
export function AreaTasks({
  meeting,
  team,
  production,
  tasks,
  canManage,
  canCancel,
  cancelled,
  deleted,
  proposable,
  candidates,
}: Pick<
  Prep,
  "tasks" | "canManage" | "canCancel" | "cancelled" | "deleted" | "proposable"
> & {
  meeting: string;
  team: string;
  production: boolean;
  candidates: { personId: string; name: string }[];
}) {
  return (
    <section className="panel area-tasks" aria-labelledby="tasks-title">
      <h2 id="tasks-title">Tareas</h2>
      {tasks.length === 0 && <p className="muted">Todavía no hay tareas.</p>}
      <ul className="member-list">
        {tasks.map((task) => (
          <li
            key={task.id}
            id={`tarea-${task.id}`}
            data-done={task.done || undefined}
            data-check={task.canClose || undefined}
          >
            <h3>
              {task.title}{" "}
              <span className="st" data-tone="neutral">
                {task.required ? "Necesaria" : "Opcional"}
              </span>{" "}
              <span
                className="st"
                data-tone={task.done ? "ok" : task.overdue ? "bad" : "neutral"}
              >
                {task.done && <span aria-hidden="true">✓ </span>}
                {task.done
                  ? task.doneByProduction
                    ? "Listo · Coordinación"
                    : "Lista"
                  : task.overdue
                    ? "Vencida"
                    : "Pendiente"}
              </span>
            </h3>
            {task.note && <p>{task.note}</p>}
            {task.dueDate && (
              <p className="muted">Fecha límite: {dateLabel(task.dueDate)}</p>
            )}
            <p className="muted">
              {task.assignees.length
                ? task.assignees
                    .map(
                      (p) =>
                        `${p.name}${p.responsible ? " (cierra)" : ""}${p.hasAccount ? "" : " · sin cuenta"}${p.reviewPending ? " · salió del equipo: revisar" : ""}`,
                    )
                    .join(" · ")
                : "Sin personas asignadas"}
            </p>
            {canManage &&
              task.assignees
                .filter((p) => p.reviewPending)
                .map((p) => (
                  <KeepForm
                    key={p.personId}
                    action={resolveTaskReview}
                    className="notice"
                    aria-label={`Revisar a ${p.name}`}
                  >
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={task.id} />
                    <input type="hidden" name="person" value={p.personId} />
                    <p>
                      <strong>{p.name}</strong> salió del equipo y sigue en esta
                      tarea.
                      {task.needsResponsible &&
                        " La tarea necesita responsable."}
                    </p>
                    <label className="field">
                      <span>Reasignar a</span>
                      <select name="replacement" defaultValue="">
                        <option value="">Elegí una persona</option>
                        {candidates
                          .filter(
                            (c) =>
                              !task.assignees.some(
                                (a) => a.personId === c.personId,
                              ),
                          )
                          .map((c) => (
                            <option key={c.personId} value={c.personId}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <SubmitButton
                      variant="ghost"
                      className="mi-area-ghost"
                      name="intent"
                      value="reassign"
                      pendingText="Guardando…"
                    >
                      Reasignar
                    </SubmitButton>{" "}
                    <SubmitButton
                      variant="ghost"
                      className="mi-area-ghost"
                      name="intent"
                      value="remove"
                      pendingText="Guardando…"
                    >
                      Quitar de la tarea
                    </SubmitButton>
                  </KeepForm>
                ))}
            {task.needsResponsible && (
              <div className="notice" role="status">
                <strong>Necesita responsable.</strong>
                {task.offer ? (
                  <>
                    {" "}
                    Se lo propusieron a {task.offer.personName}.
                    {task.offer.mine && (
                      <form action={respondTaskResponsible}>
                        <input type="hidden" name="meeting" value={meeting} />
                        <input type="hidden" name="team" value={team} />
                        <input
                          type="hidden"
                          name="offer"
                          value={task.offer.id}
                        />
                        <SubmitButton
                          variant="ghost"
                          className="mi-area-ghost"
                          name="accept"
                          value="true"
                          pendingText="Enviando…"
                        >
                          Acepto encargarme
                        </SubmitButton>{" "}
                        <SubmitButton
                          variant="ghost"
                          className="mi-area-ghost"
                          name="accept"
                          value="false"
                          pendingText="Enviando…"
                        >
                          No puedo
                        </SubmitButton>
                      </form>
                    )}
                    {task.offer.canCancel && (
                      <form action={cancelTaskProposal}>
                        <input type="hidden" name="meeting" value={meeting} />
                        <input type="hidden" name="team" value={team} />
                        <input
                          type="hidden"
                          name="offer"
                          value={task.offer.id}
                        />
                        <SubmitButton variant="ghost" className="mi-area-ghost">
                          Cancelar propuesta
                        </SubmitButton>
                      </form>
                    )}
                  </>
                ) : (
                  canCancel &&
                  (proposable.length ? (
                    <KeepForm action={proposeTaskResponsible}>
                      <input type="hidden" name="meeting" value={meeting} />
                      <input type="hidden" name="team" value={team} />
                      <input type="hidden" name="task" value={task.id} />
                      <label>
                        Proponer a
                        <select name="person" required defaultValue="">
                          <option value="" disabled>
                            Elegí una persona
                          </option>
                          {candidates
                            .filter((c) => proposable.includes(c.personId))
                            .map((c) => (
                              <option key={c.personId} value={c.personId}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <SubmitButton variant="outline">Proponer</SubmitButton>
                    </KeepForm>
                  ) : (
                    <p className="muted">
                      Nadie del equipo tiene cuenta para recibir la propuesta.
                    </p>
                  ))
                )}
              </div>
            )}
            {task.canSayCantDo && (
              <details>
                <summary>No puedo hacerla</summary>
                <KeepForm action={taskCantDo}>
                  <input type="hidden" name="meeting" value={meeting} />
                  <input type="hidden" name="team" value={team} />
                  <input type="hidden" name="task" value={task.id} />
                  <label>
                    Motivo (opcional)
                    <input name="reason" maxLength={300} />
                  </label>
                  <SubmitButton variant="ghost" className="mi-area-ghost">
                    No puedo hacerla
                  </SubmitButton>
                </KeepForm>
              </details>
            )}
            {task.canClose && (
              <form action={setAreaTaskDone} className="area-task-close">
                <input type="hidden" name="meeting" value={meeting} />
                <input type="hidden" name="team" value={team} />
                <input type="hidden" name="task" value={task.id} />
                <input type="hidden" name="done" value={String(!task.done)} />
                <SubmitButton variant="outline">
                  {task.done
                    ? "Reabrir"
                    : production && !canManage
                      ? "Marcar Listo · Coordinación"
                      : "Marcar lista"}
                </SubmitButton>
              </form>
            )}
            {(canManage || canCancel) && (
              <details className="task-fold">
                <summary>
                  {canManage && canCancel
                    ? "Editar o cancelar"
                    : canManage
                      ? "Editar"
                      : "Cancelar tarea"}
                </summary>
                {canManage && (
                  <TaskForm
                    meeting={meeting}
                    team={team}
                    candidates={candidates}
                    task={task}
                  />
                )}
                {canCancel && (
                  <ConfirmForm
                    action={cancelAreaTask}
                    className="task-fold-block"
                    confirm={{
                      title: "¿Cancelar la tarea?",
                      description:
                        "Sale de la preparación y se avisa a quienes la tenían. Queda en el historial.",
                      confirmLabel: "Cancelar tarea",
                      cancelLabel: "Volver",
                      destructive: true,
                    }}
                  >
                    <h4>Cancelar tarea</h4>
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={task.id} />
                    <label className="field">
                      Motivo
                      <input name="reason" required maxLength={300} />
                    </label>
                    <SubmitButton variant="outline">
                      Cancelar tarea
                    </SubmitButton>
                  </ConfirmForm>
                )}
                {canManage && (
                  <ConfirmForm
                    action={deleteAreaTask}
                    className="task-fold-block"
                    confirm={{
                      title: "¿Eliminar la tarea?",
                      description:
                        "Es para tareas creadas por error. Solo Admin puede restaurarla.",
                      confirmLabel: "Eliminar tarea",
                      destructive: true,
                    }}
                  >
                    <h4>Eliminar tarea</h4>
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={task.id} />
                    <label className="field">
                      Motivo
                      <input name="reason" required maxLength={300} />
                    </label>
                    <SubmitButton variant="outline">
                      Eliminar tarea
                    </SubmitButton>
                  </ConfirmForm>
                )}
                <details className="page-help">
                  <summary>Cómo funciona</summary>
                  <dl className="facts">
                    <dt>Cambiar una tarea lista</dt>
                    <dd>
                      Si tocás el texto, la nota o las personas, vuelve a
                      pendiente y se avisa.
                    </dd>
                    <dt>Cancelar</dt>
                    <dd>
                      Deja de contar y de recordarse, pero queda en
                      «Canceladas». Se avisa a quienes la tenían.
                    </dd>
                    <dt>Eliminar</dt>
                    <dd>Solo si se creó por error. También se avisa.</dd>
                  </dl>
                </details>
              </details>
            )}
          </li>
        ))}
      </ul>
      {canManage && (
        <details>
          <summary data-tour="add-task">Agregar tarea</summary>
          <TaskForm meeting={meeting} team={team} candidates={candidates} />
        </details>
      )}
      {cancelled.length > 0 && (
        <>
          <h3>Canceladas</h3>
          <ul className="member-list">
            {cancelled.map((task) => (
              <li key={task.id}>
                <p>
                  {task.title} <span className="st">Cancelada</span>
                </p>
                {task.reason && <p className="muted">Motivo: {task.reason}</p>}
                {canCancel && (
                  <form action={reactivateAreaTask}>
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={task.id} />
                    <SubmitButton variant="outline">Reactivar</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {deleted.length > 0 && (
        <>
          <h3>Eliminadas</h3>
          <ul className="member-list">
            {deleted.map((task) => (
              <li key={task.id}>
                <p>
                  {task.title} <span className="st">Eliminada</span>
                </p>
                {task.reason && <p className="muted">Motivo: {task.reason}</p>}
                <form action={restoreAreaTask}>
                  <input type="hidden" name="meeting" value={meeting} />
                  <input type="hidden" name="team" value={team} />
                  <input type="hidden" name="task" value={task.id} />
                  <SubmitButton variant="outline">Restaurar</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
