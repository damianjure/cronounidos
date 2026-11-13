import { SavedNotice } from "@/components/confirmations/saved-notice";
import { DeclineForm } from "@/components/confirmations/decline-form";
import Link from "next/link";
import { dateLabel, dateTimeLabel, shortDateLabel } from "@/lib/date-label";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import {
  confirmationLabels,
  confirmationMeetingList,
  confirmationSnapshot,
  expectedRows,
  groupByPerson,
  needsResponse,
  personStatus,
  summarize,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { OverflowMenu } from "@/components/overflow-menu";
import { answerLiveReplacement, respondAssignments } from "./actions";

function ResponseForm({
  meetingId,
  personId,
  rows,
  showAll = false,
}: {
  meetingId: string;
  personId: string;
  rows: ConfirmationRow[];
  showAll?: boolean;
}) {
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="personId" value={personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(rows))}
      />
    </>
  );
  const status = rows[0]?.status;
  const lastEvent = rows[0]?.history.at(-1);
  const revertsLastResponse =
    lastEvent &&
    lastEvent.status === status &&
    lastEvent.previousStatus === "pending";
  return (
    <div className="editor-toolbar">
      <form action={respondAssignments} className="editor-toolbar">
        {hidden}
        {status === "confirmed" ? (
          <button
            type="button"
            className="button button-outline"
            disabled
            aria-label="Estado actual: Confirmado"
          >
            ✓ Confirmado
          </button>
        ) : (
          <SubmitButton name="status" value="confirmed" variant="outline">
            Confirmar
          </SubmitButton>
        )}
        {status !== "pending" && (
          <SubmitButton name="status" value="pending" variant="outline">
            {revertsLastResponse ? "Deshacer" : "Volver a pendiente"}
          </SubmitButton>
        )}
      </form>
      {/* Declining always carries a reason the leader can read. */}
      {status === "unavailable" ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No disponible"
        >
          No disponible
        </button>
      ) : (
        <DeclineForm hidden={hidden} />
      )}
    </div>
  );
}

// One set of answers per person, covering every assignment they have in the
// meeting. The less common ones live in the menu.
// E18 T14 (S12): the meeting post is confirmed once; specific activities are
// answered one by one. Only when a person has both kinds does the top action
// cover the meeting posts alone.
const MEETING_POST = "Puesto de la reunión";
const splitRows = (rows: ConfirmationRow[]) =>
  rows.some((r) => r.activity === MEETING_POST) &&
  rows.some((r) => r.activity !== MEETING_POST);
function PersonActions({
  meetingId,
  person,
  showAll,
}: {
  meetingId: string;
  person: { personId: string; name: string; rows: ConfirmationRow[] };
  showAll: boolean;
}) {
  const scoped = splitRows(person.rows)
    ? person.rows.filter((r) => r.activity === MEETING_POST)
    : person.rows;
  const hidden = (
    <>
      {showAll && <input type="hidden" name="ver" value="todos" />}
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="personId" value={person.personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(scoped))}
      />
    </>
  );
  const single = scoped.length === 1 ? scoped[0] : null;
  const lastEvent = single?.history.at(-1);
  const canUndo =
    single &&
    single.status !== "pending" &&
    lastEvent &&
    lastEvent.status === single.status &&
    lastEvent.previousStatus === "pending";
  return (
    <div className="person-actions">
      <form action={respondAssignments} className="editor-toolbar">
        {hidden}
        {scoped.every((row) => row.status === "confirmed") ? (
          <button
            type="button"
            className="button button-outline"
            disabled
            aria-label="Estado actual: Confirmado"
          >
            ✓ Confirmado
          </button>
        ) : (
          <SubmitButton name="status" value="confirmed" variant="outline">
            Confirmar
          </SubmitButton>
        )}
        {canUndo && (
          <SubmitButton name="status" value="pending" variant="outline">
            Deshacer
          </SubmitButton>
        )}
      </form>
      {/* Declining always carries a reason the leader can read. */}
      {scoped.every((row) => row.status === "unavailable") ? (
        <button
          type="button"
          className="button button-outline"
          disabled
          aria-label="Estado actual: No disponible"
        >
          No disponible
        </button>
      ) : (
        <DeclineForm hidden={hidden} />
      )}
      <OverflowMenu label={`Más opciones de ${person.name}`}>
        <form action={respondAssignments}>
          {hidden}
          <SubmitButton name="status" value="pending" variant="ghost">
            Volver a pendiente
          </SubmitButton>
        </form>
      </OverflowMenu>
    </div>
  );
}

function activitiesLabel(count: number) {
  return `${count} ${count === 1 ? "actividad" : "actividades"}`;
}
function rolesLabel(rows: ConfirmationRow[]) {
  const names = [
    ...new Set(rows.map((row) => row.roleName ?? row.teamName).filter(Boolean)),
  ];
  return names.length ? names.join(", ") : "Sin rol";
}

function tabHref(meetingId: string, showAll: boolean) {
  return `/confirmaciones?meeting=${meetingId}${showAll ? "&ver=todos" : ""}`;
}

