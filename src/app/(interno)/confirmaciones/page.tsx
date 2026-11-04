import Link from "next/link";
import { dateLabel, dateTimeLabel } from "@/lib/date-label";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { confirmationLabels, confirmationMeetingList, confirmationSnapshot, expectedRows, groupByPerson, type ConfirmationRow } from "@/lib/confirmations/model";
import { respondAssignments } from "./actions";

function ResponseForm({ meetingId, personId, rows, bulk = false }: {
  meetingId: string; personId: string; rows: ConfirmationRow[]; bulk?: boolean;
}) {
  const hidden = <>
    <input type="hidden" name="meetingId" value={meetingId} />
    <input type="hidden" name="personId" value={personId} />
    <input type="hidden" name="expected" value={JSON.stringify(expectedRows(rows))} />
  </>;
  return <div className="editor-toolbar">
    <form action={respondAssignments} className="editor-toolbar">
      {hidden}
      <SubmitButton name="status" value="confirmed" variant="outline">{bulk ? "Confirmar todos" : "Confirmar"}</SubmitButton>
      <SubmitButton name="status" value="pending" variant="ghost">{bulk ? "Volver todo a pendiente" : "Volver a pendiente"}</SubmitButton>
    </form>
    {/* Declining always carries a reason the leader can read. */}
    <details>
      <summary>{bulk ? "No puedo en ninguno" : "No puedo"}</summary>
      <form action={respondAssignments}>
        {hidden}
        <label>¿Por qué no podés?
          <textarea name="reason" required minLength={3} maxLength={300} rows={2} />
        </label>
        <SubmitButton name="status" value="unavailable" variant="outline">Enviar</SubmitButton>
      </form>
    </details>
  </div>;
}

export const metadata = { title: "Confirmaciones" };

export default async function Confirmations({ searchParams }: {
  searchParams: Promise<{ meeting?: string; error?: string; ok?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  if (query.meeting && !z.uuid().safeParse(query.meeting).success) notFound();
  const { data, error } = await access.client.rpc("confirmation_meetings", { p_org: access.orgId });
  if (error) throw new Error("No se pudieron consultar las confirmaciones.");
  const meetings = confirmationMeetingList.parse(data);
  const selected = query.meeting ?? meetings[0]?.id;
  let snapshot = null;
  let canStaff=false;
  if (selected) {
    const response = await access.client.rpc("get_meeting_confirmations", { p_meeting: selected });
    if (response.error) {
      if (response.error.message.includes("Forbidden")) notFound();
      throw new Error("No se pudieron consultar las asignaciones.");
    }
    snapshot = confirmationSnapshot.parse(response.data);
    const staff=await access.client.rpc("get_meeting_staffing",{p_meeting:selected});
    if(staff.error&&!staff.error.message.includes("Forbidden")) throw new Error("No se pudieron verificar los permisos de puestos.");
    canStaff=!staff.error;
  }
  return <>
    <div className="page-heading"><div><h1>Confirmaciones</h1></div></div>
    {query.error && <p role="alert" className="notice error">{query.error === "conflicto" ? "Alguien cambió esta respuesta recién. Revisala y volvé a guardar." : query.error === "motivo" ? "Contanos por qué no podés (mínimo 3 caracteres)." : "No se pudo guardar. Probá de nuevo."}</p>}
    {query.ok && <p role="status" className="notice">Respuestas guardadas.</p>}
    <nav className="page-links" aria-label="Reuniones para confirmar">{meetings.map(meeting =>
      <Link key={meeting.id} href={`/confirmaciones?meeting=${meeting.id}`} aria-current={meeting.id === selected ? "page" : undefined}>{dateLabel(meeting.date)} · {meeting.title}</Link>)}</nav>
    {!snapshot && <section className="panel empty"><h2>No tenés nada para responder</h2><p className="muted">Cuando te asignen en una reunión, la vas a ver acá.</p></section>}
    {snapshot && <>
      <h2>{snapshot.title} · {dateLabel(snapshot.date)}</h2>
      <nav className="page-links" aria-label="Acciones de la reunión"><Link href={`/cronograma/${snapshot.meetingId}/participantes`}>Participantes</Link>{canStaff&&<Link href={`/cronograma/${snapshot.meetingId}/puestos`}>Gestionar puestos</Link>}</nav>
      <details><summary>¿Qué pasa si digo que no puedo?</summary><p className="muted">Tu puesto queda libre y Producción busca a otra persona.</p></details>
      {groupByPerson(snapshot.assignments).map((person, index) => <details key={person.personId} className="panel person-card" open={index === 0} aria-label={`Asignaciones de ${person.name}`}>
        <summary><span className="person-card-name">{person.name}</span><span className="muted">{person.rows.length} {person.rows.length === 1 ? "rol" : "roles"} · {person.rows.filter(r => r.status === "pending").length} pendientes</span></summary>
        {person.rows.length > 1 && person.rows.length <= 100 && <><p className="muted">Responder los {person.rows.length} roles visibles de esta persona en una sola operación:</p><ResponseForm meetingId={snapshot.meetingId} personId={person.personId} rows={person.rows} bulk /></>}
        <ul className="member-list">{person.rows.map(row => <li key={row.id} className="confirm-row">
          <div className="confirm-row-info"><h3>{row.activity}</h3>
          <p>{row.teamName ?? "Sin equipo"} · {row.roleName ?? "Sin rol"} · <strong>{confirmationLabels[row.status]}</strong></p>
          {row.status === "unavailable" && row.declineReason && <p className="muted">Motivo: {row.declineReason}</p>}</div>
          <ResponseForm meetingId={snapshot.meetingId} personId={person.personId} rows={[row]} />
          <details><summary>Historial de respuestas</summary>
            <ol>{row.history.map((event,index) => <li key={`${event.at}-${index}`}>
              {dateTimeLabel(event.at, "America/Argentina/Buenos_Aires")}
              {" · "}{event.status ? confirmationLabels[event.status] : event.event === "removed_from_published_plan" ? "Ya no está en el programa" : "Cambio registrado"}
              {event.previousStatus && ` (antes: ${confirmationLabels[event.previousStatus]})`}
              {event.reason && ` · Motivo: ${event.reason}`}
            </li>)}</ol>
          </details>
        </li>)}</ul>
      </details>)}
    </>}
  </>;
}
