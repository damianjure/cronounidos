import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { loadMeetingNav, visibleMoments } from "@/lib/meeting-nav";
export const metadata = { title: "Cierre de la reunión" };

// Cierre: Resumen for who plans, Participación once the meeting is over.
// Each screen behind keeps its own guard.
export default async function Cierre({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const nav = await loadMeetingNav(id);
  if (!nav || !visibleMoments(nav).includes("cierre")) notFound();
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">Cuando termina la reunión.</p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" />
      {nav.canPlan && (
        <Link className="reunion-row" href={`/cronograma/${id}/resumen`}>
          <span>
            Resumen
            <small>Puestos, tareas y lo que falta atender</small>
          </span>
          <span className="reunion-go" aria-hidden="true">
            ›
          </span>
        </Link>
      )}
      {nav.status === "finished" && (
        <Link className="reunion-row" href={`/cronograma/${id}/participacion`}>
          <span>
            Participación
            <small>Quién sirvió y en qué</small>
          </span>
          <span className="reunion-go" aria-hidden="true">
            ›
          </span>
        </Link>
      )}
    </>
  );
}
