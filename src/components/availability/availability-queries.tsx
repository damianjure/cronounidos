import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { MeetingAskCard } from "@/components/availability/meeting-ask";
import { loadMeetingAsks } from "@/lib/availability/asks";
import { availabilityRequests } from "@/lib/availability/requests";
import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";

export async function AvailabilityQueries({
  client,
}: {
  client: SupabaseClient;
}) {
  const [asked, meetingAsked] = await Promise.all([
    client.rpc("list_my_availability_requests"),
    loadMeetingAsks(client),
  ]);
  const requests = availabilityRequests.safeParse(asked.data);
  const pendingRows = (requests.data ?? []).filter(
    (r) => r.answer === "pending" && !r.auto_absence,
  );
  const answeredRows = (requests.data ?? []).filter(
    (r) => r.answer !== "pending" || r.auto_absence,
  );
  const pendingCount = pendingRows.length;
  return (
    <>
      {meetingAsked === null && <ErrorState title="No se pudo cargar" />}
      {meetingAsked?.map((ask) => (
        <MeetingAskCard key={`${ask.meeting_id}`} ask={ask} />
      ))}
      {asked.error || !requests.success ? (
        <ErrorState title="No se pudo cargar" />
      ) : requests.data.length === 0 ? (
        meetingAsked?.length ? null : (
          <EmptyState title="No hay consultas de disponibilidad" />
        )
      ) : (
        <section className="panel" aria-labelledby="asked-title">
          <h2 id="asked-title">¿Podés servir en estas fechas?</h2>
          <p>
            <StatusPill
              tone={pendingCount > 0 ? "warn" : "ok"}
              icon={pendingCount > 0 ? "clock" : "check"}
            >
              {pendingCount > 0
                ? `${pendingCount} por responder`
                : "Todo respondido"}
            </StatusPill>
          </p>
          {pendingRows.length > 0 && (
            <ul className="member-list">
              {pendingRows.map((r) => (
                <li key={`${r.team_id}-${r.date}`} className="home-assignment">
                  <div>
                    <strong>{dateLabel(r.date)}</strong>
                    <p className="muted">
                      {r.team_name}
                      {r.role_name ? ` · como ${r.role_name}` : ""}
                    </p>
                  </div>
                  <form action={respondAvailability}>
                    <input type="hidden" name="teamId" value={r.team_id} />
                    <input type="hidden" name="date" value={r.date} />
                    <SubmitButton
                      name="response"
                      value="can"
                      variant="outline"
                      pendingText="Guardando…"
                    >
                      Disponible
                    </SubmitButton>{" "}
                    <SubmitButton
                      name="response"
                      value="cannot"
                      variant="outline"
                      pendingText="Guardando…"
                    >
                      No disponible
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {answeredRows.length > 0 && (
            <>
              <h3>Ya enviadas</h3>
              <ul className="member-list">
                {answeredRows.map((r) => (
                  <li
                    key={`${r.team_id}-${r.date}`}
                    className="home-assignment"
                  >
                    <div>
                      <strong>{dateLabel(r.date)}</strong>
                      <p className="muted">
                        {r.team_name}
                        {r.role_name ? ` · como ${r.role_name}` : ""}
                        {r.auto_absence
                          ? " · Por tu ausencia cargada"
                          : r.responded_at
                            ? ` · Respuesta guardada · ${timeLabel(r.responded_at, ARGENTINA_ZONE)}`
                            : ""}
                      </p>
                    </div>
                    {r.answer === "can" && !r.auto_absence ? (
                      <StatusPill tone="ok" icon="check">
                        Disponible · todavía sin puesto
                      </StatusPill>
                    ) : (
                      <StatusPill tone="bad" icon="alert">
                        No disponible
                      </StatusPill>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <p className="page-action">
        <Link
          className="button button-outline"
          href="/mi-servicio?tab=disponibilidad"
        >
          Marcar mi disponibilidad
        </Link>
      </p>
    </>
  );
}
