import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { AreaPicker } from "@/components/area/area-picker";
import { listFilters } from "@/lib/schedule-list";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer } from "@/lib/nav";
import {
  areaPrepSchema,
  areaProgress,
  areaStates,
  indicationRows,
  stateLabel,
  stateTone,
} from "@/lib/area-prep";
import { pendingReviewsSchema } from "@/lib/review-inbox";
import { PendingReviews } from "@/components/area/pending-reviews";
import { SubmitButton } from "@/components/submit-button";
import { TaskForm } from "@/components/area/task-form";
import {
  decideAreaProposal,
  deleteAreaTask,
  proposeAreaTask,
  saveAreaIndication,
  setAreaState,
  setAreaTaskDone,
} from "./actions";
import { z } from "zod";

const blockRows = z.array(z.object({ blockKey: z.uuid(), name: z.string() }));
const messages: Record<string, string> = {
  "ok=tarea": "Tarea guardada.",
  "ok=borrada": "Tarea quitada de la reunión.",
  "ok=cierre": "Cierre actualizado.",
  "ok=estado": "Estado del área actualizado.",
  "ok=indicacion": "Indicación guardada.",
  "ok=propuesta-aceptada": "Propuesta aceptada: ya es una tarea del área.",
  "ok=propuesta-rechazada": "Propuesta rechazada.",
  "ok=propuesta-enviada": "Propuesta enviada. Espera al Responsable del área.",
};

/** Responsable «Mi área» / Colabora: tasks and area state for one meeting. */
export const metadata = { title: "Mi equipo" };

