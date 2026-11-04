import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";
import { listFilters } from "@/lib/schedule-list";
import { loadNavContext } from "@/lib/nav-context";
import {
  areaPrepSchema,
  areaProgress,
  areaStates,
  indicationRows,
  stateLabel,
} from "@/lib/area-prep";
import { SubmitButton } from "@/components/submit-button";
import { TaskForm } from "@/components/area/task-form";
import {
  deleteAreaTask,
  saveAreaIndication,
  setAreaState,
  setAreaTaskDone,
} from "./actions";
import { z } from "zod";

export const metadata = { title: "Mi área" };

const blockRows = z.array(z.object({ blockKey: z.uuid(), name: z.string() }));
const messages: Record<string, string> = {
  "ok=tarea": "Tarea guardada.",
  "ok=borrada": "Tarea quitada de la reunión.",
  "ok=cierre": "Cierre actualizado.",
  "ok=estado": "Estado del área actualizado.",
  "ok=indicacion": "Indicación guardada.",
};

/** Responsable «Mi área» / Colabora: tasks and area state for one meeting. */
export default async function MyArea({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const ctx = await loadNavContext(a.client, a.orgId, a.user.id);
  const privileged = !!ctx && (ctx.admin || ctx.special === "production");
  const mine = ctx?.areas ?? [];
  const teams = privileged
    ? ((
        await a.client
          .from("teams")
          .select("id,name")
          .eq("org_id", a.orgId)
          .eq("active", true)
          .order("name")
      ).data ?? [])
    : [];
  const areas = mine.length
    ? mine.map((x) => ({ id: x.teamId, name: x.name }))
    : teams.map((t) => ({ id: t.id, name: t.name as string }));
  if (areas.length === 0)
    return (
      <section className="panel">
        <h1>Mi área</h1>
        <p className="muted">Todavía no tenés un área asignada.</p>
      </section>
    );
  const area = areas.find((x) => x.id === params.area) ?? areas[0];
  const today = listFilters({}).today;
  const upcoming = await a.client
    .from("meeting_list")
    .select("id,title,date,status")
    .eq("org_id", a.orgId)
    .gte("date", today)
    .in("status", ["draft", "published"])
    .order("date")
    .order("id")
    .limit(6);
  const meetings = upcoming.data ?? [];
  const meeting = meetings.find((m) => m.id === params.meeting) ?? meetings[0];
  const flag = Object.keys(messages).find((k) => `ok=${params.ok}` === k);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Mi área · {area.name}</h1>
          {mine.find((x) => x.teamId === area.id)?.level === "viewer" && (
            <p>
              <span className="pill live-readonly">Solo ver</span>
            </p>
          )}
          <p className="muted">
            Preparación de la reunión, aparte de la cobertura de personas.
          </p>
        </div>
        {mine.find((x) => x.teamId === area.id)?.level === "responsible" && (
          <Link
            className="button button-outline"
            href={`/mi-area/equipo?area=${area.id}`}
          >
            Equipo del área
          </Link>
        )}
      </div>
      {flag && (
        <p role="status" className="notice">
          {messages[flag]}
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          No se pudo completar la acción. Puede que ya no tengas permiso o que
          la reunión se haya cerrado.
        </p>
      )}
      {meetings.length === 0 ? (
        <section className="panel">
          <p className="muted">No hay próximas reuniones para preparar.</p>
        </section>
      ) : (
        <>
          <form method="get" className="area-picker">
            {areas.length > 1 && (
              <label className="field">
                Área
                <select name="area" defaultValue={area.id}>
                  {areas.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              Reunión
              <select name="meeting" defaultValue={meeting?.id}>
                {meetings.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} · {dateLabel(m.date)}
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton variant="outline">Ver</SubmitButton>
          </form>
          {meeting && (
            <Preparation
              client={a.client}
              orgId={a.orgId}
              meeting={meeting.id}
              team={area.id}
              production={ctx?.special === "production"}
            />
          )}
        </>
      )}
    </>
  );
}

async function Preparation({
  client,
  orgId,
  meeting,
  team,
  production,
}: {
  client: Awaited<ReturnType<typeof requireAccess>> extends infer T
    ? T extends { client: infer C }
      ? C
      : never
    : never;
  orgId: string;
  meeting: string;
  team: string;
  production: boolean;
}) {
  const prep = await client.rpc("list_area_prep", {
    p_meeting: meeting,
    p_team: team,
  });
  const parsed = areaPrepSchema.safeParse(prep.data);
  // «Forbidden» means this person has no task here; anything else is a failure.
  if (
    (prep.error && !/forbidden/i.test(prep.error.message)) ||
    (!prep.error && !parsed.success)
  )
    return (
      <section className="panel">
        <p className="notice error" role="alert">
          No pudimos cargar tu área. Probá de nuevo en un rato.
        </p>
      </section>
    );
  if (!parsed.success)
    return (
      <section className="panel home-step">
        <p className="home-next-kicker">Tu próximo paso</p>
        <p className="empty" role="status">
          Sin tareas en esta reunión. Solo ves lo asignado a vos.
        </p>
        <Link className="link-action" href="/inicio">
          Ver mis asignaciones
        </Link>
      </section>
    );
  const { tasks, state, canManage } = parsed.data;
  const progress = areaProgress(tasks);
  const nextTask =
    tasks.find((t) => t.required && !t.done) ?? tasks.find((t) => !t.done);
  const [blocksResult, indicationsResult, peopleResult] = await Promise.all([
    client.rpc("list_area_blocks", { p_meeting: meeting, p_team: team }),
    client.rpc("list_block_indications", { p_meeting: meeting }),
    canManage
      ? client
          .from("team_memberships")
          .select("person_id,people(first_name,last_name,active)")
          .eq("org_id", orgId)
          .eq("team_id", team)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const blocks = blockRows.safeParse(blocksResult.data);
  const indications = indicationRows.safeParse(indicationsResult.data);
  const candidates = (peopleResult.data ?? [])
    .map((row) => {
      const p = row.people as unknown as {
        first_name: string;
        last_name: string;
        active: boolean;
      } | null;
      return p?.active
        ? {
            personId: row.person_id as string,
            name: `${p.first_name} ${p.last_name}`,
          }
        : null;
    })
    .filter((x): x is { personId: string; name: string } => !!x)
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  return (
    <>
      {nextTask && (
        <section className="panel home-step" aria-labelledby="area-next-title">
          <p className="home-next-kicker">Tu próximo paso</p>
          <h2 id="area-next-title">{nextTask.title}</h2>
          <p className="muted">{progress.label}</p>
        </section>
      )}
      <section className="panel" aria-labelledby="state-title">
        <h2 id="state-title">
          Estado del área <span className="pill">{stateLabel(state)}</span>
        </h2>
        <p className="muted">
          {progress.label}
          {state === "pending" && progress.required === 0 && canManage
            ? ": marcala lista cuando esté"
            : ""}
        </p>
        {canManage ? (
          <form action={setAreaState}>
            <input type="hidden" name="meeting" value={meeting} />
            <input type="hidden" name="team" value={team} />
            {/* One tap saves: a select plus a separate save button was easy to leave unsaved. */}
            <div
              className="area-state-choice"
              role="group"
              aria-label="Cambiar estado"
            >
              {areaStates.map((s) => (
                <SubmitButton
                  key={s}
                  name="state"
                  value={s}
                  variant={s === state ? "default" : "outline"}
                  aria-pressed={s === state}
                  disabled={s === state}
                >
                  {stateLabel(s)}
                </SubmitButton>
              ))}
            </div>
          </form>
        ) : (
          <p className="muted">
            Lo cambia la persona responsable del área; vos marcás tus tareas.
          </p>
        )}
      </section>
      <section className="panel" aria-labelledby="tasks-title">
        <h2 id="tasks-title">Tareas</h2>
        {tasks.length === 0 && (
          <p className="muted">Todavía no hay tareas para esta reunión.</p>
        )}
        <ul className="member-list">
          {tasks.map((task) => (
            <li key={task.id}>
              <h3>
                {task.title}{" "}
                <span className="pill">
                  {task.required ? "Necesaria" : "Opcional"}
                </span>{" "}
                <span className="pill">
                  {task.done
                    ? task.doneByProduction
                      ? "Listo · Producción"
                      : "Lista"
                    : "Pendiente"}
                </span>
              </h3>
              {task.note && <p>{task.note}</p>}
              <p className="muted">
                {task.assignees.length
                  ? task.assignees
                      .map(
                        (p) =>
                          `${p.name}${p.responsible ? " (cierra)" : ""}${p.hasAccount ? "" : " · sin cuenta"}`,
                      )
                      .join(" · ")
                  : "Sin personas asignadas"}
              </p>
              {task.canClose && (
                <form action={setAreaTaskDone}>
                  <input type="hidden" name="meeting" value={meeting} />
                  <input type="hidden" name="team" value={team} />
                  <input type="hidden" name="task" value={task.id} />
                  <input type="hidden" name="done" value={String(!task.done)} />
                  <SubmitButton variant="outline">
                    {task.done
                      ? "Reabrir"
                      : production && !canManage
                        ? "Marcar Listo · Producción"
                        : "Marcar lista"}
                  </SubmitButton>
                </form>
              )}
              {canManage && (
                <details>
                  <summary>Editar</summary>
                  <TaskForm
                    meeting={meeting}
                    team={team}
                    candidates={candidates}
                    task={task}
                  />
                  <p className="muted">
                    Cambiar el texto, la nota o las personas de una tarea lista
                    la vuelve a pendiente y avisa a las asignadas.
                  </p>
                  <form action={deleteAreaTask}>
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={task.id} />
                    <SubmitButton variant="ghost">
                      Quitar de esta reunión
                    </SubmitButton>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
        {canManage && (
          <details>
            <summary>Agregar tarea</summary>
            <TaskForm meeting={meeting} team={team} candidates={candidates} />
          </details>
        )}
      </section>
      <section className="panel" aria-labelledby="ind-title">
        <h2 id="ind-title">Indicaciones por bloque</h2>
        <p className="muted">
          Ves la indicación general y la de tu área (hasta 140 caracteres).
        </p>
        {!blocks.success || !indications.success ? (
          <p className="muted" role="status">
            No pudimos cargar las indicaciones.
          </p>
        ) : (
          <ul className="member-list">
            {blocks.data.map((block) => {
              const general = indications.data.find(
                (i) => i.blockKey === block.blockKey && i.teamId === null,
              );
              const own = indications.data.find(
                (i) => i.blockKey === block.blockKey && i.teamId === team,
              );
              return (
                <li key={block.blockKey}>
                  <h3>{block.name}</h3>
                  <p>
                    <strong>General:</strong>{" "}
                    {general ? (
                      <>
                        {general.body}{" "}
                        <small className="muted">
                          · {general.updatedByName ?? "autor sin registrar"}
                        </small>
                      </>
                    ) : (
                      <span className="muted">Sin indicación</span>
                    )}
                  </p>
                  {canManage ? (
                    <form action={saveAreaIndication}>
                      <input type="hidden" name="meeting" value={meeting} />
                      <input type="hidden" name="team" value={team} />
                      <input
                        type="hidden"
                        name="block"
                        value={block.blockKey}
                      />
                      <label className="field">
                        Indicación de tu área
                        <input
                          name="body"
                          maxLength={140}
                          defaultValue={own?.body ?? ""}
                        />
                      </label>
                      {own && (
                        <small className="muted">
                          Editada por {own.updatedByName ?? "—"}
                        </small>
                      )}
                      <SubmitButton variant="outline">Guardar</SubmitButton>
                    </form>
                  ) : (
                    <p>
                      <strong>Tu área:</strong>{" "}
                      {own ? (
                        <>
                          {own.body}{" "}
                          <small className="muted">
                            · {own.updatedByName ?? "—"}
                          </small>
                        </>
                      ) : (
                        <span className="muted">Sin indicación</span>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
