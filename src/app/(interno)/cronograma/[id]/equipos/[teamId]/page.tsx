import Link from "next/link";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { PersonasTeamNotes } from "@/components/meeting/personas-team-notes";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { loadTeamNotes } from "@/lib/staffing/team-notes-board";

export const metadata = { title: "Contenido del equipo" };

export default async function TeamNotes({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; teamId: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const [{ id, teamId }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(teamId).success)
    notFound();
  const a = await requireAccess();
  if (a.state !== "approved") notFound();
  const notes = await loadTeamNotes(a, id, teamId);
  if (!notes) notFound();
  const { snapshot } = notes;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Contenido · {notes.teamName}</h1>
          <p className="muted">
            {snapshot.title}.{" "}
            {snapshot.canEdit
              ? "Solo se muestran y editan las notas, campos, enlaces y responsables autorizados de los bloques de este equipo."
              : "Estás viendo el contenido publicado de los bloques de tu equipo. Lo edita su Responsable."}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/cronograma">Volver al cronograma</Link>
        </Button>
      </div>
      <MeetingNav id={id} moment="preparar" sub="programa" />
      {query.error && (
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
      {snapshot.canEdit && (
        <details className="page-help">
          <summary>Guardar crea un borrador</summary>
          <p>
            Guardar crea un borrador nuevo; si la reunión está publicada, su
            versión visible sigue intacta hasta que alguien con permiso global
            publique los cambios. No se envían datos de otros equipos a esta
            página.
          </p>
        </details>
      )}
      <PersonasTeamNotes
        id={id}
        teamId={teamId}
        notes={notes}
        heading="Bloques de tu equipo"
        availabilityException={query.error === "disponibilidad"}
      />
    </>
  );
}
