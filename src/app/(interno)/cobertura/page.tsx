import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import {
  coverageColor,
  matrixRows,
  monthCoverageStats,
  participantCoverageFailed,
  participantCoverageRows,
  participantMatrixRows,
} from "@/lib/staffing/coverage";
import { CoverageMatrix } from "@/components/coverage-matrix";
import { CoverageMonthNav, CoverageTabs } from "@/components/coverage-tabs";
export const metadata = { title: "Cobertura" };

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
  const monthLabel = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const summaryColor = coverageColor(
    stats.confirmed,
    stats.total,
    stats.criticalOpen > 0,
  );
  return (
    <>
      <div className="page-heading">
        <h1>Cobertura</h1>
      </div>
      <CoverageTabs
        current="puestos"
        month={month}
        showPersonas={planner.data === true}
      />
      <CoverageMonthNav
        base="/cobertura"
        label={monthLabel}
        previous={range.previous}
        next={range.next}
      />
      {participantsFailed && (
        <p className="notice" role="alert">
          No se pudieron incluir los participantes: la cobertura mostrada puede
          estar incompleta.
        </p>
      )}
      {stats.meetings > 0 && (
        <section className="coverage-overview" aria-label="Resumen del mes">
          <div className="panel">
            <div className="coverage-summary">
              <div>
                <strong>
                  {stats.percent === null
                    ? "Sin puestos requeridos"
                    : `${stats.percent}% confirmado`}
                </strong>
                <p className="muted">
                  {stats.confirmed} de {stats.total} puestos · {stats.meetings}{" "}
                  {stats.meetings === 1 ? "reunión" : "reuniones"}
                </p>
              </div>
              {stats.total > 0 && (
                <span className="coverage-badge" data-coverage={summaryColor}>
                  {stats.criticalOpen > 0
                    ? `Falta${stats.criticalOpen > 1 ? "n" : ""} ${stats.criticalOpen} crítico${stats.criticalOpen > 1 ? "s" : ""}`
                    : "Críticos confirmados"}
                </span>
              )}
            </div>
            <p className="coverage-summary-facts">
              <span className="pill">{stats.pending} sin responder</span>
              <span className="pill">{stats.unavailable} no pueden</span>
            </p>
          </div>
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
                    <span
                      className="coverage-badge"
                      data-coverage={coverageColor(
                        m.total - m.missing,
                        m.total,
                        m.criticalMissing > 0,
                      )}
                    >
                      {m.percent}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Todo confirmado.</p>
            )}
          </div>
        </section>
      )}
      <CoverageMatrix key={month} meetings={meetings} rows={rows} />
    </>
  );
}
