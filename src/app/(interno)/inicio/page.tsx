import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { appPath } from "@/lib/app-path";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { listFilters } from "@/lib/schedule-list";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { LogoutForm } from "@/components/logout-form";
import { calendarAssignment } from "@/lib/calendar/ics";
import { onboardingSteps } from "@/lib/onboarding";
import { homeNextCard } from "@/lib/home-next";
import { z } from "zod";
import { LEVEL_LABEL, SPECIAL_LABEL, showWelcome, welcome } from "@/lib/welcome";
import { acknowledgeWelcome } from "./actions";
import { loadNavContext } from "@/lib/nav-context";
import { areaOverviewSchema, areaProgress, stateLabel } from "@/lib/area-prep";
export default async function Dashboard() {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const [notifications, edit, admin, upcoming, mine, intro] = await Promise.all([
    access.client
      .from("personal_notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
    access.client.rpc("can_edit_meetings", { p_org: access.orgId }),
    access.client.rpc("has_permission", {
      p_org: access.orgId,
      p_permission: "administer",
      p_team: null,
    }),
    access.client
      .from("meeting_list")
      .select("id,title,date,status")
      .eq("org_id", access.orgId)
      .gte("date", listFilters({}).today)
      .in("status", ["draft", "published"])
      .order("date")
      .order("id")
      .limit(3),
    // Only the caller's own published assignments, never the meetings an
    // administrator can confirm for others.
    access.client.rpc("my_assignment_calendar"),
    access.client.rpc("my_welcome"),
  ]);
  // A failed or malformed summary just hides the card.
  const introParsed = welcome.safeParse(intro.data);
  const firstEntry = introParsed.success ? introParsed.data : null;
  const own = z.array(calendarAssignment).safeParse(mine.data);
  // Producción / Admin: how each area is preparing the next meeting, apart from
  // staffing coverage. Degrades on its own like every other card.
  const roles = await loadNavContext(access.client, access.orgId, access.user.id);
  const seesAreas = !!roles && (roles.admin || roles.special === "production");
  const nextMeeting = upcoming.data?.[0];
  // A failed read just keeps the planned label.
  const nextLive = nextMeeting
    ? await access.client
        .from("meeting_live_state")
        .select("status")
        .eq("meeting_id", nextMeeting.id)
        .maybeSingle()
    : null;
  const nextCard = nextMeeting
    ? homeNextCard({
        status: nextMeeting.status,
        liveStatus: nextLive?.data?.status ?? null,
      })
    : null;
  const overview =
    seesAreas && nextMeeting
      ? areaOverviewSchema.safeParse(
          (
            await access.client.rpc("area_overview", {
              p_meeting: nextMeeting.id,
            })
          ).data,
        )
      : null;
  // Each card degrades on its own: supabase-js returns errors as values, so a
  // failed query must never take the whole home down on a Sunday.
  const assignmentsFailed = !!mine.error || !own.success;
  const upcomingFailed = !!upcoming.error;
  const permissionsFailed = !!edit.error || !!admin.error;
  const canEdit = !edit.error && !!edit.data;
  const canAdmin = !admin.error && !!admin.data;
  const count = notifications.error ? 0 : (notifications.count ?? 0);
  const today = listFilters({}).today;
  // First-use checklist: administrators only, hidden once complete or if
  // the counts cannot be read (never blocks the page).
  const counts = canAdmin
    ? z
        .object({
          teams: z.number(),
          people: z.number(),
          roles: z.number(),
          meetings: z.number(),
          members: z.number(),
        })
        .safeParse(
          (
            await access.client.rpc("onboarding_counts", {
              p_org: access.orgId,
            })
          ).data,
        )
    : null;
  const steps = counts?.success ? onboardingSteps(counts.data) : [];
  // Finished steps collapse into a count; only what is left is listed.
  const setup = steps.filter((step) => !step.done);
  const zone = "America/Argentina/Buenos_Aires";
  const assignments = own.success
    ? [...new Map(own.data.map((row) => [row.meeting_id, row])).values()]
        .map((row) => ({
          id: row.meeting_id,
          title: row.title,
          startsAt: row.starts_at,
          date: new Date(row.starts_at).toLocaleDateString("en-CA", {
            timeZone: zone,
          }),
        }))
        .filter((meeting) => meeting.date >= today)
        .slice(0, 3)
    : [];
  const pendingAreas =
    seesAreas && overview?.success
      ? overview.data.filter((a) => a.state === "pending").length
      : 0;
  // What needs the person now; each line links to where it gets done.
  const todo = [
    assignments.length > 0 && {
      tag: "Asignación",
      label: `${assignments.length} ${
        assignments.length === 1
          ? "asignación por responder"
          : "asignaciones por responder"
      }`,
      href: "#assignments-title",
    },
    pendingAreas > 0 && {
      tag: "Áreas",
      label: `${pendingAreas} ${
        pendingAreas === 1 ? "área pendiente" : "áreas pendientes"
      }`,
      href: "#areas-title",
    },
    count > 0 && {
      tag: "Feedback",
      label: `Responder feedback · ${count} pendiente${count === 1 ? "" : "s"}`,
      href: "/feedback",
    },
  ].filter(Boolean) as { tag: string; label: string; href: string }[];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Inicio del equipo</h1>
          <p className="muted">
            El cronograma y tus equipos, en un mismo lugar.
          </p>
        </div>
      </div>
      {nextMeeting && nextCard && (
        <section className="home-next" aria-labelledby="next-meeting-title">
          <p className="home-next-kicker">{nextCard.kicker}</p>
          <h2 id="next-meeting-title">
            <Link
              href={
                nextCard.live && canEdit
                  ? `/en-vivo/${nextMeeting.id}`
                  : canEdit
                    ? `/cronograma/${nextMeeting.id}`
                    : `/cronograma/${nextMeeting.id}/ver`
              }
            >
              {nextMeeting.title}
            </Link>
          </h2>
          <p>
            <time dateTime={nextMeeting.date}>
              {dateLabel(nextMeeting.date)}
            </time>{" "}
            · {nextCard.state}
            {seesAreas && overview?.success && overview.data.length > 0
              ? ` · ${overview.data.filter((a) => a.state === "ready").length} de ${
                  overview.data.filter((a) => a.state !== "not_involved").length
                } áreas listas`
              : ""}
          </p>
        </section>
      )}
      {todo.length > 0 && (
        <section className="panel" aria-labelledby="todo-title">
          <h2 id="todo-title">Para hacer</h2>
          <ul className="home-todo">
            {todo.map((entry) => (
              <li key={entry.href}>
                <span className="pill">{entry.tag}</span>{" "}
                <Link href={entry.href}>{entry.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {setup.length > 0 && (
        <section className="panel" aria-labelledby="setup-title">
          <h2 id="setup-title">Primeros pasos</h2>
          <p className="muted">
            Lo mínimo para que tu equipo empiece a usar Crono US ·{" "}
            {steps.length - setup.length} de {steps.length} listos
          </p>
          <ol className="setup-steps">
            {setup.map((step) => (
              <li key={step.label}>
                <Link href={step.href}>
                  {step.label}
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      {seesAreas && nextMeeting && (
        <section className="panel" aria-labelledby="areas-title">
          <h2 id="areas-title">Preparación por área</h2>
          <p className="muted">
            {nextMeeting.title} · {dateLabel(nextMeeting.date)}. Es aparte de la
            cobertura de personas.
          </p>
          {overview?.success ? (
            <ul className="member-list">
              {overview.data.map((area) => (
                <li key={area.teamId}>
                  <strong>{area.name}</strong>{" "}
                  <span className="pill">{stateLabel(area.state)}</span>
                  <p className="muted">
                    {
                      areaProgress([
                        ...Array.from({ length: area.requiredDone }, () => ({
                          required: true,
                          done: true,
                        })),
                        ...Array.from(
                          { length: area.required - area.requiredDone },
                          () => ({ required: true, done: false }),
                        ),
                      ]).label
                    }
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" role="status">
              No pudimos cargar el estado de las áreas. Probá de nuevo en un
              rato.
            </p>
          )}
        </section>
      )}
      <section className="panel" aria-labelledby="assignments-title">
        <h2 id="assignments-title">Tus asignaciones</h2>
        {!assignmentsFailed && assignments.length > 0 && (
          <p>
            <a href={appPath("/api/calendario/mis-asignaciones")} download>
              Agregar mis asignaciones a mi calendario
            </a>
          </p>
        )}
        {assignmentsFailed ? (
          <p className="muted" role="status">
            No pudimos cargar tus asignaciones. Probá de nuevo en un rato.
          </p>
        ) : assignments.length ? (
          <ul className="member-list">
            {assignments.map((meeting) => (
              <li key={meeting.id} className="home-assignment">
                <div>
                  <strong>{meeting.title}</strong>
                  <p className="muted">
                    <time dateTime={meeting.startsAt}>
                      {dateLabel(meeting.date)} ·{" "}
                      {timeLabel(meeting.startsAt, zone)}
                    </time>
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link
                    href={`/confirmaciones?meeting=${meeting.id}`}
                    aria-label={`Responder asignaciones de ${meeting.title}`}
                  >
                    Responder
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            No tenés asignaciones para responder en los próximos encuentros.
          </p>
        )}
      </section>
      <section className="panel" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Próximos encuentros</h2>
        {upcomingFailed ? (
          <p className="muted" role="status">
            No pudimos cargar los próximos encuentros. Probá de nuevo en un
            rato.
          </p>
        ) : upcoming.data?.length ? (
          <ul className="member-list">
            {upcoming.data.map((meeting) => (
              <li key={meeting.id}>
                <Link href={`/cronograma/${meeting.id}/ver`}>
                  {meeting.title}
                </Link>
                <p className="muted">
                  <time dateTime={meeting.date}>{dateLabel(meeting.date)}</time>{" "}
                  · {meeting.status === "draft" ? "Borrador" : "Publicado"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            No hay próximos encuentros disponibles con tus permisos.
          </p>
        )}
      </section>
      {showWelcome(firstEntry) && firstEntry && (
        <section className="panel" aria-labelledby="welcome-title">
          <h2 id="welcome-title">Así quedó tu cuenta</h2>
          {firstEntry.special && (
            <p>
              Rol: <strong>{SPECIAL_LABEL[firstEntry.special]}</strong>
            </p>
          )}
          {firstEntry.areas.length > 0 ? (
            <ul className="welcome-areas">
              {firstEntry.areas.map((a) => (
                <li key={a.team} className="pill">
                  {a.team} · {LEVEL_LABEL[a.level]}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Todavía no tenés un área asignada.</p>
          )}
          {firstEntry.next ? (
            <>
              <p>
                Tu próxima asignación:{" "}
                <Link href={`/cronograma/${firstEntry.next.meetingId}/ver`}>
                  {firstEntry.next.title}
                </Link>{" "}
                · {firstEntry.next.date}
                {firstEntry.next.detail ? ` · ${firstEntry.next.detail}` : ""}
              </p>
              <p>
                <Link
                  href={`/cronograma/${firstEntry.next.meetingId}/participantes`}
                >
                  Confirmar participación
                </Link>
              </p>
            </>
          ) : (
            <p className="muted">Todavía no tenés asignaciones próximas.</p>
          )}
          <form action={acknowledgeWelcome}>
            <SubmitButton>Entendido</SubmitButton>
          </form>
        </section>
      )}
      <section className="panel" aria-labelledby="next-step-title">
        <h2 id="next-step-title">Tu próximo paso</h2>
        {permissionsFailed ? (
          <p className="muted" role="status">
            No pudimos verificar tus permisos. Probá de nuevo en un rato.
          </p>
        ) : (
          <>
            <p className="muted">
              {canEdit
                ? "Prepará el próximo encuentro y publicá el cronograma cuando esté listo."
                : "Consultá el cronograma y las asignaciones que tenés habilitadas."}
            </p>
            <p>
              <Button asChild>
                <Link href={canEdit ? "/cronograma/nueva" : "/cronograma"}>
                  {canEdit ? "Preparar una reunión" : "Ver cronograma"}
                </Link>
              </Button>
            </p>
          </>
        )}
        <div className="auth-links">
          {canEdit && <Link href="/cronograma">Ver cronograma</Link>}
          <Link href="/personas">Personas y equipos</Link>
          <Link href="/confirmaciones">Confirmaciones</Link>
          <Link href="/feedback">Mi feedback</Link>
          {canAdmin && <Link href="/administracion">Administrar accesos</Link>}
        </div>
      </section>
      <section className="panel" aria-labelledby="account-title">
        <h2 id="account-title">Tu cuenta</h2>
        <p className="muted">{access.user.email}</p>
        <p>
          <Link href="/disponibilidad">Mi disponibilidad</Link>
        </p>
        <LogoutForm>
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      </section>
    </>
  );
}
