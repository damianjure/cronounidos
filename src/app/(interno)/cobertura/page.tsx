import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import {
  matrixRows,
  monthCoverageStats,
  participantCoverageFailed,
  participantCoverageRows,
  participantMatrixRows,
} from "@/lib/staffing/coverage";
import { CoverageMatrix } from "@/components/coverage-matrix";
export const metadata = { title: "Matriz de cobertura" };

export default async function Coverage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const query = await searchParams;
  const month =
    query.month ??
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Argentina/Buenos_Aires",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());
  let range;
  try {
    range = monthRange(month);
  } catch {
    notFound();
  }
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const args = { p_org: access.orgId, p_from: range.from, p_to: range.to };
  const [calendar, matrix, participants, planner] = await Promise.all([
    access.client.rpc("calendar_overview", args),
    access.client.rpc("coverage_matrix", args),
    access.client.rpc("participant_coverage", args),
    access.client.rpc("can_edit_meetings", { p_org: access.orgId }),
  ]);
  if (calendar.error || matrix.error) {
    if ((calendar.error ?? matrix.error)?.message.includes("Forbidden"))
      notFound();
    throw new Error("No se pudo consultar la cobertura.");
  }
  const meetings = calendarSnapshot.parse(calendar.data).meetings;
  // Participants and groups join as one «Participantes» row each; a failure
  // there leaves the positions matrix intact.
  const extra = participantCoverageRows.safeParse(participants.data);
  const participantsFailed = participantCoverageFailed(
    participants.error,
    extra.success,
  );
  const rows = [
    ...matrixRows.parse(matrix.data),
    ...(extra.success ? participantMatrixRows(extra.data) : []),
  ];
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const stats = monthCoverageStats(meetings, rows, today);
  const shortDay = (date: string) =>
    new Intl.DateTimeFormat("es-AR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${date}T12:00:00Z`));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Matriz de cobertura</h1>
          <p className="muted">
            Reuniones × equipos y roles. Revisá los puestos confirmados sin
            exponer datos personales.
          </p>
        </div>
      </div>
      <h2 className="coverage-month">
        {new Intl.DateTimeFormat("es-AR", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(`${month}-01T12:00:00Z`))}
      </h2>
      {participantsFailed && (
        <p className="notice" role="alert">
          No se pudieron incluir los participantes: la cobertura mostrada puede
          estar incompleta.
        </p>
      )}
      <nav className="editor-toolbar" aria-label="Vista de la matriz">
        <span className="button" aria-current="page">
          Puestos
        </span>
        {/* The people matrix lists everyone: Producción and Admin only. */}
        {planner.data === true && (
          <Link
            className="button button-outline"
            href={`/cobertura/personas?month=${month}`}
          >
            Personas
          </Link>
        )}
      </nav>
      <nav className="editor-toolbar" aria-label="Mes de cobertura">
        <Link
          className="button button-outline"
          href={`/cobertura?month=${range.previous}`}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </Link>
        <Link
          className="button button-outline"
          href={`/calendario?month=${month}`}
        >
          Calendario
        </Link>
        <Link
          className="button button-outline"
          href={`/cobertura?month=${range.next}`}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </Link>
      </nav>
      {stats.meetings > 0 && (
        <section className="coverage-overview" aria-label="Resumen del mes">
          <dl className="coverage-stats">
            <div className="coverage-stat-main">
              <dt>Confirmados</dt>
              <dd>
                {stats.confirmed}/{stats.total}
                {stats.percent !== null && <small> · {stats.percent}%</small>}
              </dd>
            </div>
            <div>
              <dt>Reuniones</dt>
              <dd>{stats.meetings}</dd>
            </div>
            <div>
              <dt>Sin responder</dt>
              <dd>{stats.pending}</dd>
            </div>
            <div>
              <dt>No pueden</dt>
              <dd>{stats.unavailable}</dd>
            </div>
            <div data-alert={stats.criticalOpen > 0 ? "true" : undefined}>
              <dt>
                {stats.criticalOpen > 0 && (
                  <AlertTriangle size={16} aria-hidden="true" />
                )}{" "}
                Críticos sin confirmar
              </dt>
              <dd>{stats.criticalOpen}</dd>
            </div>
          </dl>
          <div className="panel">
            <h2>Para atender</h2>
            {stats.attention.length ? (
              <ul className="coverage-attention">
                {stats.attention.slice(0, 5).map((m) => (
                  <li key={m.id}>
                    <Link href={`/cronograma/${m.id}`}>
                      <strong>{m.title}</strong>
                    </Link>
                    <span className="muted">
                      {shortDay(m.date)} · faltan {m.missing}
                      {m.criticalMissing > 0 &&
                        ` (${m.criticalMissing} crítico${m.criticalMissing > 1 ? "s" : ""})`}
                      {m.unavailable > 0 && ` · ${m.unavailable} no pueden`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                Nada pendiente: las próximas reuniones tienen todo confirmado.
              </p>
            )}
          </div>
        </section>
      )}
      <CoverageMatrix key={month} meetings={meetings} rows={rows} />
    </>
  );
}
