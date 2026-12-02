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
import { teamStaffing } from "@/lib/home-team";
import { DateTile } from "@/components/date-tile";
import { appPath } from "@/lib/app-path";
import { dateLabel } from "@/lib/date-label";
import { argentinaDate, listFilters } from "@/lib/schedule-list";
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
import { acknowledgeWelcome } from "./actions";
import {
  AssignmentCard,
  AssignmentDates,
} from "@/components/inicio/assignment-card";
import {
  NextMeetingCard,
  TeamStaffingCard,
} from "@/components/inicio/meeting-cards";
import { ResponseCard } from "@/components/inicio/response-card";
import {
  FirstStepsFold,
  MyTasksFold,
  SetupSteps,
  TeamsFold,
} from "@/components/inicio/after-folds";
import {
  confirmationSnapshot,
  expectedRows,
  isWaiting,
  topActionRows,
} from "@/lib/confirmations/model";
import { respondRehearsalInvitation } from "@/lib/rehearsal-actions";
import { requestsIn } from "@/lib/entre-equipos";
import { requestList } from "@/lib/music/repertoire";
import {
  offerList,
  offerResultMessage,
  rehearsalResultMessage,
  responsibleResultMessage,
} from "@/lib/invitation-offers";
import { loadNavContext } from "@/lib/nav-context";
import { contenidoLinks, loadMeetingContents } from "@/lib/meeting-nav";
import { isProducer } from "@/lib/nav";
import {
  areaOverviewSchema,
  areaTeamSchema,
  myOpenTasksSchema,
} from "@/lib/area-prep";
import { areasReady, firstName, nextPendingArea } from "@/lib/home-admin";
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
    requestsRead,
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
    showingAll
      ? null
      : Promise.resolve()
          .then(() => access.client.rpc("list_requests"))
          .catch(() => null),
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
  const ownMeetings = own.success
    ? participationMeetings(own.data, today, (startsAt) =>
        argentinaDate(new Date(startsAt)),
      )
    : [];
  const assignments = ownMeetings.slice(0, 3);
  const areas = seesAreas && overview?.success ? overview.data : [];
  const pendingAreas = areas.filter((a) => a.state === "pending").length;
  const { ready: readyAreas, total: totalAreas } = areasReady(areas);
  const firstPending = nextPendingArea(areas);
  const responsibleArea = !!roles?.areas.some((a) => a.level === "responsible");
  // What needs the person now; each line has one action that goes where it
  // gets done.
  // Don't let a later assignment displace the staffing card for this meeting.
  // Otherwise keep offering non-editors their first pending assignment.
  const stepAssignment = permissionsFailed
    ? undefined
    : staffing
      ? ownMeetings.find(
          (meeting) => meeting.pending && meeting.id === nextMeeting?.id,
        )
      : !canEdit && assignments[0]?.pending
        ? assignments[0]
        : undefined;
  // Answer from here when the person's own rows can be read; otherwise the
  // links to Confirmaciones remain (never a form without the rows it answers).
  let inline: {
    personId: string;
    expected: ReturnType<typeof expectedRows>;
  } | null = null;
  const ownPersonId = profile.data?.person_id;
  if (stepAssignment && ownPersonId) {
    try {
      const response = await access.client.rpc("get_meeting_confirmations", {
        p_meeting: stepAssignment.id,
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
            expected: expectedRows(own),
          };
      }
    } catch {
      /* the links keep working */
    }
  }
  // The same meeting is not repeated as the big next-meeting card, unless that
  // card carries the area progress this person works from.
  const nextIsAssigned =
    !!nextMeeting &&
    (stepAssignment?.id === nextMeeting.id ||
      assignments.some((a) => a.id === nextMeeting.id));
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
  const invitationCount =
    proposals.length +
    (offers.success ? offers.data.length : 0) +
    (rehearsalInvites.success ? rehearsalInvites.data.length : 0);
  const requestsFailed = !showingAll && (!requestsRead || !!requestsRead.error);
  // Same authenticated list and «Me piden» filter as Pedidos: only the caller's
  // visible pending rows that the RPC says they can answer.
  const parsedRequests = requestList.safeParse(requestsRead?.data);
  const pendingRequests =
    !requestsFailed && parsedRequests.success
      ? requestsIn(parsedRequests.data, "me-piden")
      : [];
  const welcomeCard = showWelcome(firstEntry) ? firstEntry : null;
  const preparing =
    !!nextMeeting &&
    !!nextCard &&
    (canEdit ||
      totalAreas > 0 ||
      (roles?.special === "consulta" && !upcomingFailed));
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
    responses: invitationCount + pendingRequests.length,
    showsAssignment: !!stepAssignment,
    welcome: !!welcomeCard,
    preparing,
    canEdit,
    permissionsFailed,
    forYouTotal: forYouAll.length,
    teamStaffing: !!staffing && !seesAreas,
    readFailed: assignmentsFailed || upcomingFailed || requestsFailed,
  });
  // The assignment that «Ahora» already shows is not repeated below it.
  const shownAssignment =
    ahora === "participation" ? stepAssignment : undefined;
  // «Desde la tarjeta de Inicio se llega en un toque» a la música y al material
  // del equipo de la persona en esa reunión (DECISIONS 25/11/2026).
  const assignmentContents = shownAssignment
    ? (await loadMeetingContents(shownAssignment.id)).tabs
    : [];
  const shownAssignmentHref = shownAssignment
    ? `/respuestas?tab=confirmar&meeting=${shownAssignment.id}`
    : null;
  const forYouList = forYou(
    forYouAll.filter((entry) => entry.href !== shownAssignmentHref),
  );
  const nextInAhora = ahora === "live" || ahora === "preparing";
  // The next meeting joins the folded list when «Ahora» is not showing it.
  const foldedMeetings = nextInAhora
    ? following
    : ahora === "participation" && nextIsAssigned
      ? following
      : (upcoming.data ?? []);
  const listedAssignments = shownAssignment
    ? assignments.filter((meeting) => meeting.id !== shownAssignment.id)
    : assignments;
  const quiet = nothingPending && foldedMeetings.length === 0;
  const showSetup = setup.length > 0 && !welcomeCard;
  const showAreas = seesAreas && !!nextMeeting;
  const showAfter = !quiet || showSetup || showAreas || myTasks.length > 0;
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
              <form action={respondRehearsalInvitation} className="inline-form">
                <input
                  type="hidden"
                  name="invitation"
                  value={i.invitation_id}
                />
                <SubmitButton name="accept" value="si" pendingText="Aceptando…">
                  Aceptar
                </SubmitButton>
                <SubmitButton
                  variant="outline"
                  name="accept"
                  value="no"
                  pendingText="Rechazando…"
                >
                  Rechazar
                </SubmitButton>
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
    <div className="vista-inicio">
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
        {(canEdit || canAdmin) && (
          <Button asChild variant="outline">
            <Link href="/cronograma/nueva">Crear reunión</Link>
          </Button>
        )}
      </div>
      {ahora && (
        <section className="inicio-group" aria-labelledby="ahora-title">
          <h2 id="ahora-title" className="inicio-group-title">
            Ahora
          </h2>
          {nextInAhora && nextMeeting && nextCard && (
            <NextMeetingCard
              meeting={nextMeeting}
              card={nextCard}
              canEdit={canEdit}
              readyAreas={readyAreas}
              totalAreas={totalAreas}
              firstPendingTeamId={firstPending?.teamId}
            />
          )}
          {ahora === "respond" && (
            <ResponseCard
              invitationCount={invitationCount}
              proposals={proposals}
              offers={offers.success ? offers.data : null}
              accepted={heldTeams.length}
              requests={pendingRequests}
            >
              {rehearsalBlock}
            </ResponseCard>
          )}
          {shownAssignment && (
            <AssignmentCard
              assignment={shownAssignment}
              inline={inline}
              showCalendar={!assignmentsFailed}
              links={contenidoLinks(shownAssignment.id, assignmentContents)}
            />
          )}
          {ahora === "team" && staffing && nextMeeting && (
            <TeamStaffingCard
              meeting={nextMeeting}
              staffing={staffing}
              teamId={firstResponsible?.teamId}
            />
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
                  <SetupSteps steps={setup} />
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
      {requestsFailed && (
        <section className="panel empty" role="alert">
          <h2>No se pudo cargar</h2>
          <p className="muted">No pudimos cargar tus pedidos.</p>
          <form action={appPath("/inicio")} method="get">
            <Button type="submit">Reintentar</Button>
          </form>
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
      {listedAssignments.length > 0 && (
        <AssignmentDates
          assignments={listedAssignments}
          showCalendar={!assignmentsFailed && !shownAssignment}
        />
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
            <FirstStepsFold
              steps={setup}
              total={steps.length}
              personal={personal}
            />
          )}
          {showAreas && (
            <TeamsFold areas={overview?.success ? overview.data : null} />
          )}
          {myTasks.length > 0 && <MyTasksFold myTasks={myTasks} />}
        </section>
      )}
      {responsibleArea && (
        <p>
          <Link href="/mi-area">Mi equipo</Link>
        </p>
      )}
    </div>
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
