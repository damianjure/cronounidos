import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { profileCompletion } from "@/lib/profile";
import { ChevronRight } from "lucide-react";
import { StatusPill, issuePill } from "@/components/status-pill";
import { DateTile } from "@/components/date-tile";
import { appPath } from "@/lib/app-path";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { argentinaDate, titleHasDate } from "@/lib/schedule-list";
import { listFilters } from "@/lib/schedule-list";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { resumeMemberLink } from "@/lib/auth-pages";
import { calendarAssignment } from "@/lib/calendar/ics";
import { onboardingSteps, personalSteps } from "@/lib/onboarding";
import { homeNextCard } from "@/lib/home-next";
import { z } from "zod";
import { logEvent } from "@/lib/log";
import { participationMeetings } from "@/lib/home-participation";
import {
  LEVEL_LABEL,
  SPECIAL_LABEL,
  showWelcome,
  welcome,
} from "@/lib/welcome";
import { acknowledgeWelcome, dismissFirstSteps } from "./actions";
import { respondAssignments } from "../confirmaciones/actions";
import { DeclineForm } from "@/components/confirmations/decline-form";
import {
  confirmationSnapshot,
  expectedRows,
  topActionRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { respondInvitation } from "../ensayos/actions";
import { InvitationOffers } from "@/components/invitation-offers";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import {
  offerList,
  offerResultMessage,
  rehearsalResultMessage,
  responsibleResultMessage,
} from "@/lib/invitation-offers";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer } from "@/lib/nav";
import {
  areaOverviewSchema,
  areaTeamSchema,
  myOpenTasksSchema,
} from "@/lib/area-prep";
import {
  areaChip,
  areasReady,
  firstName,
  meetingPill,
  nextPendingArea,
} from "@/lib/home-admin";
export const metadata = { title: "Inicio" };

