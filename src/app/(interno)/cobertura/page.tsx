import { notFound } from "next/navigation";
import { isDbError } from "@/lib/db-errors";
import { requireAccess } from "@/lib/auth";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import {
  coverageColor,
  attentionDetail,
  criticalChip,
  matrixRows,
  monthCoverageStats,
  participantCoverageFailed,
  participantCoverageRows,
  participantMatrixRows,
} from "@/lib/staffing/coverage";
import { DateTile } from "@/components/date-tile";
import { ChipPill, StatusPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { coverageChip } from "@/lib/status-chip";
import { CoverageMatrix } from "@/components/coverage-matrix";
import { CoverageMonthNav, CoverageTabs } from "@/components/coverage-tabs";
import { permissionRpc } from "@/lib/permission-rpc";
export const metadata = { title: "Calendario · Puestos" };

export default async function Coverage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; reunion?: string }>;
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
  const [calendar, matrix, participants, planner, scope] = await Promise.all([
    access.client.rpc("calendar_overview", args),
    access.client.rpc("coverage_matrix", args),
    access.client.rpc("participant_coverage", args),
    permissionRpc(access.client, "can_edit_meetings", { p_org: access.orgId }),
    access.client.rpc("coverage_scope", { p_org: access.orgId }),
  ]);
  if (calendar.error || matrix.error) {
    if (isDbError(calendar.error ?? matrix.error, "forbidden")) notFound();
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
  const monthLabel = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const chip = criticalChip(stats.criticalOpen);
  const attentionRow = (m: (typeof stats.attention)[number]) => (
    <TapRow
      key={m.id}
      href={`/cronograma/${m.id}/personas?volver=puestos`}
      lead={<DateTile date={m.date} kind="weekday" />}
      title={m.title}
      detail={attentionDetail(m)}
      trail={
        <ChipPill
          chip={coverageChip(
            m.percent ?? 0,
            coverageColor(m.total - m.missing, m.total, m.criticalMissing > 0),
          )}
        />
      }
    />
  );
  return (
    <>
      <div className="page-heading">
        <h1>Reuniones</h1>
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
            <div className="coverage-head">
              <div>
                <strong>
                  {stats.percent === null
                    ? "Sin puestos requeridos"
                    : `${stats.percent} % confirmado`}
                </strong>
                <p className="muted">
                  {stats.confirmed} de {stats.total} puestos
                  {scope.data === "team" ? " de tu equipo" : ""} ·{" "}
                  {stats.meetings}{" "}
                  {stats.meetings === 1 ? "reunión" : "reuniones"}
                </p>
              </div>
              {stats.total > 0 && (
                <StatusPill
                  tone={chip.color === "red" ? "bad" : "ok"}
                  icon={chip.color === "red" ? "alert" : "check"}
                >
                  {chip.text}
                </StatusPill>
              )}
            </div>
            <div className="coverage-facts">
              <div data-tone="warn">
                <strong>{stats.pending}</strong> sin responder
              </div>
              <div data-tone="bad">
                <strong>{stats.unavailable}</strong>{" "}
                {stats.unavailable === 1 ? "no puede" : "no pueden"}
              </div>
            </div>
          </div>
          <div>
            <h2 className="inicio-group-title">Para atender</h2>
            {stats.attention.length ? (
              <>
                <TapList>
                  {stats.attention.slice(0, 5).map(attentionRow)}
                </TapList>
                {stats.attention.length > 5 && (
                  <details className="attention-more">
                    <summary>Ver las {stats.attention.length}</summary>
                    <TapList>
                      {stats.attention.slice(5).map(attentionRow)}
                    </TapList>
                  </details>
                )}
              </>
            ) : (
              <p className="muted">Todo confirmado.</p>
            )}
          </div>
        </section>
      )}
      <CoverageMatrix
        key={month}
        meetings={meetings}
        rows={rows}
        today={today}
        wanted={query.reunion}
      />
    </>
  );
}
