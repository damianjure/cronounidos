import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { requireAccess } from "@/lib/auth";
import { hasPersonas, loadMeetingNav } from "@/lib/meeting-nav";
import { staffing } from "@/lib/staffing/model";
import { positionsSummary } from "@/lib/staffing/positions-summary";
export const metadata = { title: "Personas de la reunión" };

// Preparar · Personas: a door to each existing screen. Every row appears only
// when the screen behind it would answer; those screens keep their own guards.
export default async function Personas({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const nav = await loadMeetingNav(id);
  if (!nav || !hasPersonas(nav)) notFound();
  // The same check the participants page makes before it shows anything.
  const groups = await access.client.rpc("list_meeting_groups", {
    p_org: access.orgId,
  });
  const canParticipants = !groups.error;
  // «5 de 7 confirmados»: the same meeting's staffing the Puestos screen reads,
  // asked only for whoever sees that door. A failed read leaves the fixed text.
  let summary: ReturnType<typeof positionsSummary> = null;
  if (nav.canStaff) {
    const read = await access.client.rpc("get_meeting_staffing", {
      p_meeting: id,
    });
    const parsed = read.error ? null : staffing.safeParse(read.data);
    if (parsed?.success) summary = positionsSummary(parsed.data);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">Quién sirve en esta reunión.</p>
        </div>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      {nav.canStaff && (
        <section className="reunion-section" aria-labelledby="reunion-puestos">
          <h2 id="reunion-puestos" className="reunion-kicker">
            Puestos
          </h2>
          <Link className="reunion-row" href={`/cronograma/${id}/puestos`}>
            <span>
              Cobertura de puestos
              <small>
                {summary
                  ? `${summary.headline}${summary.missing ? ` · ${summary.missing}` : ""}`
                  : "Quién cubre cada puesto y qué falta"}
              </small>
            </span>
            <span className="reunion-go" aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className="reunion-row" href={`/confirmaciones?meeting=${id}`}>
            <span>
              Ver respuestas
              <small>Confirmaciones de cada persona</small>
            </span>
            <span className="reunion-go" aria-hidden="true">
              ›
            </span>
          </Link>
        </section>
      )}
      {canParticipants && (
        <section
          className="reunion-section"
          aria-labelledby="reunion-participantes"
        >
          <h2 id="reunion-participantes" className="reunion-kicker">
            Participantes
          </h2>
          <Link
            className="reunion-row"
            href={`/cronograma/${id}/participantes`}
          >
            <span>
              Participantes
              <small>Quién participa en cada actividad</small>
            </span>
            <span className="reunion-go" aria-hidden="true">
              ›
            </span>
          </Link>
        </section>
      )}
      {nav.teams.length > 0 && (
        <section className="reunion-section" aria-labelledby="reunion-equipos">
          <h2 id="reunion-equipos" className="reunion-kicker">
            Contenido por equipo
          </h2>
          {nav.teams.map((team) => (
            <Link
              key={team.id}
              className="reunion-row"
              href={`/cronograma/${id}/equipos/${team.id}`}
            >
              <span>{team.name}</span>
              <span className="reunion-go" aria-hidden="true">
                ›
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
