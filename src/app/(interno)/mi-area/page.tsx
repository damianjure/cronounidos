import { EmptyState } from "@/components/empty-state";
import { isDbError } from "@/lib/db-errors";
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
import { TASKS_BLOCKED } from "@/app/(interno)/mi-area/equipo/ready-warning";
import { SideForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { staffingMessages } from "@/lib/staffing/model";
import { PositionsMissing } from "@/components/meeting/positions-missing";
import { TapList, TapRow } from "@/components/tap-row";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { TaskForm } from "@/components/area/task-form";
import { ConfirmForm } from "@/components/confirm-form";
import {
  cancelAreaTask,
  decideAreaProposal,
  deleteAreaTask,
  cancelTaskProposal,
  proposeTaskResponsible,
  reactivateAreaTask,
  restoreAreaTask,
  respondTaskResponsible,
  taskCantDo,
  resolveTaskReview,
  proposeAreaTask,
  saveAreaIndication,
  setAreaState,
  setAreaTaskDone,
} from "./actions";
import { z } from "zod";
import { dateLabel } from "@/lib/date-label";
import { permissionAsker } from "@/lib/permission-rpc";
import { preparationLink } from "./prep-link";

const blockRows = z.array(z.object({ blockKey: z.uuid(), name: z.string() }));
const messages: Record<string, string> = {
  "ok=tarea": "Tarea guardada.",
  "ok=borrada": "Tarea eliminada. Admin puede restaurarla.",
  "ok=restaurada":
    "Tarea restaurada: vuelve a pendiente para revisar su estado.",
  "ok=cancelada": "Tarea cancelada. Se avisó a quienes la tenían.",
  "ok=reactivada": "Tarea reactivada. Se avisó a quienes la tenían.",
  "ok=lista": "Tarea marcada como lista.",
  "ok=reabierta": "La tarea volvió a pendiente.",
  "ok=revision-quitada": "Quitamos a la persona de la tarea.",
  "ok=revision-cambio": "Cambiamos a la persona y le avisamos.",
  "ok=no-puedo":
    "Avisamos que no podés hacerla: la tarea necesita responsable.",
  "ok=propuesta-responsable": "Propuesta enviada a la persona.",
  "ok=responsable-acepto": "Ahora te encargás de la tarea.",
  "ok=responsable-rechazo": "Respondiste que no. Se avisó al Responsable.",
  "ok=propuesta-cancelada": "Propuesta cancelada.",
  "ok=estado": "Estado del equipo actualizado.",
  "ok=indicacion": "Indicación guardada.",
  "ok=propuesta-aceptada": "Propuesta aceptada: ya es una tarea del equipo.",
  "ok=propuesta-rechazada": "Propuesta rechazada.",
  "ok=1": "Cambios guardados.",
  "ok=listo": "Listo. Al Coordinador le llegó el aviso.",
  "ok=consultada": "Consulta enviada. La respuesta aparece en Disponibilidad.",
  "ok=propuesta-enviada":
    "Propuesta enviada. Esperá al Responsable del equipo.",
};

/** Errors of «Usar una formación», which returns here (see `consultFormation`). */
const consultErrors: Record<string, string> = {
  fechas: "La fecha de la reunión ya pasó: no se puede consultar.",
  vacia: "Esa formación no tiene personas.",
  formacion: "Elegí una formación.",
  tareas: TASKS_BLOCKED,
};

/**
 * «Equipo»: the next meeting of the team with what is missing, its preparation
 * (tasks, state, indications) and, for the Responsable, the team's own pages.
 */
export const metadata = { title: "Equipo" };

export default async function MyArea({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const ctx = await loadNavContext(
    a.client,
    a.orgId,
    a.user.id,
    permissionAsker(a.client),
  );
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
  const areas = (
    mine.length && !privileged
      ? mine.map((x) => ({ id: x.teamId, name: x.name }))
      : teams.map((t) => ({ id: t.id, name: t.name as string }))
  )
    .map((t) => (t.id === programTeamId ? { ...t, name: "Coordinación" } : t))
    // Own teams first, then the rest, each group by the name on screen.
    .sort(
      (x, y) =>
        Number(ownIds.has(y.id)) - Number(ownIds.has(x.id)) ||
        x.name.localeCompare(y.name, "es"),
    );
  if (areas.length === 0)
    return (
      <>
        <div className="page-heading">
          <h1>Equipo</h1>
        </div>
        <EmptyState framed title="Sin equipo asignado" />
      </>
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
    .order("start_local_time")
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
  if (!params.meeting && listed.length > 1) {
    const ids = listed.map((m) => m.id);
    const takesPart = await Promise.all(
      ["meeting_teams", "meeting_required_positions"].map((table) =>
        a.client
          .from(table)
          .select("meeting_id")
          .eq("team_id", area.id)
          .in("meeting_id", ids),
      ),
    );
    const inTeam = new Set(
      takesPart.flatMap((read) =>
        (read.data ?? []).map((r) => r.meeting_id as string),
      ),
    );
    meeting = listed.find((m) => inTeam.has(m.id)) ?? meeting;
  }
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
  // CONF-15: a direct look-up; only the app's own messages are ever shown.
  // A saved indication is reported inside its own block, which opens.
  const flagKey = `ok=${params.ok}`;
  const flag =
    Object.hasOwn(messages, flagKey) &&
    !(params.ok === "indicacion" && params.bloque)
      ? flagKey
      : undefined;
  const responsible =
    mine.find((x) => x.teamId === area.id)?.level === "responsible";
  let waitingRequests = 0;
  if (responsible) {
    const [joins, people] = await Promise.all([
      loadTeamRequestInbox(a.client, a.orgId, area.id),
      loadTeamPersonRequests(a.client, a.orgId, area.id),
    ]);
    waitingRequests =
      joins.rows.length +
      people.rows.filter((r) => r.status === "pending").length;
  }
  // Música and Multimedia prepare something for the meeting: link to it.
  const prepLink = meeting
    ? preparationLink(
        (
          await a.client
            .from("teams")
            .select("area_key")
            .eq("id", area.id)
            .maybeSingle()
        ).data?.area_key ?? null,
        meeting.id,
      )
    : null;
  const teamPages = (id: string) => `/mi-area/equipo?area=${id}`;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{area.name}</h1>
          {privileged && (
            <p className="muted">
              Ves todos los equipos porque sos{" "}
              {ctx?.admin ? "Admin" : "Coordinador de reunión"}.
            </p>
          )}
        </div>
      </div>
      {flag && (
        <p role="status" className="notice mi-area-flash">
          {messages[flag]}
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          {params.error === "motivo"
            ? "Escribí el motivo (hasta 300 letras)."
            : params.error === "revision"
              ? "Elegí a quién reasignar la tarea, o usá «Quitar de la tarea»."
              : params.error === "confirmar"
                ? "Confirmá el cambio para continuar."
                : params.error === "conflicto"
                  ? staffingMessages.conflicto
                  : Object.hasOwn(consultErrors, params.error)
                    ? consultErrors[params.error]
                    : "No se pudo completar la acción. Puede que ya no tengas permiso o que la reunión se haya cerrado."}
        </p>
      )}
      {inboxFailed && (
        <p role="alert" className="notice error">
          No se pudieron cargar los borradores por aprobar. Reintentá.
        </p>
      )}
      <PendingReviews reviews={pendingReviews} />
      {listFailed ? (
        <section className="panel">
          <p className="notice error" role="alert">
            No se pudieron cargar las reuniones. Reintentá.
          </p>
          <Link className="button button-outline" href={retryHref}>
            Reintentar
          </Link>
        </section>
      ) : meetings.length === 0 && !requestedMissing && !requestedFailed ? (
        <>
          <EmptyState title="No hay próximas reuniones para preparar" />
          {areas.length > 1 && (
            <section className="panel area-team-panel">
              <nav aria-label="Equipos">
                <ul className="area-team-list">
                  {areas.map((x) => (
                    <li key={x.id}>
                      <Link
                        href={`/mi-area?area=${x.id}`}
                        className="area-team-link"
                        aria-current={x.id === area.id ? "page" : undefined}
                      >
                        {x.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </section>
          )}
        </>
      ) : (
        <>
          {/* Came from «Lo que falta»: one tap back to where they were. */}
          {meeting &&
            (params.volver === "inicio" || params.volver === "reunion") && (
              <MeetingBack
                id={meeting.id}
                volver={params.volver}
                date={meeting.date}
              />
            )}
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
          {meeting ? (
            <PositionsMissing
              access={a}
              meeting={meeting}
              teamId={area.id}
              responsible={responsible}
              assigned={params.ok === "asignado" ? params.puesto : undefined}
              busyPerson={params.ok === "cruce" ? params.persona : undefined}
              picker={
                <AreaPicker
                  areas={areas}
                  area={area.id}
                  meetings={meetings}
                  meeting={meeting.id}
                />
              }
            />
          ) : (
            <AreaPicker areas={areas} area={area.id} meetings={meetings} />
          )}
          {meeting && (
            <Preparation
              client={a.client}
              orgId={a.orgId}
              meeting={meeting.id}
              team={area.id}
              production={ctx?.programLevel === "responsible"}
              canPropose={canPropose && area.id !== programTeamId}
              prepLink={prepLink}
              savedBlock={
                params.ok === "indicacion" ? params.bloque : undefined
              }
            />
          )}
        </>
      )}
      {(responsible || ctx?.admin) && (
        <>
          <h2 className="section-heading">El equipo</h2>
          <TapList label="El equipo">
            <TapRow
              href={teamPages(area.id)}
              title="Personas"
              detail={
                waitingRequests
                  ? `${waitingRequests} ${waitingRequests === 1 ? "pedido espera" : "pedidos esperan"} respuesta`
                  : "Sumar, quitar y qué hace cada una"
              }
            />
            <TapRow
              href={`${teamPages(area.id)}&tab=disponibilidad`}
              title="Disponibilidad"
              detail="Preguntar y ver quién puede"
            />
            {/* Only the Responsable can keep them. */}
            {responsible && (
              <TapRow
                href={`${teamPages(area.id)}&tab=formaciones`}
                title="Formaciones"
                detail="Guardar grupos de siempre"
              />
            )}
          </TapList>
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
  prepLink,
  savedBlock,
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
  prepLink: ReturnType<typeof preparationLink>;
  savedBlock?: string;
}) {
  const prep = await client.rpc("list_area_prep", {
    p_meeting: meeting,
    p_team: team,
  });
  const parsed = areaPrepSchema.safeParse(prep.data);
  // «Forbidden» means this person has no task here; anything else is a failure.
  if (
    (prep.error && !isDbError(prep.error, "forbidden")) ||
    (!prep.error && !parsed.success)
  )
    return (
      <section className="panel">
        <p className="notice error" role="alert">
          No se pudo cargar tu equipo. Reintentá.
        </p>
      </section>
    );
  if (!parsed.success)
    return (
      <EmptyState
        framed
        title="Sin tareas en esta reunión"
        hint="Solo ves lo asignado a vos."
        action={
          <Link className="button button-outline" href="/inicio">
            Ver mis asignaciones
          </Link>
        }
      />
    );
  const {
    tasks,
    state,
    canManage,
    canCancel,
    proposals,
    cancelled,
    deleted,
    me,
    proposable,
  } = parsed.data;
  const progress = areaProgress(tasks);
  const missing = progress.required - progress.done;
  // «Tu próximo paso» is the viewer's own work, never a teammate's.
  const mine = tasks.filter((t) => t.assignees.some((x) => x.personId === me));
  const nextTask =
    mine.find((t) => t.required && !t.done) ?? mine.find((t) => !t.done);
  const [blocksResult, indicationsResult, peopleResult] = await Promise.all([
    client.rpc("list_area_blocks", { p_meeting: meeting, p_team: team }),
    client.rpc("list_block_indications", { p_meeting: meeting }),
    canManage || canCancel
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
          <h2 id="area-next-title">
            <a href={`#tarea-${nextTask.id}`}>{nextTask.title}</a>
          </h2>
        </section>
      )}
      <h2 className="section-heading" id="state-title">
        Preparación
      </h2>
      <section className="panel area-state" aria-labelledby="state-title">
        {/* Whoever sets the state reads it on the control; the rest need it
            written. */}
        {!canManage && (
          <p>
            <span className="st" data-tone="neutral">
              <span aria-hidden="true">
                {state === "pending" ? "◷" : state === "ready" ? "✓" : "—"}{" "}
              </span>
              {stateLabel(state)}
            </span>
          </p>
        )}
        <p className="muted">
          {progress.label}
          {state === "pending" && progress.required === 0 && canManage
            ? ": marcala lista cuando esté."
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
              {areaStates.map((s) => {
                // The database rejects «Lista» with necesaria tasks pending.
                const blocked = s === "ready" && s !== state && missing > 0;
                return (
                  <SubmitButton
                    key={s}
                    name="state"
                    value={s}
                    variant="outline"
                    aria-pressed={s === state}
                    disabled={s === state || blocked}
                    data-blocked={blocked || undefined}
                    aria-describedby={blocked ? "state-blocked" : undefined}
                  >
                    {stateLabel(s)}
                  </SubmitButton>
                );
              })}
            </div>
            {state !== "ready" && missing > 0 && (
              <p className="muted" id="state-blocked">
                Para marcarlo «Lista»{" "}
                {missing === 1
                  ? "falta 1 tarea necesaria."
                  : `faltan ${missing} tareas necesarias.`}
              </p>
            )}
          </form>
        ) : (
          <p className="muted">
            {mine.length
              ? "Lo cambia la persona responsable del equipo; vos marcás tus tareas."
              : "Lo cambia la persona responsable del equipo."}
          </p>
        )}
      </section>
      {prepLink && (
        <TapList label="Preparación">
          <TapRow href={prepLink.href} title={prepLink.title} />
        </TapList>
      )}
      <section className="panel area-tasks" aria-labelledby="tasks-title">
        <h2 id="tasks-title">Tareas</h2>
        {tasks.length === 0 && <p className="muted">Todavía no hay tareas.</p>}
        <ul className="member-list">
          {tasks.map((task) => (
            <li key={task.id} id={`tarea-${task.id}`}>
              <h3>
                {task.title}{" "}
                <span className="st" data-tone="neutral">
                  {task.required ? "Necesaria" : "Opcional"}
                </span>{" "}
                <span
                  className="st"
                  data-tone={
                    task.done ? "ok" : task.overdue ? "bad" : "neutral"
                  }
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
                    <form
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
                        <strong>{p.name}</strong> salió del equipo y sigue en
                        esta tarea.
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
                    </form>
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
                          <SubmitButton
                            variant="ghost"
                            className="mi-area-ghost"
                          >
                            Cancelar propuesta
                          </SubmitButton>
                        </form>
                      )}
                    </>
                  ) : (
                    canCancel &&
                    (proposable.length ? (
                      <form action={proposeTaskResponsible}>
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
                      </form>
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
                  <form action={taskCantDo}>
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
                  </form>
                </details>
              )}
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
                    <p className="muted">
                      Cambiar el texto, la nota o las personas de una tarea
                      lista la vuelve a pendiente y avisa a las asignadas.
                      Cancelar la saca de la preparación y de los recordatorios,
                      y queda en el historial; se avisa a quienes la tenían.
                      Eliminar es para tareas creadas por error.
                    </p>
                  </details>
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
        {cancelled.length > 0 && (
          <>
            <h3>Canceladas</h3>
            <ul className="member-list">
              {cancelled.map((task) => (
                <li key={task.id}>
                  <p>
                    {task.title} <span className="st">Cancelada</span>
                  </p>
                  {task.reason && (
                    <p className="muted">Motivo: {task.reason}</p>
                  )}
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
                  {task.reason && (
                    <p className="muted">Motivo: {task.reason}</p>
                  )}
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
      {(proposals.length > 0 || canPropose) && (
        <section
          className="panel area-tasks area-proposals"
          aria-labelledby="proposals-title"
        >
          <h2 id="proposals-title">Propuestas de Coordinación</h2>
          {proposals.length === 0 && (
            <p className="muted">No hay propuestas en espera.</p>
          )}
          <ul className="member-list">
            {proposals.map((proposal) => (
              <li key={proposal.id}>
                <h3>
                  {proposal.title}{" "}
                  <span className="st" data-tone="neutral">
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
                    <SubmitButton
                      name="decision"
                      value="accept"
                      variant="outline"
                    >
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
                    Responsable del equipo
                  </p>
                )}
              </li>
            ))}
          </ul>
          {canPropose && (
            <details>
              <summary>Proponer una tarea</summary>
              <SideForm action={proposeAreaTask} className="auth-form">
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
                <label className="check-row">
                  <input type="checkbox" name="required" defaultChecked />
                  <span>Necesaria</span>
                </label>
                <SubmitButton variant="outline">Enviar propuesta</SubmitButton>
              </SideForm>
              <details className="page-help">
                <summary>Cómo funciona</summary>
                <p className="muted">
                  Queda como propuesta hasta que el Responsable del equipo la
                  acepte; no cuenta para la cobertura ni avisa a nadie.
                </p>
              </details>
            </details>
          )}
        </section>
      )}
      <section className="panel area-blocks" aria-labelledby="ind-title">
        <h2 id="ind-title">Indicaciones por actividad</h2>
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
                <li
                  key={block.blockKey}
                  id={`bloque-${block.blockKey}`}
                  className="block-fold"
                >
                  <details open={block.blockKey === savedBlock || undefined}>
                    <summary>
                      <span>{block.name}</span>
                      {own && (
                        <span className="st" data-tone="neutral">
                          Con indicación
                        </span>
                      )}
                    </summary>
                    {block.blockKey === savedBlock && (
                      <p role="status" className="notice">
                        {messages["ok=indicacion"]}
                      </p>
                    )}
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
                      <SideForm
                        action={saveAreaIndication}
                        savedText={messages["ok=indicacion"]}
                      >
                        <input type="hidden" name="meeting" value={meeting} />
                        <input type="hidden" name="team" value={team} />
                        <input
                          type="hidden"
                          name="block"
                          value={block.blockKey}
                        />
                        <label className="field">
                          Indicación de tu equipo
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
                      </SideForm>
                    ) : (
                      <p>
                        <strong>Tu equipo:</strong>{" "}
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
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
