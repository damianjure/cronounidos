import { SavedNotice } from "@/components/confirmations/saved-notice";
import Link from "next/link";
import { dateLabel, dateTimeLabel, shortDateLabel } from "@/lib/date-label";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { defaultConfirmationMeeting } from "@/lib/confirmations/default-meeting";
import { argentinaDate } from "@/lib/schedule-list";
import {
  confirmationLabels,
  confirmationMeetingList,
  confirmationSnapshot,
  groupByPerson,
  isWaiting,
  needsResponse,
  personStatus,
  MEETING_POST,
  splitRows,
  summarize,
} from "@/lib/confirmations/model";
import {
  PersonActions,
  ResponseForm,
  activitiesLabel,
  rolesLabel,
} from "@/components/confirmations/response-forms";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { answerLiveReplacement } from "@/lib/confirmation-actions";
import { SubmitButton } from "@/components/submit-button";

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
  // CONF-11: the proposals and the meeting list do not depend on each other.
  const [proposalsResult, { data, error }] = await Promise.all([
    access.client.rpc("my_live_replacement_proposals"),
    access.client.rpc("confirmation_meetings", { p_org: access.orgId }),
  ]);
  const proposals = (
    Array.isArray(proposalsResult.data) ? proposalsResult.data : []
  ) as {
    id: string;
    meeting_title: string;
    team_name: string;
    role_name: string;
    original_name: string;
  }[];
  if (error) throw new Error("No se pudieron consultar las confirmaciones.");
  const meetings = confirmationMeetingList.parse(data);
  const selected =
    query.meeting ?? defaultConfirmationMeeting(meetings, argentinaDate())?.id;
  let snapshot = null;
  let canStaff = false;
  if (selected) {
    // Same round: the snapshot and the staffing check only need the meeting.
    const [response, staff] = await Promise.all([
      access.client.rpc("get_meeting_confirmations", { p_meeting: selected }),
      access.client.rpc("can_staff_meeting", { p_meeting: selected }),
    ]);
    if (response.error) {
      if (response.error.message.includes("Forbidden")) notFound();
      throw new Error("No se pudieron consultar las asignaciones.");
    }
    snapshot = confirmationSnapshot.parse(response.data);
    if (staff.error)
      throw new Error("No se pudieron verificar los permisos de puestos.");
    canStaff = staff.data === true;
  }
  // Answering for yourself lives in «Respuestas»; this screen stays for whoever
  // can also answer for other people in the meeting (it groups by person).
  const own = await access.client
    .from("profiles")
    .select("person_id")
    .eq("user_id", access.user.id)
    .maybeSingle();
  const ownPersonId = own.error ? null : (own.data?.person_id ?? null);
  const managesOthers =
    !!snapshot && snapshot.assignments.some((a) => a.personId !== ownPersonId);
  if (!managesOthers) {
    const forwarded = new URLSearchParams({ tab: "confirmar" });
    if (query.meeting) forwarded.set("meeting", query.meeting);
    if (query.ok) forwarded.set("ok", query.ok);
    if (query.error) forwarded.set("error", query.error);
    redirect(`/respuestas?${forwarded}`);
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
              ? "El motivo puede tener hasta 300 caracteres."
              : query.error === "nota"
                ? "La nota puede tener hasta 300 caracteres."
                : query.error === "cerrada"
                  ? "La reunión ya cerró: no se puede cambiar la nota."
                  : "No se pudo guardar. Probá de nuevo."}
        </p>
      )}
      {query.ok && !savedPerson && (
        <p role="status" className="notice">
          {query.ok === "nota" ? "Nota guardada." : "Respuestas guardadas."}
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
                  <SubmitButton
                    name="accept"
                    value="yes"
                    pendingText="Enviando…"
                  >
                    Acepto reemplazar
                  </SubmitButton>
                  <SubmitButton
                    variant="outline"
                    name="accept"
                    value="no"
                    pendingText="Enviando…"
                  >
                    No puedo
                  </SubmitButton>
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
              Tu puesto queda libre y Coordinación busca a otra persona.
            </p>
          </details>
          {totals.total > 0 && (
            <div className="confirmation-summary">
              <p>
                {totals.confirmed} de {totals.total} confirmados —{" "}
                {totals.pending}{" "}
                {totals.pending === 1 ? "pendiente" : "pendientes"}
                {totals.unsure > 0 &&
                  ` (${totals.unsure} ${totals.unsure === 1 ? "aún no sabe" : "aún no saben"})`}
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
                    isWaiting(personStatus(person.rows))
                      ? "pending"
                      : personStatus(person.rows) === "unavailable"
                        ? "alert"
                        : "success"
                  }
                >
                  <span aria-hidden="true">
                    {personStatus(person.rows) === "pending"
                      ? "◷"
                      : personStatus(person.rows) === "unsure"
                        ? "?"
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
                    {row.note && (
                      <p className="muted">Nota para la persona: {row.note}</p>
                    )}
                    {row.canEditNote && (
                      <AssignmentNoteForm
                        meetingId={snapshot.meetingId}
                        assignmentId={row.id}
                        note={row.note}
                      />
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
                            {event.status === "unavailable" &&
                              event.reason &&
                              ` · Motivo: ${event.reason}`}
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