export default async function Dashboard({
  searchParams,
}: {
  searchParams?: Promise<{
    oferta?: string;
    responsable?: string;
    ensayo?: string;
  }>;
}) {
  const query = await searchParams;
  const offerResult = offerResultMessage(query?.oferta);
  const responsibleResult = responsibleResultMessage(query?.responsable);
  const rehearsalResult = rehearsalResultMessage(query?.ensayo);
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  await resumeMemberLink();
  // An account that already exists receives an invitation here (it adds access,
  // never replaces it). A failed call never blocks the page.
  try {
    const claim = await access.client.rpc("claim_my_invitation");
    // Supabase answers failures as values: log the code, never the details.
    if (claim.error)
      logEvent("warn", "claim_my_invitation_failed", {
        code: claim.error.code ?? "unknown",
      });
  } catch {
    /* the page opens as before */
  }
  // Every approved account gets its own directory person (never a duplicate
  // of one that matches its verified email; that one is still confirmed).
  // Whether the account has its person feeds «Primeros pasos»; unknown stays null.
  let linked: boolean | null = null;
  try {
    const ensured = await access.client.rpc("ensure_my_person");
    const parsed = z
      .object({ linked: z.boolean() })
      .safeParse(ensured.error ? null : ensured.data);
    if (parsed.success) linked = parsed.data.linked;
  } catch {
    /* the page opens as before */
  }
  const [notifications, edit, admin, upcoming, mine, intro, profile, asked] =
    await Promise.all([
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
        .limit(4),
      // Only the caller's own published assignments, never the meetings an
      // administrator can confirm for others.
      access.client.rpc("my_assignment_calendar"),
      access.client.rpc("my_welcome"),
      // Decoration only: a failed read just drops the greeting.
      access.client
        .from("profiles")
        .select("display_name,avatar_path,profile_completed_at,person_id")
        .eq("user_id", access.user.id)
        .maybeSingle(),
      // V2 · etapa 4: consultas de disponibilidad por responder.
      access.client.rpc("list_my_availability_requests"),
    ]);
  // First entry: complete the data before the dashboard. Unknown (read failed
  // or migration pending) never blocks.
  if (profileCompletion(profile.data) === false) redirect("/completar-perfil");
  const greeting = firstName(profile.data?.display_name);
  // Decoration: no photo (or a failed link) shows the initials.
  // A failed or malformed summary just hides the card.
  const introParsed = welcome.safeParse(intro.data);
  const firstEntry = introParsed.success ? introParsed.data : null;
  const own = z.array(calendarAssignment).safeParse(mine.data);
  // Each card degrades on its own: supabase-js returns errors as values, so a
  // failed query must never take the whole home down on a Sunday.
  const assignmentsFailed = !!mine.error || !own.success;
  const upcomingFailed = !!upcoming.error;
  const permissionsFailed = !!edit.error || !!admin.error;
  const canEdit = !edit.error && !!edit.data;
  const canAdmin = !admin.error && !!admin.data;
  const count = notifications.error ? 0 : (notifications.count ?? 0);
  const today = listFilters({}).today;
  const nextMeeting = upcoming.data?.[0];
  const personalEarly = !canAdmin && !admin.error;
  // CONF-10: every read that needs only what the first batch gave runs in one
  // more round instead of ~10 in series. Each keeps its own failure handling:
  // errors come back as values and the thrown ones are caught per read.
  const [
    greetingPhotos,
    roles,
    nextLive,
    onboardingRead,
    dismissalRead,
    summary,
    myTasksRaw,
    rehearsalRaw,
    offersRaw,
    proposalRowsRead,
  ] = await Promise.all([
    avatarUrls(access.client, [profile.data?.avatar_path]),
    loadNavContext(access.client, access.orgId, access.user.id),
    // A failed read just keeps the planned label.
    nextMeeting
      ? access.client
          .from("meeting_live_state")
          .select("status")
          .eq("meeting_id", nextMeeting.id)
          .maybeSingle()
      : null,
    canAdmin
      ? access.client.rpc("onboarding_counts", { p_org: access.orgId })
      : null,
    personalEarly
      ? Promise.resolve(
          access.client
            .from("first_steps_dismissals")
            .select("user_id")
            .eq("user_id", access.user.id)
            .maybeSingle(),
        ).catch(() => null) // shown as before
      : null,
    canEdit && nextMeeting
      ? access.client.rpc("meeting_summary", { p_meeting: nextMeeting.id })
      : null,
    access.client.rpc("my_open_tasks", { p_org: access.orgId }),
    access.client.rpc("my_rehearsal_invitations"),
    access.client.rpc("my_invitation_offers"),
    access.client
      .from("team_responsible_proposals")
      .select("id,team_id,proposed_by")
      .eq("user_id", access.user.id)
      .eq("status", "pending"),
  ]);
  const greetingPhoto = greetingPhotos.get(profile.data?.avatar_path ?? "");
  // Producción / Admin: how each area is preparing the next meeting, apart from
  // staffing coverage. Degrades on its own like every other card.
  const seesAreas = !!roles && isProducer(roles);
  // A failed read just keeps the planned label.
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
        .safeParse(onboardingRead?.data)
    : null;
  // Everyone else gets a personal card with only their own steps (no counts,
  // nobody else's data). Needs the admin read to have succeeded.
  const personal = !canAdmin && !admin.error;
  const firstResponsible = roles?.areas.find((a) => a.level === "responsible");
  let teamMembers: number | null = null;
  if (personal && firstResponsible) {
    try {
      const team = areaTeamSchema.safeParse(
        (
          await access.client.rpc("list_area_team", {
            p_team: firstResponsible.teamId,
          })
        ).data,
      );
      if (team.success) teamMembers = team.data.members.length;
    } catch {
      /* the step is left out */
    }
  }
  // A failed read shows the card as before (never hides on a guess).
  const dismissed = !!dismissalRead?.data;
  // CONF-13: how many dates the person still has to answer (null if unknown).
  const askedPending = asked.error
    ? null
    : Array.isArray(asked.data)
      ? (asked.data as { answer?: string; auto_absence?: boolean }[]).filter(
          (r) => r.answer === "pending" && !r.auto_absence,
        ).length
      : null;
  const steps = counts?.success
    ? onboardingSteps(counts.data, { linked })
    : personal && !dismissed
      ? personalSteps({
          linked,
          pendingAssignments:
            mine.error || !own.success
              ? null
              : own.data.filter(
                  (row) =>
                    row.status === "pending" &&
                    argentinaDate(new Date(row.starts_at)) >= today,
                ).length,
          pendingDates: askedPending,
          teamMembers,
        })
      : [];
  // Finished steps collapse into a count; only what is left is listed.
  const setup = steps.filter((step) => !step.done);
  const zone = "America/Argentina/Buenos_Aires";
  const assignments = own.success
    ? participationMeetings(own.data, today, (startsAt) =>
        argentinaDate(new Date(startsAt)),
      ).slice(0, 3)
    : [];
  const areas = seesAreas && overview?.success ? overview.data : [];
  const pendingAreas = areas.filter((a) => a.state === "pending").length;
  const { ready: readyAreas, total: totalAreas } = areasReady(areas);
  const firstPending = nextPendingArea(areas);
  const responsibleArea = !!roles?.areas.some((a) => a.level === "responsible");
  // What needs the person now; each line has one action that goes where it
  // gets done.
  // A person who cannot edit already gets "Respondé tus asignaciones" as
  // their next step, and one who can edit sees «Tus asignaciones» open right
  // below, so the same count is repeated as a to-do row only when permissions
  // could not be read and neither of those appears.
  const nextStepAsksToRespond = !canEdit && !permissionsFailed;
  // That step then shows the first assignment itself, so every assignment
  // appears once: the first in the step, the rest under «Otras asignaciones».
  const stepShowsAssignment =
    nextStepAsksToRespond && !!assignments[0]?.pending;
  // Answer from here when the person's own rows can be read; otherwise the
  // links to Confirmaciones remain (never a form without the rows it answers).
  let inline: { personId: string; expected: unknown[] } | null = null;
  const ownPersonId = profile.data?.person_id;
  if (stepShowsAssignment && ownPersonId) {
    try {
      const response = await access.client.rpc("get_meeting_confirmations", {
        p_meeting: assignments[0].id,
      });
      const parsed = confirmationSnapshot.safeParse(
        response.error ? null : response.data,
      );
      if (parsed.success) {
        // Only rows still waiting: «Confirmo» never overwrites a «no puedo».
        // CONF-8: with a meeting post plus specific activities, «Confirmo» covers
        // the meeting post alone, like the top action in Confirmaciones.
        const own = topActionRows(
          parsed.data.assignments.filter((a) => a.personId === ownPersonId),
        ).filter((a) => a.status === "pending");
        if (own.length > 0)
          inline = {
            personId: ownPersonId,
            expected: expectedRows(own as ConfirmationRow[]),
          };
      }
    } catch {
      /* the links keep working */
    }
  }
  const listedAssignments = stepShowsAssignment
    ? assignments.slice(1)
    : assignments;
  // The same meeting is not repeated as the big next-meeting card, unless that
  // card carries the area progress this person works from.
  const nextIsAssigned =
    !!nextMeeting && assignments.some((a) => a.id === nextMeeting.id);
  const hideNextCard =
    stepShowsAssignment && nextIsAssigned && totalAreas === 0;
  // V2 · etapa 7: quien planifica ve qué falta en la próxima reunión. Sin
  // permiso no hay asuntos; cualquier otro fallo se dice, nunca parece «al día».
  const summaryDenied = !!summary?.error?.message.includes("Forbidden");
  const summaryFailed = !!summary?.error && !summaryDenied;
  const attention: { kind: string; label: string }[] =
    summary && !summary.error && Array.isArray(summary.data?.attention)
      ? summary.data.attention
      : [];
  const KIND_TAG: Record<string, string> = {
    critical: "Crítico",
    required: "Requerido",
    task: "Tarea",
  };
  const askedFailed = !!asked.error;
  const pendingDates = askedPending ?? 0;
  const todo = [
    ...(summaryFailed && nextMeeting
      ? [
          {
            tag: "Programa",
            label: "No pudimos leer los asuntos de la próxima reunión",
            action: "Reintentar",
            description: "Reintentar leer los asuntos de la próxima reunión",
            href: `/cronograma/${nextMeeting.id}/resumen`,
          },
        ]
      : []),
    ...attention.map((a) => ({
      tag: KIND_TAG[a.kind] ?? "Asunto",
      label: a.label,
      action: "Ver",
      description: `Ver ${a.label}`,
      href: `/cronograma/${nextMeeting?.id}/resumen`,
    })),
    askedFailed && {
      tag: "Disponibilidad",
      label: "No pudimos leer tus consultas de disponibilidad",
      action: "Ver",
      description: "Ver tus consultas de disponibilidad",
      href: "/disponibilidad",
    },
    pendingDates > 0 && {
      tag: "Disponibilidad",
      label: `${pendingDates} ${
        pendingDates === 1 ? "fecha" : "fechas"
      } de disponibilidad por responder`,
      action: "Responder",
      description: "Responder disponibilidad",
      href: "/disponibilidad",
    },
    assignments.length > 0 &&
      permissionsFailed && {
        tag: "Asignación",
        label: `${assignments.length} ${
          assignments.length === 1
            ? "asignación por responder"
            : "asignaciones por responder"
        }`,
        action: "Ver",
        description: "Ver asignaciones por responder",
        href: "#assignments-title",
      },
    pendingAreas > 0 && {
      tag: "Áreas",
      label: `${pendingAreas} ${
        pendingAreas === 1 ? "área pendiente" : "áreas pendientes"
      }`,
      action: "Ver",
      description: "Ver áreas pendientes",
      href: "#areas-title",
    },
    count > 0 && {
      tag: "Feedback",
      label: `${count} feedback sin responder`,
      action: "Responder",
      description: "Responder feedback",
      href: "/feedback",
    },
  ]
    .filter(Boolean)
    // Hasta tres asuntos por atender (plan V2, etapa 6).
    .slice(0, 3) as {
    tag: string;
    label: string;
    action: string;
    description: string;
    href: string;
  }[];
  const following = nextMeeting ? (upcoming.data ?? []).slice(1) : [];
  // R-15: a task assigned to me counts as something pending; a failed read
  // leaves Inicio exactly as it was.
  const myTasksRead = myOpenTasksSchema.safeParse(myTasksRaw.data);
  const myTasks = myTasksRead.success ? myTasksRead.data : [];
  const nothingPending =
    !assignmentsFailed &&
    !upcomingFailed &&
    !assignments.length &&
    !following.length &&
    !myTasks.length;
  // V2 · etapa 5: invitaciones a ensayos de otros equipos (solo ve las suyas el
  // Responsable del equipo invitado). Una lectura fallida no bloquea el Inicio.
  const rehearsalInvites = z
    .array(
      z.object({
        invitation_id: z.uuid(),
        title: z.string(),
        date: z.string(),
        start_local_time: z.string(),
        owner_team_name: z.string(),
        team_name: z.string(),
      }),
    )
    .safeParse(rehearsalRaw.data ?? []);
  // E16: the teams of an invitation are offers; one block, each team apart.
  const offers = offerList.safeParse(offersRaw.data ?? []);
  // E17 T3: pending proposals to be Responsable of a team (RLS: only mine).
  const proposalRows = proposalRowsRead.data ?? [];
  const proposalTeams = proposalRows.length
    ? ((
        await access.client
          .from("teams")
          .select("id,name")
          .in(
            "id",
            proposalRows.map((r) => r.team_id as string),
          )
      ).data ?? [])
    : [];
  const proposals = proposalRows.map((r) => ({
    id: r.id as string,
    team:
      (proposalTeams.find((t) => t.id === r.team_id)?.name as string) ??
      "un equipo",
    proposedBy: null as string | null,
  }));
  const heldTeams =
    offers.success && offers.data.length > 0
      ? ((
          await access.client
            .from("area_roles")
            .select("team_id")
            .eq("user_id", access.user.id)
        ).data ?? [])
      : [];
  const todoInCard =
    canEdit && !!nextMeeting && !!nextCard && !hideNextCard && todo.length > 0;
  return (
    <>
      {responsibleResult ? (
        <div
          className={`notice${responsibleResult.ok ? "" : " error"}`}
          role="status"
        >
          <p>{responsibleResult.text}</p>
          {responsibleResult.links.map((l) => (
            <p key={l.href}>
              <Link className="link-action" href={l.href}>
                {l.label}
              </Link>
            </p>
          ))}
        </div>
      ) : null}
      {rehearsalResult ? (
        <p
          className={`notice${rehearsalResult.ok ? "" : " error"}`}
          role="status"
        >
          {rehearsalResult.text}
        </p>
      ) : null}
      <ResponsibleProposals proposals={proposals} />
      {offerResult ? (
        <p
          className={`notice${/^Acept|^Rechaz/.test(offerResult) ? "" : " error"}`}
          role="status"
        >
          {offerResult}
        </p>
      ) : null}
      {offers.success ? (
        <InvitationOffers offers={offers.data} accepted={heldTeams.length} />
      ) : null}
      {rehearsalInvites.success && rehearsalInvites.data.length > 0 ? (
        <section
          className="panel rehearsal-invite"
          aria-labelledby="rehearsal-inv-title"
        >
          <h2 id="rehearsal-inv-title">Invitación a ensayo</h2>
          <ul className="member-list">
            {rehearsalInvites.data.map((i) => (
              <li key={i.invitation_id}>
                <strong>
                  {i.owner_team_name} invita a {i.team_name}
                </strong>
                <div className="muted">
                  {i.title} · {dateLabel(i.date)} ·{" "}
                  {i.start_local_time.slice(0, 5)}
                </div>
                <p className="muted">
                  Si aceptás, {i.team_name} verá este ensayo y podrás asignar
                  personas.
                </p>
                <form action={respondInvitation} className="inline-form">
                  <input
                    type="hidden"
                    name="invitation"
                    value={i.invitation_id}
                  />
                  <button
                    className="button button-primary"
                    name="accept"
                    value="si"
                  >
                    Aceptar
                  </button>
                  <button
                    className="button button-outline"
                    name="accept"
                    value="no"
                  >
                    Rechazar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="page-heading">
        <div>
          {greeting && (
            <p className="muted profile-summary">
              <Avatar
                url={greetingPhoto}
                initials={initials("", "", profile.data?.display_name ?? "")}
                size="sm"
              />
              Hola, {greeting}
            </p>
          )}
          <h1>Inicio</h1>
        </div>
      </div>
      {showWelcome(firstEntry) && firstEntry && (
        <section className="panel home-flat" aria-labelledby="welcome-title">
          <h2 id="welcome-title">Tu cuenta está lista</h2>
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
          <form action={acknowledgeWelcome}>
            <SubmitButton variant="outline">Listo</SubmitButton>
          </form>
        </section>
      )}
      {!(canEdit && nextMeeting) && (
        <section className="panel home-step" aria-labelledby="next-step-title">
          <p className="home-next-kicker">
            {stepShowsAssignment
              ? "Tu próxima participación"
              : "Tu próximo paso"}
          </p>
          {permissionsFailed ? (
            <p id="next-step-title" className="muted" role="status">
              No pudimos verificar tus permisos. Probá de nuevo en un rato.
            </p>
          ) : stepShowsAssignment ? (
            <>
              <h2 id="next-step-title">{assignments[0].title}</h2>
              <p className="muted">
                <time dateTime={assignments[0].startsAt}>
                  {dateLabel(assignments[0].date)} ·{" "}
                  {timeLabel(assignments[0].startsAt, zone)}
                </time>
              </p>
              <p>
                <StatusPill tone="warn" icon="clock">
                  Por confirmar
                </StatusPill>
              </p>
              <hr className="home-step-rule" />
              <p>¿Podés confirmar tu participación?</p>
              {inline ? (
                <div className="home-step-actions">
                  <form action={respondAssignments}>
                    <input type="hidden" name="volver" value="inicio" />
                    <input
                      type="hidden"
                      name="meetingId"
                      value={assignments[0].id}
                    />
                    <input
                      type="hidden"
                      name="personId"
                      value={inline.personId}
                    />
                    <input
                      type="hidden"
                      name="expected"
                      value={JSON.stringify(inline.expected)}
                    />
                    <SubmitButton name="status" value="confirmed">
                      Confirmo
                    </SubmitButton>
                  </form>
                  <DeclineForm
                    hidden={
                      <>
                        <input type="hidden" name="volver" value="inicio" />
                        <input
                          type="hidden"
                          name="meetingId"
                          value={assignments[0].id}
                        />
                        <input
                          type="hidden"
                          name="personId"
                          value={inline.personId}
                        />
                        <input
                          type="hidden"
                          name="expected"
                          value={JSON.stringify(inline.expected)}
                        />
                      </>
                    }
                  />
                </div>
              ) : (
                <div className="home-step-actions">
                  <Button asChild>
                    <Link
                      href={`/confirmaciones?meeting=${assignments[0].id}`}
                      aria-label={`Responder asignaciones de ${assignments[0].title}`}
                    >
                      Ver y confirmar
                    </Link>
                  </Button>
                  <Link
                    className="button button-outline"
                    href={`/confirmaciones?meeting=${assignments[0].id}`}
                  >
                    Ver y avisar que no puedo
                  </Link>
                </div>
              )}
              {!assignmentsFailed && (
                <p>
                  <a
                    href={appPath("/api/calendario/mis-asignaciones")}
                    download
                  >
                    Agregar a mi calendario
                  </a>
                </p>
              )}
            </>
          ) : (
            <>
              <h2 id="next-step-title">
                {canEdit
                  ? "Prepará la próxima reunión"
                  : myTasks.length
                    ? "Tenés tareas pendientes"
                    : "Mirá el cronograma"}
              </h2>
              <p className="muted">
                {canEdit
                  ? "Publicala cuando esté lista."
                  : assignmentsFailed
                    ? "Mirá el cronograma y tus asignaciones."
                    : myTasks.length
                      ? "Tenés tareas pendientes en tu equipo."
                      : "No tenés nada para responder."}
              </p>
              <Button asChild>
                <Link
                  href={
                    canEdit
                      ? "/cronograma/nueva"
                      : myTasks.length
                        ? `/mi-area?area=${myTasks[0].teamId}&meeting=${myTasks[0].meetingId}`
                        : "/cronograma"
                  }
                >
                  {canEdit
                    ? "Preparar una reunión"
                    : myTasks.length
                      ? "Ver mi tarea"
                      : "Ver cronograma"}
                </Link>
              </Button>
            </>
          )}
        </section>
      )}
      {nextMeeting && nextCard && !hideNextCard && (
        <section
          className={
            firstPending && totalAreas > 0 && !nextCard.live
              ? "home-next home-next-focus"
              : "home-next"
          }
          aria-labelledby="next-meeting-title"
        >
          <p className="home-next-kicker">{nextCard.kicker}</p>
          <p>
            <StatusPill
              tone={
                nextCard.live || nextMeeting.status !== "draft"
                  ? "ok"
                  : "neutral"
              }
              icon={
                nextCard.live || nextMeeting.status !== "draft"
                  ? "check"
                  : "edit"
              }
            >
              {meetingPill({ status: nextMeeting.status, live: nextCard.live })}
            </StatusPill>
          </p>
          <div className="home-card-head">
            <DateTile date={nextMeeting.date} />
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
          </div>
          {!titleHasDate(nextMeeting.title, nextMeeting.date) && (
            <p>
              <time dateTime={nextMeeting.date}>
                {dateLabel(nextMeeting.date)}
              </time>
            </p>
          )}
          {nextCard.live && canEdit && (
            <Link className="live-bar" href={`/en-vivo/${nextMeeting.id}`}>
              <span className="live-bar-pulse" aria-hidden="true" />
              <span>
                <strong>En vivo · {nextMeeting.title}</strong>
                <small>Abrir en vivo</small>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          )}
          {totalAreas > 0 && (
            <>
              <p className="home-next-areas">
                Áreas listas {readyAreas} de {totalAreas}
                {readyAreas === 0 ? " · Sin empezar" : ""}
              </p>
              <div
                className="home-progress"
                role="progressbar"
                aria-label="Áreas listas"
                aria-valuemin={0}
                aria-valuemax={totalAreas}
                aria-valuenow={readyAreas}
              >
                <span
                  style={{ width: `${(readyAreas / totalAreas) * 100}%` }}
                />
              </div>
              {firstPending && (
                <Link
                  className={
                    firstPending && !nextCard.live
                      ? "button button-primary"
                      : "button button-outline"
                  }
                  href={`/mi-area?area=${firstPending.teamId}&meeting=${nextMeeting.id}`}
                >
                  Completar áreas pendientes
                </Link>
              )}
            </>
          )}
          {todoInCard && (
            <div className="home-card-issues">
              <h3 id="todo-title">
                {todo.length} {todo.length === 1 ? "asunto" : "asuntos"} · Para
                atender
              </h3>
              <ul className="home-todo">
                {todo.map((entry, index) => (
                  <li key={`${entry.href}|${index}`}>
                    <StatusPill {...issuePill(entry.tag)}>
                      {entry.tag}
                    </StatusPill>
                    <span>{entry.label}</span>
                    <Link href={entry.href} aria-label={entry.description}>
                      {entry.action}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      {responsibleArea && (
        <p>
          <Link href="/mi-area">Mi equipo</Link>
        </p>
      )}
      {todo.length > 0 && !todoInCard && (
        <section className="panel home-flat" aria-labelledby="todo-title">
          <h2 id="todo-title">Para atender</h2>
          <ul className="home-todo">
            {todo.map((entry, index) => (
              <li key={`${entry.href}|${index}`}>
                <StatusPill {...issuePill(entry.tag)}>{entry.tag}</StatusPill>
                <span>{entry.label}</span>
                <Link href={entry.href} aria-label={entry.description}>
                  {entry.action}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {setup.length > 0 && (
        <details className="panel home-setup">
          <summary>
            <span>
              Primeros pasos{" "}
              <span className="muted">
                · {steps.length - setup.length} de {steps.length} listos
              </span>
            </span>
          </summary>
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
          {personal && (
            <form action={dismissFirstSteps}>
              <SubmitButton variant="ghost">
                Descartar «Primeros pasos»
              </SubmitButton>
            </form>
          )}
        </details>
      )}
      {seesAreas && nextMeeting && (
        <section
          className="panel home-flat home-areas"
          aria-labelledby="areas-title"
        >
          <h2 id="areas-title">Áreas</h2>
          {overview?.success ? (
            <ul className="home-chips">
              {overview.data.map((area) => (
                <li key={area.teamId} className="pill">
                  {areaChip(area)}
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
      {myTasks.length > 0 && (
        <section className="panel" aria-labelledby="my-tasks-title">
          <h2 id="my-tasks-title">Tus tareas</h2>
          <ul className="member-list">
            {myTasks.map((t) => (
              <li key={t.taskId}>
                <strong>{t.title}</strong>{" "}
                <span className="pill">
                  {t.required ? "Necesaria" : "Opcional"}
                </span>{" "}
                {t.overdue && (
                  <span className="pill" data-tone="alert">
                    Vencida
                  </span>
                )}
                <p className="muted">
                  {t.teamName} · {t.meetingTitle}
                  {t.dueDate ? ` · fecha límite ${dateLabel(t.dueDate)}` : ""}
                </p>
                <Link
                  className="link-action"
                  href={`/mi-area?area=${t.teamId}&meeting=${t.meetingId}`}
                >
                  Ver la tarea
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {nothingPending && (
        <p className="empty home-empty-line" role="status">
          {nextMeeting
            ? pendingAreas > 0
              ? "No hay más reuniones próximas"
              : "Nada pendiente · No hay más reuniones próximas"
            : "Nada pendiente · Sin reuniones próximas"}
        </p>
      )}
      {!nothingPending &&
        !(stepShowsAssignment && listedAssignments.length === 0) && (
          <section
            className="panel home-fold home-flat"
            aria-labelledby="assignments-title"
          >
            <details open={canEdit || assignmentsFailed || undefined}>
              <summary>
                <h2 id="assignments-title">
                  {stepShowsAssignment
                    ? "Otras asignaciones"
                    : "Tus asignaciones"}
                  {listedAssignments.length
                    ? ` · ${listedAssignments.length}`
                    : ""}
                </h2>
              </summary>
              {assignmentsFailed ? (
                <p className="muted" role="status">
                  No pudimos cargar tus asignaciones. Probá de nuevo en un rato.
                </p>
              ) : listedAssignments.length ? (
                <ul className="member-list">
                  {listedAssignments.map((meeting) => (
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
                <p className="muted">No tenés nada para responder.</p>
              )}
              {/* The action belongs to the list above it, so it sits right
                  under it instead of floating as a block of its own. */}
              {!assignmentsFailed &&
                !stepShowsAssignment &&
                assignments.length > 0 && (
                  <p className="list-action">
                    <a
                      href={appPath("/api/calendario/mis-asignaciones")}
                      download
                    >
                      Agregar a mi calendario
                    </a>
                  </p>
                )}
            </details>
          </section>
        )}
      {!nothingPending && (
        <section
          className="panel home-fold home-flat"
          aria-labelledby="upcoming-title"
        >
          <details open={upcomingFailed || undefined}>
            <summary>
              <h2 id="upcoming-title">
                Próximas reuniones
                {following.length ? ` · ${following.length}` : ""}
              </h2>
            </summary>
            {upcomingFailed ? (
              <p className="muted" role="status">
                No pudimos cargar las próximas reuniones. Probá de nuevo en un
                rato.
              </p>
            ) : following.length ? (
              <ul className="member-list">
                {following.map((meeting) => (
                  <li key={meeting.id} className="home-meeting-item">
                    <DateTile date={meeting.date} />
                    <div>
                      <Link
                        className="touch-link"
                        href={`/cronograma/${meeting.id}/ver`}
                      >
                        {meeting.title}
                      </Link>
                      <p className="muted">
                        <time dateTime={meeting.date}>
                          {dateLabel(meeting.date)}
                        </time>{" "}
                        ·{" "}
                        {meeting.status === "draft" ? "Borrador" : "Publicado"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                {nextMeeting
                  ? "No hay más reuniones próximas."
                  : "No tenés reuniones próximas."}
              </p>
            )}
          </details>
        </section>
      )}
    </>
  );
}
