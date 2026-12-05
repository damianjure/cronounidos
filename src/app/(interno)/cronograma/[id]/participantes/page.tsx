import Link from "next/link";
import { isUuid } from "@/lib/is-uuid";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { PersonasParticipants } from "@/components/meeting/personas-participants";
import { loadParticipantsBoard } from "@/lib/staffing/participants-board";

const errors: Record<string, string> = {
  permiso: "No tenés permiso para esa acción.",
  repetido: "Esa persona o grupo ya está en el bloque.",
  datos: "Faltan datos o no son válidos.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
  conflicto:
    "La participación cambió. Revisá la respuesta actual antes de volver a guardar.",
  cerrada:
    "La reunión ya está cerrada o cancelada. No se modificó la participación.",
  disponibilidad:
    "La persona marcó que no está disponible. Elegí otra persona o registrá un motivo acordado de excepción.",
};

export const metadata = { title: "Participantes" };

export default async function Participants({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const board = await loadParticipantsBoard(access, id, async () => {
    const meeting = await access.client
      .from("meetings")
      .select("title,draft_revision_id,published_revision_id")
      .eq("id", id)
      .maybeSingle();
    return {
      title: meeting.data?.title,
      revisionId:
        meeting.data?.draft_revision_id ?? meeting.data?.published_revision_id,
    };
  });
  if (!board) notFound();
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Participantes</h1>
          <p className="muted">{board.meeting.title ?? "Reunión"}</p>
        </div>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      {query.error && (
        <p role="alert" className="error">
          {errors[query.error] ?? errors.guardar}
        </p>
      )}
      {query.ok && (
        <p role="status">
          Cambios guardados.{" "}
          <Link href={`/cronograma/${id}/personas`}>
            Revisar cruces y justificar excepciones
          </Link>
        </p>
      )}
      <PersonasParticipants id={id} board={board} />
    </>
  );
}