export default async function MyArea({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const ctx = await loadNavContext(a.client, a.orgId, a.user.id);
  const privileged = !!ctx && isProducer(ctx);
  const mine = ctx?.areas ?? [];
  // Every active team: Admin and the Programa Responsable follow all of them,
  // and everyone needs the area_key to know which one is Programa.
  const teamRows =
    (
      await a.client
        .from("teams")
        .select("id,name,area_key")
        .eq("org_id", a.orgId)
        .eq("active", true)
        .order("name")
    ).data ?? [];
  const teams = privileged ? teamRows : [];
  const programTeamId =
    teamRows.find((t) => t.area_key === "program")?.id ?? null;
  const canPropose =
    (ctx?.programLevel === "responsible" ||
      ctx?.programLevel === "collaborator") &&
    programTeamId !== null;
  // Only who can publish gets the inbox. A failed query is reported, not shown
  // as an empty inbox.
  const inboxResult = privileged
    ? await a.client.rpc("list_pending_reviews", { p_org: a.orgId })
    : null;
  const inbox = inboxResult
    ? pendingReviewsSchema.safeParse(inboxResult.data)
    : null;
  const inboxFailed =
    inbox !== null && (!inbox.success || !!inboxResult?.error);
  const pendingReviews =
    inbox?.success && !inboxResult?.error ? inbox.data : [];
  // Admin and the Programa Responsable follow every area; the rest only their own.
  // Their own teams come first, so the page opens where they work and not on
  // whichever team sorts first.
  const ownIds = new Set(mine.map((x) => x.teamId));
  const areas =
    mine.length && !privileged
      ? mine.map((x) => ({ id: x.teamId, name: x.name }))
      : [
          ...teams.filter((t) => ownIds.has(t.id)),
          ...teams.filter((t) => !ownIds.has(t.id)),
        ].map((t) => ({ id: t.id, name: t.name as string }));
  if (areas.length === 0)
    return (
      <section className="panel">
        <h1>Mi equipo</h1>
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
  // A failed read is an error, never an empty list.
  const listFailed = !!upcoming.error;
  const listed = listFailed ? [] : (upcoming.data ?? []);
  // A meeting asked for by link may be outside the first six (or already
  // past): load it by id. If it can't be opened, say so; never open another.
  let meeting = params.meeting
    ? listed.find((m) => m.id === params.meeting)
    : listed[0];
  let requestedMissing = false;
  let requestedFailed = false;
  if (params.meeting && !meeting && !listFailed) {
    if (!z.uuid().safeParse(params.meeting).success) requestedMissing = true;
    else {
      const one = await a.client
        .from("meeting_list")
        .select("id,title,date,status")
        .eq("org_id", a.orgId)
        .eq("id", params.meeting)
        .in("status", ["draft", "published"])
        .maybeSingle();
      if (one.error) requestedFailed = true;
      else if (one.data) meeting = one.data;
      else requestedMissing = true;
    }
  }
  const meetings =
    meeting && !listed.some((m) => m.id === meeting?.id)
      ? [...listed, meeting]
      : listed;
  const retryHref = `/mi-area?${new URLSearchParams(
    Object.entries({ area: area.id, meeting: params.meeting }).filter(
      (e): e is [string, string] => !!e[1],
    ),
  )}`;
  const flag = Object.keys(messages).find((k) => `ok=${params.ok}` === k);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Equipo · {area.name}</h1>
          <p className="muted">
            Preparación de la reunión, aparte de la cobertura de personas.
          </p>
          {privileged && (
            <p className="muted">
              Ves todas las áreas porque sos{" "}
              {ctx?.admin ? "Administración" : "Responsable de Programa"}.{" "}
              {ownIds.has(area.id)
                ? "Abrimos tu equipo; podés cambiar de área abajo."
                : params.area
                  ? "Cambiá de área en «Área»."
                  : "Abrimos la primera de la lista. Elegí otra en «Área»."}
            </p>
          )}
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
      {inboxFailed && (
        <p role="alert" className="notice error">
          No se pudo cargar la bandeja de borradores por aprobar. Recargá la
          página; si sigue igual, avisale a un administrador.
        </p>
      )}
      <PendingReviews reviews={pendingReviews} />
      {listFailed ? (
        <section className="panel">
          <p className="notice error" role="alert">
            No pudimos cargar las reuniones. Probá de nuevo.
          </p>
          <Link className="button button-outline" href={retryHref}>
            Reintentar
          </Link>
        </section>
      ) : meetings.length === 0 && !requestedMissing && !requestedFailed ? (
        <section className="panel">
          <p className="muted">No hay próximas reuniones para preparar.</p>
        </section>
      ) : (
        <>
          {requestedMissing && (
            <p role="alert" className="notice error">
              No encontramos esa reunión o no tenés permiso para abrirla.
            </p>
          )}
          {requestedFailed && (
            <p role="alert" className="notice error">
              No pudimos cargar esa reunión.{" "}
              <Link className="link-action" href={retryHref}>
                Reintentar
              </Link>
            </p>
          )}
          <AreaPicker
            areas={areas}
            area={area.id}
            meetings={meetings}
            meeting={meeting?.id}
          />
          {meeting && <p className="muted">{meeting.title}</p>}
          {meeting && (
            <Preparation
              client={a.client}
              orgId={a.orgId}
              meeting={meeting.id}
              team={area.id}
              production={ctx?.programLevel === "responsible"}
              canPropose={canPropose && area.id !== programTeamId}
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
  canPropose,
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
  canPropose: boolean;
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
  const { tasks, state, canManage, proposals } = parsed.data;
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
          Estado del área{" "}
          <span className="pill" data-tone={stateTone(state)}>
            <span aria-hidden="true">
              {state === "pending" ? "◷" : state === "ready" ? "✓" : "—"}{" "}
            </span>
            {stateLabel(state)}
          </span>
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
                      ? "Listo · Programa"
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
                        ? "Marcar Listo · Programa"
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
      {(proposals.length > 0 || canPropose) && (
        <section className="panel" aria-labelledby="proposals-title">
          <h2 id="proposals-title">Propuestas de Programa</h2>
          {proposals.length === 0 && (
            <p className="muted">No hay propuestas en espera.</p>
          )}
          <ul className="member-list">
            {proposals.map((proposal) => (
              <li key={proposal.id}>
                <h3>
                  {proposal.title}{" "}
                  <span className="pill">
                    {proposal.required ? "Necesaria" : "Opcional"}
                  </span>
                </h3>
                {proposal.note && <p>{proposal.note}</p>}
                {proposal.canDecide ? (
                  <form
                    action={decideAreaProposal}
                    className="area-state-choice"
                  >
                    <input type="hidden" name="meeting" value={meeting} />
                    <input type="hidden" name="team" value={team} />
                    <input type="hidden" name="task" value={proposal.id} />
                    <SubmitButton name="decision" value="accept">
                      Aceptar
                    </SubmitButton>
                    <SubmitButton
                      name="decision"
                      value="reject"
                      variant="outline"
                    >
                      Rechazar
                    </SubmitButton>
                  </form>
                ) : (
                  <p className="muted">
                    {proposal.mine ? "Enviada por vos · " : ""}en espera del
                    Responsable del área
                  </p>
                )}
              </li>
            ))}
          </ul>
          {canPropose && (
            <details>
              <summary>Proponer una tarea</summary>
              <form action={proposeAreaTask} className="auth-form">
                <input type="hidden" name="meeting" value={meeting} />
                <input type="hidden" name="team" value={team} />
                <label className="field">
                  Tarea
                  <input name="title" required maxLength={120} />
                </label>
                <label className="field">
                  Nota (opcional)
                  <textarea name="note" maxLength={1000} rows={3} />
                </label>
                <label>
                  <input type="checkbox" name="required" defaultChecked />{" "}
                  Necesaria
                </label>
                <SubmitButton variant="outline">Enviar propuesta</SubmitButton>
              </form>
              <p className="muted">
                Queda como propuesta hasta que el Responsable del área la
                acepte; no cuenta para la cobertura ni avisa a nadie.
              </p>
            </details>
          )}
        </section>
      )}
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
