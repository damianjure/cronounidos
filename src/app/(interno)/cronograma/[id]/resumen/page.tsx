import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import {
  SummaryAttention,
  SummaryLive,
  SummaryPositions,
  SummaryProgramLinks,
  SummaryTasks,
} from "@/components/cierre/summary";
import { requireAccess } from "@/lib/auth";
import {
  readMeetingSummary,
  readMissingParticipationLeads,
  summaryIsOver,
} from "@/lib/summary-meeting";
export const metadata = { title: "Resumen de la reunión" };

const STATUS: Record<string, string> = {
  draft: "Borrador",
  published: "Publicado",
  finished: "Finalizada",
  cancelled: "Cancelada",
};

export default async function MeetingSummary({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const result = await readMeetingSummary(access, id);
  if (result.kind === "forbidden") notFound();
  if (result.kind !== "loaded")
    return (
      <>
        <h1>Resumen de la reunión</h1>
        <p className="notice error" role="alert">
          No se pudo cargar el resumen.{" "}
          <Link href={`/cronograma/${id}/resumen`}>Reintentar</Link>
        </p>
      </>
    );
  const s = result.data;
  // A finished meeting has one closing screen: Cierre.
  if (s.status === "finished") redirect(`/cronograma/${id}/cierre`);
  const team = s.scope === "team";
  const over = summaryIsOver(s.status);
  const missingLeads =
    !team && !over ? await readMissingParticipationLeads(access, id) : [];
  return (
    <>
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Crono
      </Link>
      <div className="page-heading">
        <div>
          <h1>{s.title}</h1>
          <p className="muted">
            {s.date.split("-").reverse().join("/")} ·{" "}
            {STATUS[s.status] ?? s.status}
            {team && " · tu equipo"}
          </p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" />
      <div className="stack">
        <SummaryAttention summary={s} missingLeads={missingLeads} />
        <section className="panel" aria-labelledby="program-title">
          <h2 id="program-title">Programa</h2>
          <SummaryProgramLinks id={id} canEdit={!team && !over} />
        </section>
        <section className="panel" aria-labelledby="positions-title">
          <h2 id="positions-title">Puestos</h2>
          <SummaryPositions positions={s.positions} />
          {!team && (
            <Link
              className="button button-outline"
              href={`/cronograma/${id}/personas#puestos`}
            >
              Ver puestos
            </Link>
          )}
        </section>
        <section className="panel" aria-labelledby="tasks-title">
          <h2 id="tasks-title">Tareas</h2>
          <SummaryTasks tasks={s.tasks} />
        </section>
        <section className="panel" aria-labelledby="live-title">
          <h2 id="live-title">Vivo</h2>
          <SummaryLive summary={s} href={team ? undefined : `/en-vivo/${id}`} />
        </section>
      </div>
    </>
  );
}
