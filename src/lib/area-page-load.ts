import "server-only";
import { z } from "zod";
import type { ApprovedAccess } from "@/lib/action-guards";
import { listFilters } from "@/lib/schedule-list";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer } from "@/lib/nav";
import { pendingReviewsSchema } from "@/lib/review-inbox";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { permissionAsker } from "@/lib/permission-rpc";
import type { areaPrepSchema } from "@/lib/area-prep";
import { preparationLink } from "@/app/(interno)/mi-area/prep-link";

/**
 * What «Equipo» reads for the chosen team and meeting; `null` when the person
 * has no team to show.
 */
export async function loadAreaPage(
  a: ApprovedAccess,
  params: Record<string, string | undefined>,
) {
  const today = listFilters({}).today;
  // Three reads that only need the session, in one round.
  const [ctx, teamsRead, upcoming] = await Promise.all([
    loadNavContext(a.client, a.orgId, a.user.id, permissionAsker(a.client)),
    // Every active team: Admin and the Programa Responsable follow all of them,
    // and everyone needs the area_key to know which one is Programa.
    a.client
      .from("teams")
      .select("id,name,area_key")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
    a.client
      .from("meeting_list")
      .select("id,title,date,status")
      .eq("org_id", a.orgId)
      .gte("date", today)
      .in("status", ["draft", "published"])
      .order("date")
      .order("start_local_time")
      .order("id")
      .limit(6),
  ]);
  const privileged = !!ctx && isProducer(ctx);
  const mine = ctx?.areas ?? [];
  const teamRows = teamsRead.data ?? [];
  const teams = privileged ? teamRows : [];
  const programTeamId =
    teamRows.find((t) => t.area_key === "program")?.id ?? null;
  const canPropose =
    (ctx?.programLevel === "responsible" ||
      ctx?.programLevel === "collaborator") &&
    programTeamId !== null;
  // Admin and the Programa Responsable follow every area; the rest only their own.
  // Their own teams come first, so the page opens where they work and not on
  // whichever team sorts first.
  const ownIds = new Set(mine.map((x) => x.teamId));
  // The Colabora of Programa also chooses the other teams, only to propose.
  const proposesElsewhere =
    !privileged && canPropose && ctx?.programLevel === "collaborator";
  const areas = (
    mine.length && !privileged
      ? [
          ...mine.map((x) => ({ id: x.teamId, name: x.name })),
          ...(proposesElsewhere
            ? teamRows
                .filter((t) => !ownIds.has(t.id) && t.id !== programTeamId)
                .map((t) => ({ id: t.id, name: t.name as string }))
            : []),
        ]
      : teams.map((t) => ({ id: t.id, name: t.name as string }))
  )
    .map((t) => (t.id === programTeamId ? { ...t, name: "Coordinación" } : t))
    // Own teams first, then the rest, each group by the name on screen.
    .sort(
      (x, y) =>
        Number(ownIds.has(y.id)) - Number(ownIds.has(x.id)) ||
        x.name.localeCompare(y.name, "es"),
    );
  if (areas.length === 0) return null;
  const area = areas.find((x) => x.id === params.area) ?? areas[0];
  // A failed read is an error, never an empty list.
  const listFailed = !!upcoming.error;
  const listed = listFailed ? [] : (upcoming.data ?? []);
  // A meeting asked for by link may be outside the first six (or already
  // past): load it by id. If it can't be opened, say so; never open another.
  let meeting = params.meeting
    ? listed.find((m) => m.id === params.meeting)
    : listed[0];
  const responsible =
    mine.find((x) => x.teamId === area.id)?.level === "responsible";
  const ids = listed.map((m) => m.id);
  // What depends on the team and nothing else, in one round.
  const [takesPart, inboxResult, joins, people] = await Promise.all([
    !params.meeting && listed.length > 1
      ? Promise.all(
          ["meeting_teams", "meeting_required_positions"].map((table) =>
            a.client
              .from(table)
              .select("meeting_id")
              .eq("team_id", area.id)
              .in("meeting_id", ids),
          ),
        )
      : null,
    // Only who can publish gets the inbox. A failed query is reported, not
    // shown as an empty inbox.
    privileged
      ? a.client.rpc("list_pending_reviews", { p_org: a.orgId })
      : null,
    responsible ? loadTeamRequestInbox(a.client, a.orgId, area.id) : null,
    responsible ? loadTeamPersonRequests(a.client, a.orgId, area.id) : null,
  ]);
  const inbox = inboxResult
    ? pendingReviewsSchema.safeParse(inboxResult.data)
    : null;
  const inboxFailed =
    inbox !== null && (!inbox.success || !!inboxResult?.error);
  const pendingReviews =
    inbox?.success && !inboxResult?.error ? inbox.data : [];
  const waitingRequests =
    (joins?.rows.length ?? 0) +
    (people?.rows.filter((r) => r.status === "pending").length ?? 0);
  if (takesPart) {
    const inTeam = new Set(
      takesPart.flatMap((read) =>
        (read.data ?? []).map((r) => r.meeting_id as string),
      ),
    );
    meeting = listed.find((m) => inTeam.has(m.id)) ?? meeting;
  }
  let requestedMissing = false;
  let requestedFailed = false;
  if (params.meeting && !meeting && !listFailed) {
    if (!z.uuid().safeParse(params.meeting).success) requestedMissing = true;
    else {
      const one = await a.client
        .from("meeting_list")
        .select("id,title,date,status")
        .eq("org_id", a.orgId)
        .eq("id", params.meeting)
        .in("status", ["draft", "published"])
        .maybeSingle();
      if (one.error) requestedFailed = true;
      else if (one.data) meeting = one.data;
      else requestedMissing = true;
    }
  }
  const meetings =
    meeting && !listed.some((m) => m.id === meeting?.id)
      ? [...listed, meeting]
      : listed;
  const retryHref = `/mi-area?${new URLSearchParams(
    Object.entries({ area: area.id, meeting: params.meeting }).filter(
      (e): e is [string, string] => !!e[1],
    ),
  )}`;
  // A team that is not theirs: the proposal and nothing else of the screen.
  const proposalOnly = proposesElsewhere && !ownIds.has(area.id);
  // The database refuses the team's preparation there; of its tasks the person
  // only reads their own waiting proposals. `null` is a failed read.
  let ownProposals: z.infer<typeof areaPrepSchema>["proposals"] | null = [];
  if (proposalOnly && meeting) {
    const read = await a.client
      .from("area_tasks")
      .select("id,title,note,required")
      .eq("org_id", a.orgId)
      .eq("meeting_id", meeting.id)
      .eq("team_id", area.id)
      .eq("status", "proposed")
      .eq("proposed_by", a.user.id)
      .order("created_at");
    ownProposals = read.error
      ? null
      : (read.data ?? []).map((t) => ({
          id: t.id as string,
          title: t.title as string,
          note: t.note as string | null,
          required: t.required as boolean,
          mine: true,
          canDecide: false,
        }));
  }
  // Música and Multimedia prepare something for the meeting: link to it.
  const prepLink =
    meeting && !proposalOnly
      ? preparationLink(
          (
            teamRows.find((t) => t.id === area.id) ??
            // An own team that is no longer active is not in the list above.
            (
              await a.client
                .from("teams")
                .select("area_key")
                .eq("id", area.id)
                .maybeSingle()
            ).data
          )?.area_key ?? null,
          meeting.id,
        )
      : null;
  return {
    ctx,
    privileged,
    programTeamId,
    canPropose,
    inboxFailed,
    pendingReviews,
    areas,
    area,
    // As the programme writes it; the screen calls Programa «Coordinación».
    teamName:
      (teamRows.find((t) => t.id === area.id)?.name as string | undefined) ??
      area.name,
    member: ownIds.has(area.id),
    listFailed,
    meeting,
    meetings,
    requestedMissing,
    requestedFailed,
    retryHref,
    responsible,
    waitingRequests,
    prepLink,
    proposalOnly,
    ownProposals,
  };
}