export const metadata = { title: "Confirmaciones" };

export default async function Confirmations({
  searchParams,
}: {
  searchParams: Promise<{
    meeting?: string;
    error?: string;
    ok?: string;
    guardada?: string;
    ver?: string;
  }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  if (query.meeting && !z.uuid().safeParse(query.meeting).success) notFound();
  const proposalsResult = await access.client.rpc(
    "my_live_replacement_proposals",
  );
  const proposals = (
    Array.isArray(proposalsResult.data) ? proposalsResult.data : []
  ) as {
    id: string;
    meeting_title: string;
    team_name: string;
    role_name: string;
    original_name: string;
  }[];
  const { data, error } = await access.client.rpc("confirmation_meetings", {
    p_org: access.orgId,
  });
  if (error) throw new Error("No se pudieron consultar las confirmaciones.");
  const meetings = confirmationMeetingList.parse(data);
  const selected = query.meeting ?? meetings[0]?.id;
  let snapshot = null;
  let canStaff = false;
  if (selected) {
    const response = await access.client.rpc("get_meeting_confirmations", {
      p_meeting: selected,
    });
    if (response.error) {
      if (response.error.message.includes("Forbidden")) notFound();
      throw new Error("No se pudieron consultar las asignaciones.");
    }
    snapshot = confirmationSnapshot.parse(response.data);
    const staff = await access.client.rpc("get_meeting_staffing", {
      p_meeting: selected,
    });
    if (staff.error && !staff.error.message.includes("Forbidden"))
      throw new Error("No se pudieron verificar los permisos de puestos.");
    canStaff = !staff.error;
  }
  // Nothing to answer: say why. An account without a person never gets
  // assignments, so promising them would be false. A failed read keeps the
  // usual text.
  let unlinked = false;
  if (!snapshot) {
    const own = await access.client
      .from("profiles")
      .select("person_id")
      .eq("user_id", access.user.id)
      .maybeSingle();
    unlinked = !own.error && !own.data?.person_id;
  }
  const longDate = snapshot ? dateLabel(snapshot.date) : "";
  const shortLongDate = longDate.replace(/ de \d{4}$/, "");
  const titleIncludesDate =
    snapshot &&
    shortLongDate !== snapshot.date &&
    snapshot.title
      .toLocaleLowerCase("es-AR")
      .includes(shortLongDate.toLocaleLowerCase("es-AR"));
  const showAll = query.ver === "todos";
  const savedPerson =
    query.ok && z.uuid().safeParse(query.guardada).success
      ? query.guardada
      : undefined;
  const totals = summarize(snapshot?.assignments ?? []);
  const everyone = groupByPerson(snapshot?.assignments ?? []);
  const people = showAll
    ? everyone
    : everyone.filter(
        (person) =>
          needsResponse(person.rows) || person.personId === savedPerson,
      );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Confirmaciones</h1>
        </div>
      </div>
      {query.error && (
        <p role="alert" className="notice error">
          {query.error === "conflicto"
            ? "Alguien cambió esta respuesta recién. Revisala y volvé a guardar."
            : query.error === "motivo"
              ? "Contanos por qué no podés (mínimo 3 caracteres)."
              : "No se pudo guardar. Probá de nuevo."}
        </p>
      )}
      {query.ok && !savedPerson && (
        <p role="status" className="notice">
          Respuestas guardadas.
        </p>
      )}
      {proposals.length > 0 && (
        <section className="panel" aria-label="Reemplazos que te proponen">
          <h2>Te proponen un reemplazo ahora</h2>
          <ul className="member-list">
            {proposals.map((r) => (
              <li key={r.id}>
                <p>
                  Reemplazar a {r.original_name} en {r.role_name} ({r.team_name}
                  ) · {r.meeting_title}
                </p>
                <form action={answerLiveReplacement} className="editor-toolbar">
                  <input type="hidden" name="request" value={r.id} />
                  <button
                    name="accept"
                    value="yes"
                    className="button button-primary"
                  >
                    Acepto reemplazar
                  </button>
                  <button
                    name="accept"
                    value="no"
                    className="button button-outline"
                  >
                    No puedo
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      <nav className="meeting-tabs" aria-label="Reuniones para confirmar">
        {meetings.map((meeting) => {
          const short = shortDateLabel(meeting.date);
          // Two meetings on one day would read as identical chips.
          const repeated =
            meetings.filter((m) => shortDateLabel(m.date) === short).length > 1;
          return (
            <Link
              key={meeting.id}
              href={tabHref(meeting.id, showAll)}
              aria-current={meeting.id === selected ? "page" : undefined}
              aria-label={`${short} · ${meeting.title}`}
            >
              {short}
              {repeated && (
                <span className="meeting-tab-title"> · {meeting.title}</span>
              )}
            </Link>
          );
        })}
      </nav>
      {!snapshot && unlinked && (
        <section className="panel empty">
          <h2>Tu cuenta todavía no está vinculada a una persona</h2>
          <p className="muted">
            Sin ese vínculo no te podemos mostrar tus asignaciones.
          </p>
          <Link className="button button-outline" href="/disponibilidad">
            Vincular mi cuenta
          </Link>
        </section>
      )}
      {!snapshot && !unlinked && (
        <section className="panel empty">
          <h2>No tenés nada para responder</h2>
          <p className="muted">
            Cuando te asignen en una reunión, la vas a ver acá.
          </p>
        </section>
      )}
      {snapshot && (
        <>
          <h2>
            {snapshot.title}
            {!titleIncludesDate && ` · ${longDate}`}
          </h2>
          <nav className="page-links" aria-label="Acciones de la reunión">
            <Link href={`/cronograma/${snapshot.meetingId}/participantes`}>
              Participantes
            </Link>
            {canStaff && (
              <Link href={`/cronograma/${snapshot.meetingId}/puestos`}>
                Gestionar puestos
              </Link>
            )}
          </nav>
          <details>
            <summary>¿Qué pasa si digo que no puedo?</summary>
            <p className="muted">
              Tu puesto queda libre y Producción busca a otra persona.
            </p>
          </details>
          {totals.total > 0 && (
            <div className="confirmation-summary">
              <p>
                {totals.confirmed} de {totals.total} confirmados —{" "}
                {totals.pending}{" "}
                {totals.pending === 1 ? "pendiente" : "pendientes"}
                {totals.unavailable > 0 &&
                  `, ${totals.unavailable} ${totals.unavailable === 1 ? "no puede" : "no pueden"}`}
              </p>
              <nav
                className="schedule-periods"
                aria-label="Filtrar por respuesta"
              >
                <Link
                  className="button button-outline"
                  aria-current={showAll ? undefined : "page"}
                  href={tabHref(snapshot.meetingId, false)}
                >
                  Pendientes
                </Link>
                <Link
                  className="button button-outline"
                  aria-current={showAll ? "page" : undefined}
                  href={tabHref(snapshot.meetingId, true)}
                >
                  Todos
                </Link>
              </nav>
            </div>
          )}
          {people.length === 0 && totals.total > 0 && (
            <section className="panel empty">
              <h2>Todo confirmado. No queda nadie por responder.</h2>
              <Link
                className="button button-outline"
                href={tabHref(snapshot.meetingId, true)}
              >
                Ver todos
              </Link>
            </section>
          )}
          {people.map((person) => (
            <section
              key={person.personId}
              id={`respuesta-${person.personId}`}
              className="panel person-card"
              aria-label={`Asignaciones de ${person.name}`}
            >
              {person.personId === savedPerson && <SavedNotice />}
              <div className="person-head">
                <div>
                  <h3>{person.name}</h3>
                  <p className="muted">
                    {rolesLabel(person.rows)},{" "}
                    {activitiesLabel(person.rows.length)}
                  </p>
                </div>
                <span
                  className="pill"
                  data-tone={
                    personStatus(person.rows) === "pending"
                      ? "pending"
                      : personStatus(person.rows) === "unavailable"
                        ? "alert"
                        : "success"
                  }
                >
                  <span aria-hidden="true">
                    {personStatus(person.rows) === "pending"
                      ? "◷"
                      : personStatus(person.rows) === "unavailable"
                        ? "!"
                        : "✓"}
                  </span>{" "}
                  {confirmationLabels[personStatus(person.rows)]}
                </span>
              </div>
              <PersonActions
                meetingId={snapshot.meetingId}
                person={person}
                showAll={showAll}
              />
              <ul className="member-list">
                {person.rows.map((row) => (
                  <li key={row.id}>
                    <h4>{row.activity}</h4>
                    <p>
                      {row.teamName ?? "Sin equipo"},{" "}
                      {row.roleName ?? "Sin rol"},{" "}
                      <strong>{confirmationLabels[row.status]}</strong>
                    </p>
                    {row.status === "unavailable" && row.declineReason && (
                      <p className="muted">Motivo: {row.declineReason}</p>
                    )}
                    {person.rows.length > 1 &&
                      !(
                        splitRows(person.rows) && row.activity === MEETING_POST
                      ) && (
                        <ResponseForm
                          meetingId={snapshot.meetingId}
                          personId={person.personId}
                          rows={[row]}
                          showAll={showAll}
                        />
                      )}
                    <details>
                      <summary>Historial de respuestas</summary>
                      <ol>
                        {row.history.map((event, index) => (
                          <li key={`${event.at}-${index}`}>
                            {dateTimeLabel(
                              event.at,
                              "America/Argentina/Buenos_Aires",
                            )}
                            {" · "}
                            {event.status
                              ? confirmationLabels[event.status]
                              : event.event === "removed_from_published_plan"
                                ? "Ya no está en el programa"
                                : "Cambio registrado"}
                            {event.previousStatus &&
                              ` (antes: ${confirmationLabels[event.previousStatus]})`}
                            {event.reason && ` · Motivo: ${event.reason}`}
                          </li>
                        ))}
                      </ol>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
