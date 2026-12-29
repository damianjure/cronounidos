import Link from "next/link";
import { originQuery } from "@/lib/back-to";
import { MeetingMore } from "@/components/meeting/meeting-heading";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { PersonasTeamNotes } from "@/components/meeting/personas-team-notes";
import { notFound } from "next/navigation";
import { z } from "zod";
import { canEditMeetings } from "@/lib/editor/server";
import { requireAccess } from "@/lib/auth";
import { warm, warmTabs } from "@/components/meeting/warm-tabs";
import { loadMeetingNav } from "@/lib/meeting-nav";
import { loadTeamNotes } from "@/lib/staffing/team-notes-board";

export const metadata = { title: "Contenido del equipo" };

export default async function TeamNotes({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; teamId: string }>;
  searchParams: Promise<{
    error?: string;
    ok?: string;
    momento?: string;
    titulo?: string;
    enlace?: string;
    volver?: string;
  }>;
}) {
  const [{ id, teamId }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(teamId).success)
    notFound();
  const a = await requireAccess();
  if (a.state !== "approved") notFound();
  warmTabs(id);
  warm(canEditMeetings());
  const notes = await loadTeamNotes(a, id, teamId);
  if (!notes) notFound();
  const { snapshot } = notes;
  // Cached per request: the tabs below read the same thing.
  const [meeting, canEdit] = await Promise.all([
    loadMeetingNav(id),
    canEditMeetings(),
  ]);
  // Back to the meeting this content belongs to, in the view the person can open.
  const meetingHref = canEdit
    ? `/cronograma/${id}`
    : `/cronograma/${id}/ver${originQuery(query.volver)}`;
  return (
    <>
      <div className="page-heading page-heading-detail meeting-heading">
        <Link className="back-link" href={meetingHref}>
          ‹ {snapshot.title}
        </Link>
        <div className="page-heading-title">
          <h1>Contenido · {notes.teamName}</h1>
          {!snapshot.canEdit && (
            <p className="muted">
              Estás viendo el contenido publicado de las actividades de tu
              equipo. Lo edita su Responsable.
            </p>
          )}
        </div>
        {meeting.kind === "loaded" && (
          <div className="page-heading-actions">
            <MeetingMore id={id} nav={meeting.data} />
          </div>
        )}
      </div>
      <MeetingNav
        id={id}
        moment="preparar"
        sub="programa"
        volver={query.volver}
        share={false}
      />
      {query.error && query.error !== "enlace" && (
        <p className="notice error" role="alert">
          {query.error === "conflicto"
            ? "La reunión cambió. Revisá el contenido actual antes de guardar otra vez."
            : query.error === "disponibilidad"
              ? "Esa persona marcó que no está disponible ese día. Elegila de nuevo y escribí el motivo para agregarla igual."
              : query.error === "motivo"
                ? "El motivo debe tener entre 3 y 300 caracteres."
                : "No se pudo guardar. Revisá los valores, tus permisos y el estado de la reunión."}
        </p>
      )}
      {query.ok && (
        <p className="notice" role="status">
          {query.ok === "responsables"
            ? "Responsables actualizados en borrador."
            : query.ok === "campos"
              ? "Campos guardados en borrador."
              : query.ok === "enlace"
                ? "Enlace agregado al borrador."
                : query.ok === "desvinculado"
                  ? "Recurso desvinculado del borrador."
                  : query.ok === "nota-asignacion"
                    ? "Nota para la persona guardada."
                    : "Nota guardada en borrador."}
        </p>
      )}
      <PersonasTeamNotes
        id={id}
        teamId={teamId}
        team={notes.teamName}
        notes={notes}
        openMoment={query.momento}
        availabilityException={query.error === "disponibilidad"}
        linkDraft={
          query.error === "enlace"
            ? { title: query.titulo ?? "", url: query.enlace ?? "" }
            : undefined
        }
      />
      {snapshot.canEdit && (
        <details className="page-help">
          <summary>Cómo funciona</summary>
          <dl className="facts">
            <dt>Borrador</dt>
            <dd>
              Lo que guardás queda en borrador; la reunión publicada no cambia
              hasta que se publique.
            </dd>
            <dt>Responsables</dt>
            <dd>
              Quien agregás queda pendiente de responder. Quitarlo no borra su
              respuesta ni lo publicado.
            </dd>
            <dt>Enlaces</dt>
            <dd>Quitar un enlace no borra el recurso.</dd>
          </dl>
        </details>
      )}
    </>
  );
}
