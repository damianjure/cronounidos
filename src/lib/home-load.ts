import "server-only";
import { z } from "zod";
import type { ApprovedAccess } from "@/lib/action-guards";
import { isWaiting } from "@/lib/confirmations/model";
import { argentinaDate, listFilters } from "@/lib/schedule-list";
import { calendarAssignment } from "@/lib/calendar/ics";
import { onboardingSteps, personalSteps } from "@/lib/onboarding";
import { homeNextCard } from "@/lib/home-next";
import { readCanPublish } from "@/lib/meeting-nav-rules";
import { bandejaList } from "@/lib/bandeja";
import { loadBandeja } from "@/lib/bandeja-load";
import { onceRpc } from "@/lib/once-rpc";
import { openPostRows } from "@/lib/home-open-posts";
import {
  nextTeamStaffing,
  steppedDownRows,
  type SteppedDown,
} from "@/lib/home-team";
import { coverageRange, matrixRows } from "@/lib/staffing/coverage";
import { welcome } from "@/lib/welcome";
import { loadInvitations } from "@/lib/my-invitations";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer } from "@/lib/nav";
import { areaOverviewSchema, areaTeamSchema } from "@/lib/area-prep";
import { firstName } from "@/lib/home-admin";
import { anyPublished } from "@/lib/first-meeting-read";
import { loadMissing } from "@/lib/meeting-missing-read";
import { loadTeamReady } from "@/lib/team-ready";
import { loadMeetingAsks } from "@/lib/availability/asks";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";
import { loadMailProviderStatus } from "@/lib/mail/provider-status";

/**
 * The reads of Inicio that need only the session: not the church, nor any
 * permission. They can start before the access check answers (`earlySession`);
 * the database limits each one to the person's own rows, none of them writes,
 * and nothing is shown until `requireAccess()` lets the person in.
 */
export function startHomeReads({
  client,
  userId,
}: {
  client: ApprovedAccess["client"];
  userId: string;
}) {
  const reads = {
    invitations: loadInvitations(client, userId),
    // A Supabase builder asks again every time it is awaited: keep its promise.
    availability: Promise.resolve(client.rpc("list_my_availability_requests")),
    asks: loadMeetingAsks(client),
    requests: Promise.resolve().then(() => client.rpc("list_requests")),
    // Only the caller's own published assignments, never the meetings an
    // administrator can confirm for others.
    calendar: Promise.resolve(client.rpc("my_assignment_calendar")),
    intro: Promise.resolve(client.rpc("my_welcome")),
    // Decoration only: a failed read just drops the greeting.
    profile: Promise.resolve(
      client
        .from("profiles")
        .select("display_name,avatar_path,profile_completed_at,person_id")
        .eq("user_id", userId)
        .maybeSingle(),
    ),
    // Asked for everyone and used only where the old condition held (below):
    // whether the card was dismissed is one row by primary key.
    dismissal: Promise.resolve()
      .then(() =>
        client
          .from("first_steps_dismissals")
          .select("user_id")
          .eq("user_id", userId)
          .maybeSingle(),
      )
      .catch(() => null), // shown as before
  };
  // Whoever is sent elsewhere never awaits them: never leave one unhandled.
  for (const read of Object.values(reads))
    (read as Promise<unknown>).catch(() => null);
  return reads;
}

