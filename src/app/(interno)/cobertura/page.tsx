import { SummaryBar } from "@/components/summary-bar";
import { monthTitle } from "@/lib/availability/calendar";
import { notFound } from "next/navigation";
import { isDbError } from "@/lib/db-errors";
import { requireAccess } from "@/lib/auth";
import { loadMyResponsibleTeams } from "@/lib/rehearsal-meeting";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import {
  coverageColor,
  attentionDetail,
  matrixRows,
  monthCoverageStats,
  noPostsText,
  participantCoverageFailed,
  participantCoverageRows,
  participantMatrixRows,
} from "@/lib/staffing/coverage";
import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { ChipPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { coverageChip } from "@/lib/status-chip";
import { CoverageMatrix } from "@/components/coverage-matrix";
import { CoverageMonthNav } from "@/components/coverage-tabs";
import { MeetingViews } from "@/components/meeting-views";
export const metadata = { title: "Cobertura" };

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
  const [calendar, matrix, participants, scope, ledTeams] = await Promise.all([
    access.client.rpc("calendar_overview", args),
    access.client.rpc("coverage_matrix", args),
    access.client.rpc("participant_coverage", args),
    access.client.rpc("coverage_scope", { p_org: access.orgId }),
    // Only to say «tu equipo» or «tus equipos»: a failed read says one.
    loadMyResponsibleTeams().then(
      (teams) => teams.length,
      () => 1,
    ),
  ]);
  if (calendar.error || matrix.error) {
    if (isDbError(calendar.error ?? matrix.error, "forbidden")) notFound();
    throw new Error("No se pudo consultar la cobertura.");
  }
  // The month also lists what already finished; here only what can still be
  // completed counts.
  const listed = calendarSnapshot.parse(calendar.data).meetings;
  const meetings = listed.filter((meeting) => !meeting.finished);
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
  const hasPosts = stats.meetings > 0 && stats.total > 0;
  const monthLabel = monthTitle(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)),
  );
  const attentionRow = (m: (typeof stats.attention)[number]) => (
    <TapRow
      key={m.id}
      href={`/cronograma/${m.id}/personas?volver=puestos`}
      lead={<DateTile date={m.date} />}
      title={m.title}
      detail={`${shortDayLabel(m.date)} · ${attentionDetail(m)}`}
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
        <MeetingViews current="cobertura" month={month} coverage />
      </div>
      <section className="ink-card coverage-card" aria-label="Resumen del mes">
        <CoverageMonthNav
          base="/cobertura"
          label={monthLabel}
          previous={range.previous}
          next={range.next}
          isCurrent={month === today.slice(0, 7)}
        />
        {stats.meetings > 0 && !hasPosts && (
          <p className="ink-card-line">
            <strong>
              {noPostsText({
                teams: scope.data === "team" ? ledTeams : null,
                had: listed.some(
                  (m) => (m.finished || m.date < today) && m.total > 0,
                ),
                optional: rows.length > 0,
              })}
            </strong>
          </p>
        )}
        {hasPosts && (
          <>
            <SummaryBar part={stats.confirmed} total={stats.total} />
            <p className="ink-card-line">
              <strong>
                {stats.confirmed} de {stats.total} confirmados
                {scope.data === "team" ? " de tu equipo" : ""}
              </strong>
              <span>
                {stats.pending}{" "}
                {stats.pending === 1 ? "pendiente" : "pendientes"} ·{" "}
                {stats.unavailable}{" "}
                {stats.unavailable === 1 ? "no puede" : "no pueden"}
              </span>
            </p>
          </>
        )}
      </section>
      {participantsFailed && (
        <p className="notice" role="alert">
          No se pudieron incluir los participantes: la cobertura mostrada puede
          estar incompleta.
        </p>
      )}
      {hasPosts && (
        <section className="coverage-overview" aria-label="Para atender">
          <div>
            <h2 className="inicio-group-title">Para atender</h2>
            {stats.attention.length ? (
              <TapList>{stats.attention.map(attentionRow)}</TapList>
            ) : (
              <p className="muted">Todo confirmado.</p>
            )}
          </div>
        </section>
      )}
      <details className="page-help">
        <summary>Ver el mes en tabla</summary>
        <CoverageMatrix
          key={month}
          meetings={meetings}
          rows={rows}
          today={today}
          wanted={query.reunion}
        />
      </details>
    </>
  );
}
