import { isUuid } from "@/lib/is-uuid";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { staffingMessages } from "@/lib/staffing/model";
import { loadPositionsBoard } from "@/lib/staffing/board";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { OverflowMenu } from "@/components/overflow-menu";
import { SubmitButton } from "@/components/submit-button";
import { PositionsCoverage } from "@/components/meeting/positions-coverage";
import { PositionsLeaders } from "@/components/meeting/positions-leaders";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsReplacements } from "@/components/meeting/positions-replacements";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { retryAvailabilityLink } from "./actions";

export const metadata = { title: "Puestos" };

export default async function Positions({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string; disp?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const [query, meetingRow] = await Promise.all([
    searchParams,
    // Same day the database checks: draft, else published, else the meeting row.
    access.client
      .from("meetings")
      .select("date,draft_revision_id,published_revision_id")
      .eq("id", id)
      .maybeSingle(),
  ]);
  const revisionId =
    meetingRow.data?.draft_revision_id ??
    meetingRow.data?.published_revision_id;
  const revision = revisionId
    ? await access.client
        .from("meeting_revisions")
        .select("local_date")
        .eq("id", revisionId)
        .maybeSingle()
    : null;
  const day: string | undefined =
    revision?.data?.local_date ?? meetingRow.data?.date ?? undefined;
  const board = await loadPositionsBoard(access, id, day);
  if (!board) notFound();
  const { view, unlinkedAvailability } = board;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Puestos</h1>
          <p className="muted">{view.title}</p>
        </div>
        <OverflowMenu label="Más opciones de puestos">
          <Link href={`/cronograma/${id}/participantes`}>Participantes</Link>
          <Link href={`/confirmaciones?meeting=${id}`}>Ver respuestas</Link>
        </OverflowMenu>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      <PositionsCoverage
        coverage={board.coverage}
        pendingLeaders={board.pendingLeaders}
      />
      <details className="page-help">
        <summary>Cómo se actualizan los puestos y su cobertura</summary>
        <p>
          Los puestos y su cobertura son operativos: se actualizan
          inmediatamente. No modifican las actividades publicadas. Cada
          reemplazo comienza pendiente y conserva el historial anterior.
        </p>
      </details>
      {query.error && (
        <p role="alert" className="error">
          {staffingMessages[query.error] ?? staffingMessages.guardar}
        </p>
      )}
      {query.ok && <p role="status">Cambios guardados.</p>}
      {query.disp === "ok" && <p role="status">Disponibilidad actualizada.</p>}
      {unlinkedAvailability > 0 && !view.closed && (
        <div className="notice" role="status">
          <p>
            Hay {unlinkedAvailability} respuesta
            {unlinkedAvailability === 1 ? "" : "s"} de disponibilidad de este
            día sin cargar en la reunión. Podés seguir trabajando; al publicar
            se te va a advertir.
          </p>
          <form action={retryAvailabilityLink}>
            <input name="meetingId" type="hidden" value={id} />
            <SubmitButton>Reintentar carga</SubmitButton>
          </form>
        </div>
      )}
      {view.closed && (
        <p className="notice">
          <strong>Reunión cerrada · solo lectura.</strong> Se muestran las
          asignaciones finales; ya no admiten cambios.
        </p>
      )}
      <PositionsReplacements id={id} board={board} />
      <PositionsOverlaps id={id} board={board} />
      <PositionsLeaders id={id} board={board} style={{ marginTop: 24 }} />
      {view.teams.map((team) => (
        <PositionsTeam
          key={team.id}
          id={id}
          board={board}
          teamId={team.id}
          style={{ marginTop: 24 }}
        />
      ))}
    </>
  );
}
