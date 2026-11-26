import Link from "next/link";
import { renderLoadProblem } from "@/components/load-state";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { requireAccess } from "@/lib/auth";
import { withLoadPermission } from "@/lib/load-outcome";
import { hasPersonas, loadMeetingNav } from "@/lib/meeting-nav";
import { staffing } from "@/lib/staffing/model";
import {
  criticalOpen,
  positionRows,
  positionsSummary,
} from "@/lib/staffing/positions-summary";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import { ChipPill, StatusPill } from "@/components/status-pill";
import { answerChip } from "@/lib/status-chip";
import { compactDate } from "@/lib/editor/presentation";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Personas de la reunión" };

// Preparar · Personas: a door to each existing screen. Every row appears only
// when the screen behind it would answer; those screens keep their own guards.
export default async function Personas({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const outcome = withLoadPermission(await loadMeetingNav(id), hasPersonas);
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // The same check the participants page makes before it shows anything.
  const groups = await access.client.rpc("list_meeting_groups", {
    p_org: access.orgId,
  });
  const canParticipants = !groups.error;
  // «5 de 7 confirmados»: the same meeting's staffing the Puestos screen reads,
  // asked only for whoever sees that door. A failed read leaves the fixed text.
  let summary: ReturnType<typeof positionsSummary> = null;
  let critical = 0;
  let positionGroups: ReturnType<typeof positionRows> = [];
  if (nav.canStaff) {
    const read = await access.client.rpc("get_meeting_staffing", {
      p_meeting: id,
    });
    const parsed = read.error ? null : staffing.safeParse(read.data);
    if (parsed?.success) {
      summary = positionsSummary(parsed.data);
      critical = criticalOpen(parsed.data);
      positionGroups = positionRows(parsed.data);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
          <p className="muted">
            {nav.date ? compactDate(nav.date) : "Quién sirve en esta reunión."}
          </p>
        </div>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      {nav.canStaff && summary && (
        <section className="people-summary" aria-label="Resumen de puestos">
          <div>
            <strong>{summary.headline}</strong>
            {summary.missing && <small>{summary.missing}</small>}
          </div>
          {critical > 0 && (
            <StatusPill tone="bad" icon="alert">
              {critical === 1 ? "1 crítico" : `${critical} críticos`}
            </StatusPill>
          )}
        </section>
      )}
      {nav.canStaff && positionGroups.length > 0 && (
        <section aria-labelledby="reunion-puestos">
          <h2 id="reunion-puestos" className="reunion-kicker">
            Puestos por equipo
          </h2>
          <ul className="tap-list people-list">
            {positionGroups.flatMap((group) =>
              group.rows.map((row) => (
                <li key={row.id} className="people-row">
                  <Avatar
                    initials={
                      row.person ? initials("", "", row.person.name) : "?"
                    }
                  />
                  <span className="tap-row-text">
                    <strong>{row.person ? row.person.name : row.role}</strong>
                    <small>{row.detail}</small>
                  </span>
                  {row.person ? (
                    <ChipPill chip={answerChip(row.person.status)} />
                  ) : (
                    <Link
                      className="button button-outline people-assign"
                      href={`/cronograma/${id}/puestos`}
                      aria-label={`Asignar ${row.role}`}
                    >
                      Asignar
                    </Link>
                  )}
                </li>
              )),
            )}
          </ul>
          <Button asChild variant="outline" className="people-add">
            <Link href={`/cronograma/${id}/puestos`}>+ Asignar persona</Link>
          </Button>
        </section>
      )}
      {nav.canStaff && (
        <section className="reunion-section" aria-label="Más sobre puestos">
          <Link className="reunion-row" href={`/cronograma/${id}/puestos`}>
            <span>
              Cobertura de puestos
              <small>Quién cubre cada puesto, reemplazos y solapamientos</small>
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
      {nav.canStaff && (
        <details className="page-help">
          <summary>Cómo funcionan los reemplazos</summary>
          <p>
            Si alguien no puede seguir, el puesto queda sin cubrir hasta que una
            persona concreta acepta. Una propuesta por vez; si la persona no
            tiene cuenta, registrá el reemplazo a mano. Los cambios son
            operativos: no modifican las actividades publicadas.
          </p>
        </details>
      )}
    </>
  );
}