/** Everything Inicio reads for an approved account, in two rounds. */
export async function loadHome(
  access: ApprovedAccess,
  showingAll: boolean,
  started = startHomeReads({ client: access.client, userId: access.user.id }),
) {
  // Rendering Inicio never writes: claiming a pending invitation and creating
  // the account's own person run once per visit, after the page is on screen
  // (AccountSync → syncMyAccount), never on a prefetch.
  // CONF-10 (round 1): everything that needs nothing but the session goes out
  // together, even what used to wait for a later round. Reads that only a
  // result of this round can ask for are in round 2, below.
  // Started once here and handed to the Bandeja too, which reads the same
  // things: no read of this page is asked twice.
  const navRead = loadNavContext(
    access.client,
    access.orgId,
    access.user.id,
    permissionAsker(access.client),
  );
  const {
    invitations: invitationsRead,
    availability: availabilityRead,
    asks: asksRead,
    // Only read below when Inicio shows its own list.
    requests: requestsStarted,
    calendar: calendarRead,
  } = started;
  const rpcOnce = onceRpc(access.client);
  // What the Bandeja's number counts. It takes several rounds of its own and
  // only its number is used, at the end: it runs next to both rounds below and
  // neither waits for it. A failed read is never a zero (see bandejaRow).
  const bandejaRead = loadBandeja({
    client: access.client,
    orgId: access.orgId,
    userId: access.user.id,
    shared: {
      navContext: navRead,
      invitations: invitationsRead,
      availability: availabilityRead,
      asks: asksRead,
      requests: requestsStarted,
      calendar: calendarRead,
      rpc: rpcOnce,
    },
  }).catch(() => null);
  const [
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
      .order("start_local_time")
      .order("id")
      .limit(4),
    calendarRead,
    started.intro,
    started.profile,
    // V2 · etapa 4: consultas de disponibilidad por responder.
    availabilityRead,
    // «¿Podés el …?» of a meeting; a failed read counts as unknown, not as none.
    asksRead,
    navRead,
    access.client.rpc("my_open_tasks", { p_org: access.orgId }),
    invitationsRead,
    showingAll ? null : Promise.resolve(requestsStarted).catch(() => null),
    started.dismissal,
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
    mailStatus,
    canPublish,
    bandejaLoad,
    published,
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
                      ? null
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
            const near = upcoming.data ?? [];
            const range = coverageRange(nextMeeting.date);
            // The nearest four are the list of Inicio; a vacancy can be in any
            // meeting the coverage reaches.
            const [read, rest] = await Promise.all([
              rpcOnce("coverage_matrix", { p_org: access.orgId, ...range }),
              access.client
                .from("meeting_list")
                .select("id,title,date,status")
                .eq("org_id", access.orgId)
                .gte("date", range.p_from)
                .lte("date", range.p_to)
                .in("status", ["draft", "published"])
                .order("date")
                .order("start_local_time")
                .order("id")
                .limit(50),
            ]);
            const ahead = [
              ...near,
              ...(rest.data ?? []).filter(
                (m) => !near.some((n) => n.id === m.id),
              ),
            ];
            const rows = matrixRows.safeParse(read.error ? null : read.data);
            if (rows.success) {
              const found = nextTeamStaffing(
                rows.data,
                firstResponsible.teamId,
                near,
                ahead.slice(near.length),
              );
              if (found) {
                staffing = found.staffing;
                staffingMeeting = ahead.find((m) => m.id === found.meetingId);
                // Who stepped down is a nicety: a failed read keeps the card
                // as it was.
                const gone = await rpcOnce("team_stepped_down", {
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
    // Only Admin asks: a blocked provider is theirs to fix. A failed read says
    // nothing here; Diagnóstico does.
    canAdmin ? loadMailProviderStatus(access.client, access.orgId) : null,
    // Where the next meeting opens depends on it: asked only when it matters.
    canEdit && nextMeeting?.status === "published"
      ? readCanPublish(access.client, access.orgId)
      : undefined,
    bandejaRead,
    // «Tu primera reunión» is only for a church that never published: asked
    // here, whoever has published waits for nothing more.
    canEdit && !dismissalRead?.data
      ? anyPublished(access.client, access.orgId).catch(() => null)
      : null,
  ]);
  const bandejaPending =
    bandejaLoad && bandejaLoad.failed.length === 0
      ? bandejaList(bandejaLoad).length
      : null;
  // A failed read just keeps the planned label.
  const nextCard = nextMeeting
    ? {
        ...homeNextCard({
          status: nextMeeting.status,
          liveStatus: nextLive?.data?.status ?? null,
        }),
        canPublish,
      }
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
  return {
    invitations,
    requestsRead,
    bandejaLoad,
    bandejaPending,
    upcoming,
    own,
    asked,
    meetingAsked,
    roles,
    myTasksRaw,
    dateAsks,
    greeting,
    firstEntry,
    assignmentsFailed,
    upcomingFailed,
    permissionsFailed,
    canEdit,
    canAdmin,
    today,
    nextMeeting,
    seesAreas,
    firstResponsible,
    personal,
    nextCard,
    staffing,
    staffingMeeting,
    steppedDown,
    openPosts,
    overview,
    teamMarks,
    takingPart,
    dismissed,
    steps,
    summary,
    missingRead,
    mailStatus,
    published,
  };
}

export type HomeData = Awaited<ReturnType<typeof loadHome>>;
