import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { profileCompletion } from "@/lib/profile";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  ListChecks,
  MessageSquare,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ChipPill, StatusPill, issuePill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { answerChip, dueChip, type Chip } from "@/lib/status-chip";
import { matrixRows } from "@/lib/staffing/coverage";
import { missingLine, teamStaffing } from "@/lib/home-team";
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
import { ahoraKind, forYou } from "@/lib/home-groups";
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
  isWaiting,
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
    pendientes?: string;
  }>;
}) {
  const query = await searchParams;
  const showingAll = query?.pendientes === "1";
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
  // A team Responsable who is not Programa sees how their team stands for the
  // next meeting. A failed or forbidden read leaves Inicio as it was.
  let staffing: ReturnType<typeof teamStaffing> = null;
  if (firstResponsible && nextMeeting && !seesAreas) {
    try {
      const read = await access.client.rpc("coverage_matrix", {
        p_org: access.orgId,
        p_from: nextMeeting.date,
        p_to: nextMeeting.date,
      });
      const rows = matrixRows.safeParse(read.error ? null : read.data);
      if (rows.success)
        staffing = teamStaffing(
          rows.data,
          firstResponsible.teamId,
          nextMeeting.id,
        );
    } catch {
      /* the card is left out */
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
                    isWaiting(row.status) &&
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
        ).filter((a) => isWaiting(a.status));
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
  // The same meeting is not repeated as the big next-meeting card, unless that
  // card carries the area progress this person works from.
  const nextIsAssigned =
    !!nextMeeting && assignments.some((a) => a.id === nextMeeting.id);
  // V2 · etapa 7: quien planifica ve qué falta en la próxima reunión. Sin
  // permiso no hay asuntos; cualquier otro fallo se dice, nunca parece «al día».
  const summaryDenied = !!summary?.error?.message.includes("Forbidden");
  const summaryFailed = !!summary?.error && !summaryDenied;
  const attention: { kind: string; label: string }[] =
    summary && !summary.error && Array.isArray(summary.data?.attention)
      ? summary.data.attention
      : [];
  type TodoEntry = {
    tag: string;
    label: string;
    action: string;
    description: string;
    href: string;
    /** The status chip at the right of the row, when the item has a state. */
    chip?: Chip;
  };
  const KIND_TAG: Record<string, string> = {
    critical: "Crítico",
    required: "Requerido",
    task: "Tarea",
  };
  const askedFailed = !!asked.error;
  const pendingDates = askedPending ?? 0;
  const todoBase = [
    ...(summaryFailed && nextMeeting
      ? [
          {
            tag: "Coordinación",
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
      href: "/respuestas?tab=disponibilidad",
    },
    pendingDates > 0 && {
      tag: "Disponibilidad",
      label: `${pendingDates} ${
        pendingDates === 1 ? "fecha" : "fechas"
      } de disponibilidad por responder`,
      action: "Responder",
      description: "Responder disponibilidad",
      href: "/respuestas?tab=disponibilidad",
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
      tag: "Equipos",
      label: `${pendingAreas} ${
        pendingAreas === 1 ? "equipo pendiente" : "equipos pendientes"
      }`,
      action: "Ver",
      chip: answerChip("pending"),
      description: "Ver equipos pendientes",
      // «Áreas» now sits folded under «Después»: go straight to the work.
      href:
        firstPending && nextMeeting
          ? `/mi-area?area=${firstPending.teamId}&meeting=${nextMeeting.id}`
          : "#areas-title",
    },
  ].filter(Boolean) as TodoEntry[];
  const following = nextMeeting ? (upcoming.data ?? []).slice(1) : [];
  // R-15: a task assigned to me counts as something pending; a failed read
  // leaves Inicio exactly as it was.
  const myTasksRead = myOpenTasksSchema.safeParse(myTasksRaw.data);
  const myTasks = myTasksRead.success ? myTasksRead.data : [];
  const nothingPending =
    !assignmentsFailed &&
    !upcomingFailed &&
    !assignments.length &&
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
  const respondCount =
    proposals.length +
    (offers.success ? offers.data.length : 0) +
    (rehearsalInvites.success ? rehearsalInvites.data.length : 0);
  const welcomeCard = showWelcome(firstEntry) ? firstEntry : null;
  const preparing = !!nextMeeting && !!nextCard && (canEdit || totalAreas > 0);
  // «Para vos»: the «Para atender» asuntos plus what waits for an answer from
  // this person (assignments, tasks) and the unanswered feedback. Everything
  // also stays under «Después»; here only the first three show.
  const pendingAssignments = permissionsFailed
    ? []
    : assignments.filter((a) => a.pending);
  const forYouAll: TodoEntry[] = [
    ...todoBase,
    ...pendingAssignments.map((a) => ({
      tag: "Asignación",
      label: `${a.title} · ${dateLabel(a.date)}`,
      action: "Responder",
      description: `Responder asignaciones de ${a.title}`,
      href: `/respuestas?tab=confirmar&meeting=${a.id}`,
      chip: answerChip("pending"),
    })),
    ...myTasks.map((t) => ({
      tag: "Tarea",
      label: `${t.title}${t.dueDate ? ` · vence ${dateLabel(t.dueDate)}` : ""}`,
      action: "Ver",
      description: `Ver la tarea ${t.title}`,
      href: `/mi-area?area=${t.teamId}&meeting=${t.meetingId}`,
      ...(t.overdue ? { chip: dueChip(true) } : {}),
    })),
    ...(count > 0
      ? [
          {
            tag: "Feedback",
            label: `${count} feedback sin responder`,
            action: "Responder",
            description: "Responder feedback",
            href: "/respuestas?tab=feedback",
          },
        ]
      : []),
  ];
  const ahora = ahoraKind({
    live: !!nextCard?.live,
    responses: respondCount,
    showsAssignment: stepShowsAssignment,
    welcome: !!welcomeCard,
    preparing,
    canEdit,
    permissionsFailed,
    forYouTotal: forYouAll.length,
    teamStaffing: !!staffing && !seesAreas,
    readFailed: assignmentsFailed || upcomingFailed,
  });
  // The assignment that «Ahora» already shows is not repeated below it.
  const forYouList = forYou(
    ahora === "participation"
      ? forYouAll.filter(
          (e) =>
            e.href !== `/respuestas?tab=confirmar&meeting=${assignments[0].id}`,
        )
      : forYouAll,
  );
  const nextInAhora = ahora === "live" || ahora === "preparing";
  // The next meeting joins the folded list when «Ahora» is not showing it.
  const foldedMeetings = nextInAhora
    ? following
    : ahora === "participation" && nextIsAssigned
      ? following
      : (upcoming.data ?? []);
  const shownInAhora = ahora === "participation";
  const listedAssignments = shownInAhora ? assignments.slice(1) : assignments;
  const quiet = nothingPending && foldedMeetings.length === 0;
  const showSetup = setup.length > 0 && !welcomeCard;
  const showAreas = seesAreas && !!nextMeeting;
  const showAfter = !quiet || showSetup || showAreas || myTasks.length > 0;
  const nextMeetingCard =
    nextMeeting && nextCard ? (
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
              nextCard.live || nextMeeting.status !== "draft" ? "ok" : "neutral"
            }
            icon={
              nextCard.live || nextMeeting.status !== "draft" ? "check" : "edit"
            }
          >
            {meetingPill({ status: nextMeeting.status, live: nextCard.live })}
          </StatusPill>
        </p>
        <div className="home-card-head">
          <DateTile date={nextMeeting.date} kind="weekday" />
          <h3 id="next-meeting-title">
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
          </h3>
        </div>
        {/* The tile shows the day; the full date is read once, not drawn twice. */}
        <time className="visually-hidden" dateTime={nextMeeting.date}>
          {dateLabel(nextMeeting.date)}
        </time>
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
              <span>
                Equipos listos {readyAreas} de {totalAreas}
              </span>
              {readyAreas === 0 && <span>Sin empezar</span>}
            </p>
            <div
              className="home-progress"
              role="progressbar"
              aria-label="Equipos listos"
              aria-valuemin={0}
              aria-valuemax={totalAreas}
              aria-valuenow={readyAreas}
            >
              <span style={{ width: `${(readyAreas / totalAreas) * 100}%` }} />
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
                Completar equipos pendientes
              </Link>
            )}
          </>
        )}
      </section>
    ) : null;
  const rehearsalBlock =
    rehearsalInvites.success && rehearsalInvites.data.length > 0 ? (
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
    ) : null;
  if (showingAll) {
    return (
      <>
        <p className="list-action">
          <Link href="/inicio">‹ Inicio</Link>
        </p>
        <div className="page-heading">
          <h1>
            Pendientes
            <span className="inicio-count">{forYouAll.length}</span>
          </h1>
        </div>
        {forYouAll.length > 0 ? (
          <ForYouRows entries={forYouAll} />
        ) : (
          <section className="panel empty">
            <h2>Estás al día</h2>
            <p className="muted">No tenés nada pendiente.</p>
          </section>
        )}
      </>
    );
  }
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
      {offerResult ? (
        <p
          className={`notice${/^Acept|^Rechaz/.test(offerResult) ? "" : " error"}`}
          role="status"
        >
          {offerResult}
        </p>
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
      {ahora && (
        <section className="inicio-group" aria-labelledby="ahora-title">
          <h2 id="ahora-title" className="inicio-group-title">
            Ahora
          </h2>
          {(ahora === "live" || ahora === "preparing") && nextMeetingCard}
          {ahora === "respond" && (
            <div className="home-next inicio-respond">
              <p className="home-next-kicker">Te piden una respuesta</p>
              <h3>
                {respondCount}{" "}
                {respondCount === 1 ? "invitación" : "invitaciones"}
              </h3>
              <ResponsibleProposals proposals={proposals} />
              {offers.success ? (
                <InvitationOffers
                  offers={offers.data}
                  accepted={heldTeams.length}
                />
              ) : null}
              {rehearsalBlock}
            </div>
          )}
          {ahora === "team" && staffing && nextMeeting && (
            <section
              className="home-next home-next-focus"
              aria-labelledby="team-card-title"
            >
              <div className="home-card-head">
                <DateTile date={nextMeeting.date} kind="weekday" />
                <h3 id="team-card-title">{nextMeeting.title}</h3>
                <span className="st" data-tone="warn">
                  {staffing.confirmed} de {staffing.total}
                </span>
              </div>
              <div
                className="home-progress"
                role="progressbar"
                aria-label="Puestos confirmados"
                aria-valuemin={0}
                aria-valuemax={staffing.total}
                aria-valuenow={staffing.confirmed}
              >
                <span
                  style={{
                    width: `${(staffing.confirmed / staffing.total) * 100}%`,
                  }}
                />
              </div>
              <p>{missingLine(staffing.missing)}</p>
              {staffing.missing.length > 0 && firstResponsible && (
                <Link
                  className="button button-primary"
                  href={`/mi-area?area=${firstResponsible.teamId}&meeting=${nextMeeting.id}`}
                >
                  Completar puestos
                </Link>
              )}
            </section>
          )}
          {ahora === "participation" && (
            <div className="panel home-step" aria-labelledby="next-step-title">
              <div className="home-card-head">
                <DateTile date={assignments[0].date} kind="weekday" />
                <div>
                  <h3 id="next-step-title">{assignments[0].title}</h3>
                  <p className="muted">
                    <time dateTime={assignments[0].startsAt}>
                      {timeLabel(assignments[0].startsAt, zone)}
                    </time>
                    {assignments[0].post && ` · Te toca ${assignments[0].post}`}
                  </p>
                </div>
              </div>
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
                      Confirmar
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
                      href={`/respuestas?tab=confirmar&meeting=${assignments[0].id}`}
                      aria-label={`Responder asignaciones de ${assignments[0].title}`}
                    >
                      Ver y confirmar
                    </Link>
                  </Button>
                  <Link
                    className="button button-outline"
                    href={`/respuestas?tab=confirmar&meeting=${assignments[0].id}`}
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
            </div>
          )}
          {ahora === "welcome" && welcomeCard && (
            <div className="panel home-step" aria-labelledby="welcome-title">
              <p className="home-next-kicker" id="welcome-title">
                Tu cuenta está lista
              </p>
              {welcomeCard.special && (
                <h3>Rol: {SPECIAL_LABEL[welcomeCard.special]}</h3>
              )}
              {welcomeCard.areas.length > 0 ? (
                <ul className="welcome-areas">
                  {welcomeCard.areas.map((a) => (
                    <li key={a.team} className="pill">
                      {a.team} · {LEVEL_LABEL[a.level]}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Sin equipo asignado.</p>
              )}
              {setup.length > 0 && (
                <>
                  <p className="muted">Primeros pasos</p>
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
                </>
              )}
              <form action={acknowledgeWelcome}>
                <SubmitButton variant="outline">Ocultar</SubmitButton>
              </form>
            </div>
          )}
          {ahora === "prepare-new" && (
            <div className="panel home-step">
              <h3>Prepará la próxima reunión</h3>
              <Button asChild>
                <Link href="/cronograma/nueva">Preparar una reunión</Link>
              </Button>
            </div>
          )}
          {ahora === "permissions-failed" && (
            <div className="panel home-step">
              <p className="muted" role="status">
                No pudimos verificar tus permisos. Probá de nuevo en un rato.
              </p>
            </div>
          )}
          {ahora === "up-to-date" && (
            <div className="panel home-step">
              <h3>Estás al día</h3>
              <Button asChild variant="outline">
                <Link href="/cronograma">Ver cronograma</Link>
              </Button>
            </div>
          )}
          {ahora === "up-to-date" && quiet && (
            <p className="muted" role="status">
              Nada pendiente.
            </p>
          )}
        </section>
      )}
      {forYouList.total > 0 && (
        <section className="inicio-group" aria-labelledby="para-vos-title">
          <h2 id="para-vos-title" className="inicio-group-title">
            Para vos<span className="inicio-count">{forYouList.total}</span>
          </h2>
          <ForYouRows entries={forYouList.shown} />
          {forYouList.more > 0 && (
            <p className="list-action">
              <Link href="/inicio?pendientes=1">
                Ver los {forYouList.total} pendientes ›
              </Link>
            </p>
          )}
        </section>
      )}
      {assignmentsFailed && !showingAll && (
        <p className="muted" role="status">
          No pudimos cargar tus asignaciones. Probá de nuevo en un rato.
        </p>
      )}
      {listedAssignments.length > 0 && !showingAll && (
        <section className="inicio-group" aria-labelledby="fechas-title">
          <h2 id="fechas-title" className="inicio-group-title">
            Tus próximas fechas
          </h2>
          <TapList>
            {listedAssignments.map((meeting) => (
              <TapRow
                key={meeting.id}
                href={
                  meeting.status === "confirmed"
                    ? `/cronograma/${meeting.id}/ver`
                    : `/respuestas?tab=confirmar&meeting=${meeting.id}`
                }
                lead={<DateTile date={meeting.date} kind="weekday" />}
                title={meeting.post ?? meeting.title}
                detail={meeting.post ? meeting.title : undefined}
                trail={<ChipPill chip={answerChip(meeting.status)} />}
              />
            ))}
          </TapList>
          {!assignmentsFailed && !shownInAhora && (
            <p className="list-action">
              <a href={appPath("/api/calendario/mis-asignaciones")} download>
                Agregar a mi calendario
              </a>
            </p>
          )}
        </section>
      )}
      {showAfter && (
        <section className="inicio-group" aria-labelledby="despues-title">
          <h2 id="despues-title" className="inicio-group-title">
            Después
          </h2>
          {!quiet && (
            <section
              className="panel home-fold home-flat"
              aria-labelledby="upcoming-title"
            >
              <details open={upcomingFailed || undefined}>
                <summary>
                  <h3 id="upcoming-title">
                    Próximas reuniones
                    {foldedMeetings.length ? ` · ${foldedMeetings.length}` : ""}
                  </h3>
                </summary>
                {upcomingFailed ? (
                  <p className="muted" role="status">
                    No pudimos cargar las próximas reuniones. Probá de nuevo en
                    un rato.
                  </p>
                ) : foldedMeetings.length ? (
                  <ul className="member-list">
                    {foldedMeetings.map((meeting) => (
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
                            {meeting.status === "draft"
                              ? "Borrador"
                              : "Publicado"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">No hay más reuniones próximas.</p>
                )}
              </details>
            </section>
          )}
          {showSetup && (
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
                  <SubmitButton variant="ghost">Ocultar</SubmitButton>
                </form>
              )}
            </details>
          )}
          {showAreas && (
            <section
              className="panel home-fold home-flat home-areas"
              aria-labelledby="areas-title"
            >
              <details open={!overview?.success || undefined}>
                <summary>
                  <h3 id="areas-title">Equipos</h3>
                </summary>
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
                    No pudimos cargar el estado de los equipos. Probá de nuevo
                    en un rato.
                  </p>
                )}
              </details>
            </section>
          )}
          {myTasks.length > 0 && (
            <section
              className="panel home-fold home-flat"
              aria-labelledby="my-tasks-title"
            >
              <details>
                <summary>
                  <h3 id="my-tasks-title">Tus tareas · {myTasks.length}</h3>
                </summary>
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
                        {t.dueDate
                          ? ` · fecha límite ${dateLabel(t.dueDate)}`
                          : ""}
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
              </details>
            </section>
          )}
        </section>
      )}
      {responsibleArea && (
        <p>
          <Link href="/mi-area">Mi equipo</Link>
        </p>
      )}
    </>
  );
}

const TAG_ICON: Record<string, LucideIcon> = {
  Asignación: CalendarCheck,
  Tarea: ListChecks,
  Feedback: MessageSquare,
  Disponibilidad: CalendarDays,
  Equipos: Users,
  Programa: ClipboardList,
  Crítico: AlertTriangle,
  Requerido: AlertTriangle,
};

/** Every «Para vos» item as a whole-row link: icon by kind, state chip, arrow. */
function ForYouRows({
  entries,
}: {
  entries: {
    tag: string;
    label: string;
    description: string;
    href: string;
    chip?: Chip;
  }[];
}) {
  return (
    <TapList>
      {entries.map((entry, index) => {
        const Icon = TAG_ICON[entry.tag] ?? ClipboardList;
        const priority = entry.tag === "Crítico" || entry.tag === "Requerido";
        return (
          <TapRow
            key={`${entry.href}|${index}`}
            href={entry.href}
            lead={
              <span className="tap-row-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
            }
            title={entry.label}
            // The state pill already says «Requerido»/«Crítico»: don't repeat it.
            detail={priority ? undefined : entry.tag}
            trail={
              entry.chip ? (
                <ChipPill chip={entry.chip} />
              ) : priority ? (
                <StatusPill {...issuePill(entry.tag)}>{entry.tag}</StatusPill>
              ) : null
            }
          />
        );
      })}
    </TapList>
  );
}
