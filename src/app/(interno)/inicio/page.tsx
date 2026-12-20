import Link from "next/link";
import { isDbError } from "@/lib/db-errors";
import { PracticeInvite } from "@/components/practice/practice-invite";
import { Users } from "lucide-react";
import { ChipPill, StatusPill, issuePill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { answerChip, dueChip, type Chip } from "@/lib/status-chip";
import { matrixRows } from "@/lib/staffing/coverage";
import {
  nextTeamStaffing,
  steppedDownRows,
  type SteppedDown,
} from "@/lib/home-team";
import { DateTile } from "@/components/date-tile";
import { appPath } from "@/lib/app-path";
import { dateLabel, weekdayDateLabel } from "@/lib/date-label";
import { argentinaDate, listFilters } from "@/lib/schedule-list";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { resumeMemberLink } from "@/lib/auth-pages";
import { calendarAssignment } from "@/lib/calendar/ics";
import {
  IN_FIRST_MEETING,
  onboardingSteps,
  personalSteps,
} from "@/lib/onboarding";
import { FirstMeetingCard } from "@/components/inicio/first-meeting-card";
import { AccountSync } from "@/components/inicio/account-sync";
import { loadFirstMeeting } from "@/lib/first-meeting-read";
import { homeNextCard } from "@/lib/home-next";
import { ahoraKind, forYou } from "@/lib/home-groups";
import { openPostRows } from "@/lib/home-open-posts";
import { AnsweredLine } from "@/components/inicio/answered-line";
import { emphasisKicker } from "@/lib/home-emphasis";
import { z } from "zod";
import {
  participationMeetings,
  upcomingDates,
  type ParticipationMeeting,
} from "@/lib/home-participation";
import { showWelcome, welcome } from "@/lib/welcome";
import {
  AssignmentCard,
  AssignmentDates,
} from "@/components/inicio/assignment-card";
import {
  NextMeetingCard,
  OpenPostsCard,
  TeamStaffingCard,
} from "@/components/inicio/meeting-cards";
import { ResponseCard } from "@/components/inicio/response-card";
import { InvitationResults } from "@/components/invitation-results";
import { RehearsalInvites } from "@/components/rehearsal-invites";
import { loadInvitations } from "@/lib/my-invitations";
import {
  FirstStepsFold,
  MyTasksFold,
  WelcomeFold,
  TeamsFold,
} from "@/components/inicio/after-folds";
import { isWaiting } from "@/lib/confirmations/model";
import { requestsIn } from "@/lib/entre-equipos";
import { requestList } from "@/lib/music/repertoire";
import { loadNavContext } from "@/lib/nav-context";
import { contenidoLinks, loadMeetingContents } from "@/lib/meeting-nav";
import { isProducer } from "@/lib/nav";
import {
  areaOverviewSchema,
  areaTeamSchema,
  myOpenTasksSchema,
} from "@/lib/area-prep";
import {
  areasReady,
  firstName,
  meetingAreas,
  withTeamMarks,
  nextPendingArea,
} from "@/lib/home-admin";
import { MissingRows } from "@/components/meeting/missing-rows";
import { missingHeading } from "@/lib/meeting-missing";
import { loadMissing } from "@/lib/meeting-missing-read";
import { loadTeamReady } from "@/lib/team-ready";
import { loadOwnRows } from "@/lib/own-answer";
import { loadDateChange, loadHomeTurn } from "@/lib/home-turn";
import { AvailabilityAsks } from "@/components/inicio/availability-asks";
import { availabilityRequests } from "@/lib/availability/requests";
import { MeetingAskCard } from "@/components/availability/meeting-ask";
import { loadMeetingAsks } from "@/lib/availability/asks";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";
export const metadata = { title: "Inicio" };

export default async function Dashboard({
  searchParams,
}: {
  searchParams?: Promise<{
    oferta?: string;
    responsable?: string;
    ensayo?: string;
    pendientes?: string;
    equipos?: string;
    /** The meeting just answered from «Te toca» (see AnsweredLine). */
    respondido?: string;
    /** An answer given on Inicio that could not be saved. */
    fallo?: string;
    /** The outcome of an availability answer given on Inicio. */
    consulta?: string;
  }>;
}) {
  const query = await searchParams;
  const showingAll = query?.pendientes === "1";
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  await resumeMemberLink();
  // Rendering Inicio never writes: claiming a pending invitation and creating
  // the account's own person run once per visit, after the page is on screen
  // (AccountSync → syncMyAccount), never on a prefetch.
  // CONF-10 (round 1): everything that needs nothing but the session goes out
  // together, even what used to wait for a later round. Reads that only a
  // result of this round can ask for are in round 2, below.
  const [
    notifications,
    edit,
    admin,
    upcoming,
    mine,
    intro,
    profile,
    asked,
    meetingAsked,
    roles,
    myTasksRaw,
    invitations,
    requestsRead,
    dismissalRaw,
  ] = await Promise.all([
    access.client
      .from("personal_notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
    permissionRpc(access.client, "can_edit_meetings", {
      p_org: access.orgId,
    }),
    permissionRpc(access.client, "has_permission", {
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
    // «¿Podés el …?» of a meeting; a failed read counts as unknown, not as none.
    loadMeetingAsks(access.client),
    loadNavContext(
      access.client,
      access.orgId,
      access.user.id,
      permissionAsker(access.client),
    ),
    access.client.rpc("my_open_tasks", { p_org: access.orgId }),
    loadInvitations(access.client, access.user.id),
    showingAll
      ? null
      : Promise.resolve()
          .then(() => access.client.rpc("list_requests"))
          .catch(() => null),
    // Asked for everyone and used only where the old condition held (below):
    // whether the card was dismissed is one row by primary key.
    Promise.resolve()
      .then(() =>
        access.client
          .from("first_steps_dismissals")
          .select("user_id")
          .eq("user_id", access.user.id)
          .maybeSingle(),
      )
      .catch(() => null), // shown as before
  ]);
  const dateAsks = (meetingAsked ?? []).filter((a) => a.answer === "pending");
  // «Completá tus datos» is enforced once, in requireAccess, for every page.
  const greeting = firstName(profile.data?.display_name);
  // Whether the account has its person feeds «Primeros pasos». A read, the same
  // test ensure_my_person makes; unknown (failed or missing row) stays null.
  const linked =
    profile.error || !profile.data ? null : !!profile.data.person_id;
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
  const seesAreas = !!roles && isProducer(roles);
  const firstResponsible = roles?.areas.find((a) => a.level === "responsible");
  // Everyone else gets a personal card with only their own steps (no counts,
  // nobody else's data). Needs the admin read to have succeeded.
  const personal = !canAdmin && !admin.error;
  // A failed read shows the card as before (never hides on a guess); asked for
  // everybody in round 1, but only these two ever looked at it.
  const dismissalRead = personalEarly || canEdit ? dismissalRaw : null;
  // CONF-10 (round 2): what needed a result of round 1 (the next meeting, the
  // permissions, the roles) goes out together too. Each read keeps its own
  // failure handling: errors come back as values and the thrown ones are caught
  // per read.
  const [
    nextLive,
    onboardingRead,
    summary,
    areasRead,
    teamRead,
    staffingRead,
    missingRead,
    openPostsRead,
  ] = await Promise.all([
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
    canEdit && nextMeeting
      ? access.client.rpc("meeting_summary", { p_meeting: nextMeeting.id })
      : null,
    // Producción / Admin: how each area is preparing the next meeting, apart
    // from staffing coverage, and which teams take part. Degrades on its own
    // like every other card.
    seesAreas && nextMeeting
      ? (async () => {
          const [overviewRead, teamMarks] = await Promise.all([
            access.client.rpc("area_overview", { p_meeting: nextMeeting.id }),
            loadTeamReady(access, nextMeeting.id),
          ]);
          const parsed = areaOverviewSchema.safeParse(overviewRead.data);
          // Which teams take part; a failed read keeps every team.
          const takingPart = parsed.success
            ? await Promise.all(
                ["meeting_teams", "meeting_required_positions"].map(
                  async (table) => {
                    const read = await access.client
                      .from(table)
                      .select("team_id")
                      .eq("meeting_id", nextMeeting.id);
                    return read.error
                      ? []
                      : (read.data ?? []).map((row) => String(row.team_id));
                  },
                ),
              )
            : null;
          return { parsed, teamMarks, takingPart };
        })()
      : null,
    personal && firstResponsible
      ? (async () => {
          try {
            const team = areaTeamSchema.safeParse(
              (
                await access.client.rpc("list_area_team", {
                  p_team: firstResponsible.teamId,
                })
              ).data,
            );
            return team.success ? team.data.members.length : null;
          } catch {
            return null; /* the step is left out */
          }
        })()
      : null,
    firstResponsible && nextMeeting && !seesAreas
      ? (async () => {
          // A team Responsable who is not Programa sees how their team stands
          // for the next meeting. A failed or forbidden read leaves Inicio as
          // it was.
          let staffing:
            | NonNullable<ReturnType<typeof nextTeamStaffing>>["staffing"]
            | null = null;
          let staffingMeeting = nextMeeting as typeof nextMeeting | undefined;
          let steppedDown: SteppedDown = [];
          try {
            const soon = (upcoming.data ?? []).slice(0, 4);
            const read = await access.client.rpc("coverage_matrix", {
              p_org: access.orgId,
              p_from: nextMeeting.date,
              p_to: soon[soon.length - 1].date,
            });
            const rows = matrixRows.safeParse(read.error ? null : read.data);
            if (rows.success) {
              const found = nextTeamStaffing(
                rows.data,
                firstResponsible.teamId,
                soon,
              );
              if (found) {
                staffing = found.staffing;
                staffingMeeting = soon.find((m) => m.id === found.meetingId);
                // Who stepped down is a nicety: a failed read keeps the card
                // as it was.
                const gone = await access.client.rpc("team_stepped_down", {
                  p_org: access.orgId,
                  p_team: firstResponsible.teamId,
                  p_meeting: found.meetingId,
                });
                const names = steppedDownRows.safeParse(
                  gone.error ? null : gone.data,
                );
                if (names.success) steppedDown = names.data;
              }
            }
          } catch {
            /* the card is left out */
          }
          return { staffing, staffingMeeting, steppedDown };
        })()
      : null,
    // Boceto F: whoever builds meetings sees each missing thing with its own
    // link. Asked ahead of the summary and the live label that can still rule
    // it out (a live meeting, or no permission to read the summary): then the
    // answer is dropped below and the card is as before.
    canEdit && nextMeeting
      ? loadMissing(access, nextMeeting.id, "inicio")
      : null,
    // Posts of a draft that Coordinación asked this team for. Only a team
    // Responsable asks the database; a failed read leaves Inicio as it was.
    firstResponsible
      ? Promise.resolve()
          .then(() =>
            access.client.rpc("list_my_open_posts", { p_org: access.orgId }),
          )
          .catch(() => null)
      : null,
  ]);
  // A failed read just keeps the planned label.
  const nextCard = nextMeeting
    ? homeNextCard({
        status: nextMeeting.status,
        liveStatus: nextLive?.data?.status ?? null,
      })
    : null;
  const teamMembers: number | null = teamRead ?? null;
  const staffing = staffingRead?.staffing ?? null;
  const staffingMeeting = staffingRead
    ? staffingRead.staffingMeeting
    : nextMeeting;
  const steppedDown: SteppedDown = staffingRead?.steppedDown ?? [];
  const openPosts = (() => {
    const parsed = openPostRows.safeParse(
      openPostsRead?.error ? null : openPostsRead?.data,
    );
    return parsed.success ? parsed.data : [];
  })();
  const overview = areasRead?.parsed ?? null;
  const teamMarks = areasRead?.teamMarks ?? null;
  const takingPart = areasRead?.takingPart ?? null;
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
  // A failed read shows the card as before (never hides on a guess).
  const dismissed = !!dismissalRead?.data;
  // CONF-13: how many dates the person still has to answer (null if unknown).
  const askedPending =
    asked.error || !meetingAsked || !Array.isArray(asked.data)
      ? null
      : (asked.data as { answer?: string; auto_absence?: boolean }[]).filter(
          (r) => r.answer === "pending" && !r.auto_absence,
        ).length + dateAsks.length;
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
  let answered:
    Pick<ParticipationMeeting, "id" | "title" | "status"> | undefined =
    ownMeetings.find(
      (meeting) => meeting.id === query?.respondido && !meeting.pending,
    );
  // A declined meeting leaves the calendar: the saved rows say what happened.
  const declined = z.uuid().safeParse(query?.respondido);
  if (
    declined.success &&
    !ownMeetings.some((meeting) => meeting.id === declined.data)
  ) {
    const gone = await loadOwnRows(declined.data);
    if (gone?.rows.every((row) => row.status === "unavailable"))
      answered = {
        id: declined.data,
        title: gone.title,
        status: "unavailable",
      };
  }
  const involved = overview?.success
    ? meetingAreas(
        withTeamMarks(overview.data, teamMarks),
        takingPart?.[0] ?? [],
        takingPart?.[1] ?? [],
      )
    : null;
  const areas = seesAreas && involved ? involved : [];
  const pendingAreas = areas.filter((a) => a.state === "pending").length;
  const { ready: readyAreas, total: totalAreas } = areasReady(areas);
  const firstPending = nextPendingArea(areas);
  // The card button. One team: straight to the work. Several: the whole list,
  // opened.
  const pendingTeamsHref =
    pendingAreas > 1
      ? "/inicio?equipos=1#areas-title"
      : firstPending && nextMeeting
        ? `/mi-area?area=${firstPending.teamId}&meeting=${nextMeeting.id}`
        : undefined;
  const responsibleArea = !!roles?.areas.some((a) => a.level === "responsible");
  // What needs the person now; each line has one action that goes where it
  // gets done.
  // The person's own assignment goes first. Whoever staffs or edits only gets
  // it for the next meeting, so a later date never hides that meeting's work.
  const stepAssignment = permissionsFailed
    ? undefined
    : staffing || canEdit
      ? ownMeetings.find(
          (meeting) => meeting.pending && meeting.id === nextMeeting?.id,
        )
      : assignments[0]?.pending
        ? assignments[0]
        : undefined;
  // The same meeting is not repeated as the big next-meeting card, unless that
  // card carries the area progress this person works from.
  const nextIsAssigned =
    !!nextMeeting &&
    (stepAssignment?.id === nextMeeting.id ||
      assignments.some((a) => a.id === nextMeeting.id));
  // V2 · etapa 7: quien planifica ve qué falta en la próxima reunión. Sin
  // permiso no hay asuntos; cualquier otro fallo se dice, nunca parece «al día».
  const summaryDenied = isDbError(summary?.error, "forbidden");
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
  // Boceto F: whoever builds meetings sees each missing thing with its own
  // link. A failed read keeps the summary's lines below.
  const missing =
    canEdit && !summaryDenied && nextMeeting && !nextCard?.live
      ? missingRead
      : null;
  const KIND_TAG: Record<string, string> = {
    critical: "Crítico",
    required: "Requerido",
    task: "Tarea",
  };
  const askedFailed = !!asked.error || !meetingAsked;
  const pendingDates = askedPending ?? 0;
  const askedRows = availabilityRequests.safeParse(asked.data);
  const asks =
    !askedFailed && askedRows.success
      ? askedRows.data.filter((r) => r.answer === "pending" && !r.auto_absence)
      : [];
  const myTasksRead = myOpenTasksSchema.safeParse(myTasksRaw.data);
  const todoBase = [
    ...(!missing && summaryFailed && nextMeeting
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
    ...(missing ? [] : attention).map((a) => ({
      tag: KIND_TAG[a.kind] ?? "Asunto",
      label: a.label,
      action: "Ver",
      description: `Ver ${a.label}`,
      href: `/cronograma/${nextMeeting?.id}/resumen`,
    })),
    !!myTasksRaw.error && {
      tag: "Tarea",
      label: "No pudimos leer tus tareas",
      action: "Ver",
      description: "Ver tus tareas",
      href: "/mi-area",
    },
    !!notifications.error && {
      tag: "Feedback",
      label: "No pudimos leer tu feedback",
      action: "Ver",
      description: "Ver tu feedback",
      href: "/respuestas?tab=feedback",
    },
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
  ].filter(Boolean) as TodoEntry[];
  const following = nextMeeting ? (upcoming.data ?? []).slice(1) : [];
  // R-15: a task assigned to me counts as something pending; a failed read
  // is listed in «Para vos» and never reads as nothing pending.
  const myTasks = myTasksRead.success ? myTasksRead.data : [];
  const nothingPending =
    !assignmentsFailed &&
    !upcomingFailed &&
    !assignments.length &&
    !myTasks.length;
  // Invitations to a rehearsal, to a team and to be its Responsable.
  const { proposals, offers, accepted, count: invitationCount } = invitations;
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
      label: `${a.title} · ${weekdayDateLabel(a.date)}`,
      action: "Responder",
      description: `Responder asignaciones de ${a.title}`,
      href: answerPath(a.id),
      chip: answerChip("pending"),
    })),
    // A task already listed under «Falta» is not repeated.
    ...myTasks
      .filter(
        (t) =>
          !missing?.some(
            (m) =>
              m.task &&
              t.meetingId === nextMeeting?.id &&
              m.task.title === t.title,
          ),
      )
      .map((t) => ({
        tag: "Tarea",
        label: `${t.title}${t.dueDate ? ` · vence ${weekdayDateLabel(t.dueDate)}` : ""}`,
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
  const readFailed = assignmentsFailed || upcomingFailed || requestsFailed;
  const ahora = ahoraKind({
    live: !!nextCard?.live,
    responses: invitationCount + pendingRequests.length,
    showsAssignment: !!stepAssignment,
    preparing,
    canEdit,
    permissionsFailed,
    forYouTotal: forYouAll.length + (missing?.length ?? 0),
    openPosts: openPosts.length > 0,
    teamStaffing: !!staffing && !seesAreas,
    readFailed,
  });
  // Until something is published, whoever builds meetings sees the first one.
  const firstRun =
    canEdit &&
    !dismissed &&
    (ahora === "preparing" ||
      ahora === "prepare-new" ||
      ahora === "up-to-date" ||
      ahora === null)
      ? await loadFirstMeeting(access.client, access.orgId, today).catch(
          () => null,
        )
      : null;
  // Its four steps are not repeated in «Primeros pasos».
  const foldSteps = firstRun
    ? setup.filter((step) => !IN_FIRST_MEETING.has(step.label))
    : setup;
  // The assignment that «Ahora» already shows is not repeated below it.
  const shownAssignment =
    ahora === "participation" ? stepAssignment : undefined;
  // «Desde la tarjeta de Inicio se llega en un toque» a la música y al material
  // del equipo de la persona en esa reunión (DECISIONS 25/11/2026).
  const assignmentContents = shownAssignment
    ? (await loadMeetingContents(shownAssignment.id)).shortcuts
    : [];
  const shownAssignmentHref = shownAssignment
    ? answerPath(shownAssignment.id)
    : null;
  const nextInAhora = ahora === "live" || ahora === "preparing";
  // The next meeting joins the folded list when «Ahora» is not showing it.
  const foldedMeetings = nextInAhora
    ? following
    : ahora === "participation" && nextIsAssigned
      ? following
      : (upcoming.data ?? []);
  // Option 1: when «Ahora» has nothing else to show (even with «Para hacer»
  // full, owner 07/12/2026), the emphasis card shows your next confirmed
  // meeting and opens it (unless the answer line just said it).
  // The one just confirmed comes first: its note and program are what's next.
  const answeredNext =
    ahora === "up-to-date" || (ahora === null && !readFailed)
      ? (ownMeetings.find(
          (meeting) =>
            meeting.id === query?.respondido && meeting.status === "confirmed",
        ) ?? ownMeetings.find((meeting) => meeting.status === "confirmed"))
      : undefined;
  const emphasized = shownAssignment ?? answeredNext;
  // Posts, notes, what the buttons cover and, if it moved, the previous date.
  const [turn, movedFrom, preparedContents] = emphasized
    ? await Promise.all([
        loadHomeTurn(
          emphasized.id,
          emphasized.pending ? "waiting" : "confirmed",
        ),
        loadDateChange(
          access.client,
          access.user.id,
          emphasized.id,
          emphasized.date,
        ),
        answeredNext
          ? loadMeetingContents(answeredNext.id).then((read) => read.shortcuts)
          : assignmentContents,
      ])
    : [null, null, []];
  const emphasisLinks = emphasized
    ? contenidoLinks(emphasized.id, preparedContents)
    : [];
  const listedAssignments = upcomingDates(
    ownMeetings,
    emphasized?.id,
    UPCOMING_SHOWN,
  );
  // The availability questions are answered right here, not listed again, and
  // neither is an assignment that «Tus próximas fechas» already lists with its
  // state and the same way to answer it (tanda 7: one meeting, one place).
  const listedAnswerHrefs = new Set(
    listedAssignments.map((meeting) => answerPath(meeting.id)),
  );
  const forYouList = forYou(
    forYouAll.filter(
      (entry) =>
        entry.href !== shownAssignmentHref &&
        !(entry.tag === "Asignación" && listedAnswerHrefs.has(entry.href)) &&
        !(
          (asks.length || dateAsks.length) &&
          entry.href === "/respuestas?tab=disponibilidad"
        ),
    ),
  );
  // «Próximas» is for the meetings where this person has no post: the card and
  // «Tus próximas fechas» already show the ones they do (tanda 7).
  const ownShown = new Set([
    ...listedAssignments.map((meeting) => meeting.id),
    ...(emphasized ? [emphasized.id] : []),
  ]);
  const nearby = foldedMeetings.filter((meeting) => !ownShown.has(meeting.id));
  // The example is for a church that has no meeting yet (owner, 17/12/2026).
  const hasMeetings = !!nextMeeting || ownMeetings.length > 0;
  const quiet = nothingPending && foldedMeetings.length === 0;
  const showSetup = foldSteps.length > 0 && !welcomeCard;
  const showAreas = seesAreas && !!nextMeeting;
  const showAfter =
    showSetup || showAreas || myTasks.length > 0 || !!welcomeCard;
  const showUpcoming = !quiet && (upcomingFailed || nearby.length > 0);
  // «Para hacer» gathers «Para vos» and what others ask of you (option 1).
  const asksInList =
    ahora === "participation" && invitationCount + pendingRequests.length > 0;
  const toDoTotal =
    forYouList.total +
    (asksInList ? invitationCount + pendingRequests.length : 0);
  // Under «Ahora» another card keeps what asks for an answer reachable.
  const responses =
    ahora === "respond" ||
    (ahora === "participation" &&
      invitationCount + pendingRequests.length > 0) ? (
      <ResponseCard
        invitationCount={invitationCount}
        proposals={proposals}
        offers={offers}
        accepted={accepted}
        requests={pendingRequests}
      >
        <RehearsalInvites invites={invitations.rehearsals} />
      </ResponseCard>
    ) : null;
  if (showingAll) {
    return (
      <>
        <AccountSync />
        <p>
          <Link className="back-link" href="/inicio">
            ‹ Inicio
          </Link>
        </p>
        <div className="page-heading pendientes-heading">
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
      <AccountSync />
      <InvitationResults query={query} />
      <div className="page-heading">
        <div>
          {greeting && (
            <p className="muted inicio-greeting">Hola, {greeting}</p>
          )}
          <h1>Inicio</h1>
        </div>
        {(canEdit || canAdmin) && (
          <Button asChild variant="outline">
            <Link href="/cronograma/nueva?volver=inicio">Crear reunión</Link>
          </Button>
        )}
      </div>
      {canEdit && !hasMeetings && <PracticeInvite />}
      {/* A confirmed answer is not repeated (owner, 14/12/2026): only a declined
      one, whose meeting leaves Inicio, keeps its way back. */}
      {answered?.status === "unavailable" && (
        <AnsweredLine meeting={answered} />
      )}
      {query?.fallo && (
        <p className="notice error" role="alert">
          {query.fallo === "conflicto"
            ? "Tu turno cambió mientras respondías. Mirá cómo quedó y contestá de nuevo."
            : "No se pudo guardar tu respuesta. Quedó como estaba; probá de nuevo."}
        </p>
      )}
      {query?.consulta && (
        <p
          className={query.consulta === "ok" ? "notice" : "notice error"}
          role={query.consulta === "ok" ? "status" : "alert"}
        >
          {query.consulta === "ok"
            ? "Respuesta guardada."
            : query.consulta === "asignada"
              ? "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta."
              : query.consulta === "noconsultada"
                ? "Esa fecha ya no está en tus consultas."
                : "No se pudo guardar. Probá de nuevo."}
        </p>
      )}
      {(ahora || answeredNext || firstRun) && (
        <section className="inicio-group" aria-labelledby="ahora-title">
          <h2 id="ahora-title" className="visually-hidden">
            Ahora
          </h2>
          {firstRun && <FirstMeetingCard card={firstRun} />}
          {!firstRun && nextInAhora && nextMeeting && nextCard && (
            <NextMeetingCard
              meeting={nextMeeting}
              card={nextCard}
              canEdit={canEdit}
              readyAreas={readyAreas}
              totalAreas={totalAreas}
              pendingTeamsHref={pendingTeamsHref}
            />
          )}
          {ahora === "respond" && responses}
          {emphasized && (
            <AssignmentCard
              assignment={emphasized}
              inline={turn?.inline ?? null}
              turn={turn}
              movedFrom={movedFrom}
              answered={!emphasized.pending}
              links={emphasisLinks}
              emphasis={{
                kicker: emphasisKicker(
                  emphasized.date,
                  new Date(),
                  emphasized.pending,
                ),
              }}
            />
          )}
          {ahora === "open-posts" && <OpenPostsCard posts={openPosts} />}
          {ahora === "team" && staffing && staffingMeeting && (
            <TeamStaffingCard
              meeting={staffingMeeting}
              staffing={staffing}
              teamId={firstResponsible?.teamId}
              steppedDown={steppedDown}
            />
          )}
          {!firstRun && ahora === "prepare-new" && (
            <div className="panel home-step">
              <h3>Prepará la próxima reunión</h3>
              <Button asChild>
                <Link href="/cronograma/nueva?volver=inicio">
                  Preparar una reunión
                </Link>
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
          {!firstRun && ahora === "up-to-date" && !answeredNext && (
            <div className="panel home-step">
              <h3>Estás al día</h3>
              <Button asChild variant="outline">
                <Link href="/cronograma">Ver cronograma</Link>
              </Button>
            </div>
          )}
          {!firstRun && ahora === "up-to-date" && quiet && !answeredNext && (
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
      {!!missing?.length && nextMeeting && (
        <section className="inicio-group" aria-labelledby="missing-title">
          <h2 id="missing-title" className="inicio-group-title">
            {missingHeading(nextMeeting.date)}
            <span className="inicio-count">{missing.length}</span>
            {missing.length > MISSING_SHOWN && (
              <Link
                className="title-action"
                href={`/cronograma/${nextMeeting.id}?volver=inicio`}
              >
                Ver las {missing.length}
              </Link>
            )}
          </h2>
          <MissingRows
            items={missing.slice(0, MISSING_SHOWN)}
            label={missingHeading(nextMeeting.date)}
          />
        </section>
      )}
      {dateAsks.length > 0 && (
        <section className="inicio-group" aria-labelledby="date-asks-title">
          <h2 id="date-asks-title" className="inicio-group-title">
            Te preguntan
          </h2>
          {dateAsks.map((ask) => (
            <MeetingAskCard key={ask.meeting_id} ask={ask} home />
          ))}
        </section>
      )}
      <AvailabilityAsks requests={asks} />
      {toDoTotal > 0 && (
        <section className="inicio-group" aria-labelledby="para-vos-title">
          <h2 id="para-vos-title" className="inicio-group-title">
            Para hacer<span className="inicio-count">{toDoTotal}</span>
          </h2>
          {asksInList && responses}
          {forYouList.total > 0 && <ForYouRows entries={forYouList.shown} />}
          {forYouList.more > 0 && (
            <p className="list-action">
              <Link
                className="button button-outline"
                href="/inicio?pendientes=1"
              >
                Ver los {forYouList.total} pendientes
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
          showCalendar={!assignmentsFailed}
        />
      )}
      {showUpcoming && (
        <section className="inicio-group" aria-labelledby="upcoming-title">
          <h2 id="upcoming-title" className="inicio-group-title">
            Próximas
            {foldedMeetings.length >
              Math.min(nearby.length, UPCOMING_SHOWN) && (
              <Link className="title-action" href="/cronograma">
                Ver las {foldedMeetings.length}
              </Link>
            )}
          </h2>
          {upcomingFailed ? (
            <p className="muted" role="status">
              No pudimos cargar las próximas reuniones. Probá de nuevo en un
              rato.
            </p>
          ) : (
            <TapList label="Próximas reuniones">
              {nearby.slice(0, UPCOMING_SHOWN).map((meeting) => (
                <TapRow
                  key={meeting.id}
                  href={`/cronograma/${meeting.id}/ver?volver=inicio`}
                  lead={<DateTile date={meeting.date} />}
                  title={meeting.title}
                  // The tile shows the day; the full date is read once.
                  detail={
                    <>
                      {meeting.status === "draft" ? "Borrador" : null}
                      <time className="visually-hidden" dateTime={meeting.date}>
                        {" "}
                        {dateLabel(meeting.date)}
                      </time>
                    </>
                  }
                />
              ))}
            </TapList>
          )}
        </section>
      )}
      {showAfter && (
        <section className="inicio-group" aria-labelledby="despues-title">
          <h2 id="despues-title" className="inicio-group-title">
            Después
          </h2>
          {welcomeCard && <WelcomeFold card={welcomeCard} steps={foldSteps} />}
          {showSetup && (
            <FirstStepsFold
              steps={foldSteps}
              total={steps.length - (setup.length - foldSteps.length)}
              personal={personal}
            />
          )}
          {showAreas && (
            <TeamsFold
              areas={involved}
              meetingId={nextMeeting?.id}
              open={query?.equipos === "1"}
            />
          )}
          {myTasks.length > 0 && <MyTasksFold myTasks={myTasks} />}
        </section>
      )}
      {responsibleArea && (
        <TapList label="Equipo">
          <TapRow
            href="/mi-area"
            lead={
              <span className="tap-row-icon" aria-hidden="true">
                <Users size={18} />
              </span>
            }
            title="Equipo"
          />
        </TapList>
      )}
    </div>
  );
}

// The first five of «Falta»; the rest are on the meeting itself.
const MISSING_SHOWN = 5;
// «Próximas» shows the first three; «Ver las N» opens the whole list.
const UPCOMING_SHOWN = 3;
/** Where a pending assignment is answered (the same link in every list). */
const answerPath = (meetingId: string) =>
  `/respuestas?tab=confirmar&meeting=${meetingId}`;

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
        const priority = entry.tag === "Crítico" || entry.tag === "Requerido";
        return (
          <TapRow
            key={`${entry.href}|${index}`}
            href={entry.href}
            // Option 1: a colored dot says how urgent it is; the kind is the detail.
            lead={
              <span
                className="todo-dot"
                data-tone={entry.chip?.tone ?? (priority ? "bad" : "neutral")}
                aria-hidden="true"
              />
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
