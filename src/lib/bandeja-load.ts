import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { loadAccountReviews, type AccountReview } from "@/lib/account-review";
import { loadMeetingAsks, type MeetingAsk } from "@/lib/availability/asks";
import {
  availabilityRequests,
  pendingByTeam,
  type AvailabilityAskGroup,
  type AvailabilityRequest,
} from "@/lib/availability/requests";
import { loadTurnTimes } from "@/lib/confirmations/turn-times";
import { isDbError } from "@/lib/db-errors";
import { requestsIn } from "@/lib/entre-equipos";
import { ownFeedbackRequests } from "@/lib/feedback/model";
import {
  parseNoticeList,
  type AssignmentNotice,
} from "@/lib/notifications/model";
import { steppedDownRows } from "@/lib/home-team";
import { dateChange, loadDateChanges } from "@/lib/home-turn";
import type { InvitationOffer } from "@/lib/invitation-offers";
import type { OnceRpc } from "@/lib/once-rpc";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer, type NavContext } from "@/lib/nav";
import {
  loadInvitations,
  type Invitations,
  type RehearsalInvite,
} from "@/lib/my-invitations";
import { requestList } from "@/lib/music/repertoire";
import { permissionAsker } from "@/lib/permission-rpc";
import { loadPendingAccounts, type PendingAccount } from "@/lib/por-aprobar";
import { CLOSED_MEETING_STATUSES } from "@/lib/request-meetings";
import {
  isAnsweredCard,
  isPendingCard,
  loadConfirmar,
  loadTurnsToCount,
  type ConfirmMeeting,
  type LiveProposal,
} from "@/lib/respuestas";
import { pendingReviewsSchema, type PendingReview } from "@/lib/review-inbox";
import { argentinaDate } from "@/lib/schedule-list";
import { assignableOnly, coverScope } from "@/lib/staffing/assignable-only";
import {
  loadBlockStepDowns,
  type BlockStepDown,
} from "@/lib/staffing/block-step-downs";
import { coverageRanges, matrixRows } from "@/lib/staffing/coverage";
import {
  leftRequiredPost,
  loadStepDowns,
  type StepDown,
} from "@/lib/live/step-downs";
import {
  loadTeamPersonRequests,
  personRequestNeedsAttention,
} from "@/lib/team-person-requests";
import {
  loadJoinRequestsToAnswer,
  type JoinRequestToAnswer,
} from "@/lib/team-request-inbox";

/** The parts of «Responder» that are read apart, so one can fail alone. */
export type BandejaSource =
  | "permisos"
  | "turnos"
  | "invitaciones"
  | "fechas"
  | "pedidos"
  | "feedback"
  | "borradores"
  | "personas"
  | "cuentas"
  | "revisiones"
  | "puestos"
  | "cambios";

export const SOURCE_FAILED: Record<BandejaSource, string> = {
  permisos: "No pudimos comprobar tus permisos: puede faltar algo en la lista.",
  turnos: "No pudimos cargar tus turnos ni tus reemplazos.",
  invitaciones: "No pudimos cargar todas tus invitaciones.",
  fechas: "No pudimos cargar tus fechas por responder.",
  pedidos: "No pudimos cargar tus pedidos.",
  feedback: "No pudimos cargar tu feedback.",
  borradores: "No pudimos cargar los borradores.",
  personas: "No pudimos cargar quién quiere sumarse a tu equipo.",
  cuentas: "No pudimos cargar las cuentas por aprobar.",
  revisiones: "No pudimos cargar quién pidió que revisen su cuenta.",
  puestos: "No pudimos revisar los puestos sin cubrir de tu equipo.",
  cambios: "No pudimos cargar los pedidos de cambio de puesto.",
};

export type BandejaReader = {
  client: SupabaseClient;
  orgId: string;
  userId: string;
  /** A meeting a link asks for: shown even if it already happened. */
  requestedMeeting?: string;
  /** Who draws the cards also says which meetings changed day; who counts, not. */
  dateChanges?: boolean;
  /**
   * Reads the caller already started (Inicio reads the same ones itself): they
   * are awaited here instead of asked twice. Each keeps its own failure
   * handling below, exactly as if it had been started here.
   */
  shared?: {
    navContext?: Promise<NavContext | null>;
    invitations?: Promise<Invitations>;
    availability?: PromiseLike<{ data: unknown; error: unknown }>;
    asks?: Promise<MeetingAsk[] | null>;
    requests?: PromiseLike<{ data: unknown; error: unknown }>;
    /** The viewer's calendar, when the caller only counts (`loadTurnsToCount`). */
    calendar?: PromiseLike<{ data: unknown; error: unknown }>;
    /** One answer per name and arguments, for the reads both sides make. */
    rpc?: OnceRpc;
  };
};

type RequestRow = z.infer<typeof requestList>[number];
type BandejaPerson = {
  id: string;
  teamId: string;
  teamName: string;
  personName: string;
  invitationRetry?: boolean;
  /** Asked to join: answered here. Without it, a row that opens Equipo. */
  join?: JoinRequestToAnswer;
};
type BandejaGap = {
  meetingId: string;
  teamId: string;
  teamName: string;
  title: string;
  date: string;
  /** Who stepped down. */
  names: string[];
  /** The posts, when nobody could be named: a draft, or a failed read. */
  posts?: string[];
  /** Who was taken out of the team: they never said «no puede». */
  left?: string[];
};
type BandejaReturned = {
  meetingId: string;
  title: string;
  date: string | null;
  reason: string | null;
};

/** The feedback the person answered, read back at the foot of «Responder». */
export type BandejaFeedbackSent = {
  id: string;
  title: string;
  category: string | null;
  comment: string | null;
};
/** A swap somebody asked that this person decides (the notice carries it). */
export type BandejaSwap = { notice: AssignmentNotice; date: string | null };

export type BandejaLoad = {
  ownPersonId: string | null;
  ownName: string;
  meetings: (ConfirmMeeting & {
    time?: string;
    /** The day it was on, while the person has to answer again. */
    movedFrom?: ReturnType<typeof dateChange>;
  })[];
  /** Cards the person already answered: the fold at the bottom. */
  answered: (ConfirmMeeting & { time?: string })[];
  /** A meeting where the person may also answer for others. */
  managesMeeting: string | null;
  proposals: LiveProposal[];
  availability: AvailabilityAskGroup[];
  asks: MeetingAsk[];
  /** Dates already answered: the fold at the bottom (they can still be read). */
  availabilityAnswered: AvailabilityRequest[];
  asksAnswered: MeetingAsk[];
  offers: InvitationOffer[];
  offersAccepted: number;
  rehearsals: RehearsalInvite[];
  responsible: Invitations["proposals"];
  requests: RequestRow[];
  feedback: { id: string; title: string; dueAt: string }[];
  feedbackSent: BandejaFeedbackSent[];
  swaps: BandejaSwap[];
  reviews: PendingReview[];
  returned: BandejaReturned[];
  people: BandejaPerson[];
  accounts: PendingAccount[];
  /** Accounts without access that asked to be looked at again (Admin only). */
  accountReviews: AccountReview[];
  gaps: BandejaGap[];
  /** «No puedo seguir» in a running meeting, still without a replacement. */
  stepDowns: StepDown[];
  failed: BandejaSource[];
};

const notices = z.array(
  z.object({
    meeting_id: z.uuid().nullable(),
    payload_json: z
      .object({
        title: z.string().nullish(),
        date: z.string().nullish(),
        reason: z.string().nullish(),
      })
      .nullable(),
  }),
);

/**
 * Everything «Responder» draws and the number counts, in one place: the page
 * and `/api/bandeja` both call it, so they cannot disagree. Every source is
 * read apart; one that fails is named in `failed` and left empty.
 */
export async function loadBandeja({
  client,
  orgId,
  userId,
  requestedMeeting,
  dateChanges = false,
  shared,
}: BandejaReader): Promise<BandejaLoad> {
  const failed = new Set<BandejaSource>();
  const guard = async <T>(
    source: BandejaSource,
    fallback: T,
    read: () => Promise<T>,
  ): Promise<T> => {
    try {
      return await read();
    } catch {
      failed.add(source);
      return fallback;
    }
  };
  // Started now, awaited only by the sources that need the roles, so the
  // others do not wait for it.
  const ctxRead: Promise<NavContext | null> = (
    shared?.navContext ??
    loadNavContext(client, orgId, userId, permissionAsker(client))
  ).catch(() => null);
  const rpc: OnceRpc = shared?.rpc ?? ((fn, args) => client.rpc(fn, args));
  const today = argentinaDate();
  // Asked once: it is a card of its own and it leaves the row of open posts.
  const stepDownRead = ctxRead.then((ctx) =>
    coverScope(ctx)?.size === 0 ? [] : loadStepDowns(rpc, orgId),
  );

  const [
    confirmar,
    invitations,
    dates,
    requests,
    feedback,
    reviews,
    returned,
    people,
    accounts,
    accountReviews,
    gaps,
    stepDowns,
    swaps,
    times,
    changes,
  ] = await Promise.all([
    guard("turnos", null, async () => {
      const read = shared?.calendar
        ? await loadTurnsToCount(client, shared.calendar)
        : await loadConfirmar(client, orgId, userId, requestedMeeting);
      if (read.failed || read.proposalsFailed) failed.add("turnos");
      return read;
    }),
    guard("invitaciones", null, async () => {
      const read = await (shared?.invitations ??
        loadInvitations(client, userId));
      if (read.failed || read.offers === null) failed.add("invitaciones");
      return read;
    }),
    guard("fechas", null, async () => {
      const [read, asks] = await Promise.all([
        shared?.availability ?? client.rpc("list_my_availability_requests"),
        shared?.asks ?? loadMeetingAsks(client),
      ]);
      const parsed = availabilityRequests.safeParse(read.data);
      if (read.error || !parsed.success || !asks) {
        failed.add("fechas");
        return null;
      }
      const open = (r: AvailabilityRequest) =>
        r.answer === "pending" && !r.auto_absence;
      return {
        // One question per team, with each of its days (not one per day).
        availability: pendingByTeam(parsed.data),
        availabilityAnswered: parsed.data.filter((r) => !open(r)),
        asks: asks.filter((a) => a.answer === "pending"),
        // «Aún no lo sé» and a «Puedo» that can still change stay answerable.
        asksAnswered: asks.filter((a) => a.answer !== "pending"),
      };
    }),
    guard("pedidos", [] as RequestRow[], async () => {
      const read = await (shared?.requests ?? client.rpc("list_requests"));
      const parsed = requestList.safeParse(read.data);
      if (read.error || !parsed.success) {
        failed.add("pedidos");
        return [];
      }
      const asked = requestsIn(parsed.data, "me-piden");
      if (asked.length === 0) return asked;
      // A cancelled meeting asks for nothing; a finished one can still be answered.
      const cancelled = await client
        .from("meetings")
        .select("id")
        .in("id", [...new Set(asked.map((r) => r.meetingId))])
        .eq("status", "cancelled");
      if (cancelled.error) {
        failed.add("pedidos");
        return asked;
      }
      const gone = new Set(
        ((cancelled.data ?? []) as { id: string }[]).map((m) => m.id),
      );
      return asked.filter((r) => !gone.has(r.meetingId));
    }),
    guard(
      "feedback",
      { open: [], sent: [] } as {
        open: BandejaLoad["feedback"];
        sent: BandejaFeedbackSent[];
      },
      async () => {
        const read = await client.rpc("my_feedback_requests", { p_org: orgId });
        const parsed = ownFeedbackRequests.safeParse(read.data);
        if (read.error || !parsed.success) {
          failed.add("feedback");
          return { open: [], sent: [] };
        }
        return {
          open: parsed.data
            .filter((r) => r.submittedAt === null)
            .map((r) => ({ id: r.id, title: r.title, dueAt: r.dueAt })),
          sent: parsed.data
            .filter((r) => r.submittedAt !== null)
            .map((r) => ({
              id: r.id,
              title: r.title,
              category: r.category,
              comment: r.comment,
            })),
        };
      },
    ),
    // Only who publishes asks for drafts to approve; the database refuses the rest.
    guard("borradores", [] as PendingReview[], async () => {
      const ctx = await ctxRead;
      if (!ctx || !isProducer(ctx)) return [];
      const read = await client.rpc("list_pending_reviews", { p_org: orgId });
      const parsed = pendingReviewsSchema.safeParse(read.data);
      if (read.error || !parsed.success) {
        failed.add("borradores");
        return [];
      }
      return parsed.data;
    }),
    guard("borradores", [] as BandejaReturned[], async () => {
      const read = await client
        .from("assignment_notifications")
        .select("meeting_id,payload_json")
        .eq("user_id", userId)
        .eq("kind", "review_returned")
        .order("created_at", { ascending: false })
        .limit(20);
      const parsed = notices.safeParse(read.data);
      if (read.error || !parsed.success) {
        failed.add("borradores");
        return [];
      }
      const seen = new Set<string>();
      const open = parsed.data.filter((n) => {
        if (!n.meeting_id || seen.has(n.meeting_id)) return false;
        seen.add(n.meeting_id);
        return !n.payload_json?.date || n.payload_json.date >= today;
      });
      if (open.length === 0) return [];
      // A cancelled or finished meeting asks for nothing more.
      const closed = await client
        .from("meetings")
        .select("id")
        .in(
          "id",
          open.map((n) => n.meeting_id),
        )
        .in("status", [...CLOSED_MEETING_STATUSES]);
      if (closed.error) failed.add("borradores");
      const gone = new Set(
        ((closed.data ?? []) as { id: string }[]).map((m) => m.id),
      );
      // The notice says it was returned once; only the draft knows if it still is.
      const checked = await Promise.all(
        open.map(async (n) => {
          if (gone.has(n.meeting_id!)) return null;
          const state = await client.rpc("get_meeting_review", {
            p_meeting: n.meeting_id,
          });
          // Lost the editor since: nothing to open any more, not a failed read.
          if (state.error && !isDbError(state.error, "forbidden"))
            failed.add("borradores");
          const status = (state.data as { status?: string } | null)?.status;
          return status === "returned" ? n : null;
        }),
      );
      return checked.flatMap((n) =>
        n
          ? [
              {
                meetingId: n.meeting_id!,
                title: n.payload_json?.title ?? "Borrador",
                date: n.payload_json?.date ?? null,
                reason: n.payload_json?.reason ?? null,
              },
            ]
          : [],
      );
    }),
    guard("personas", [] as BandejaPerson[], async () => {
      const ctx = await ctxRead;
      const responsibleTeams = (ctx?.areas ?? []).filter(
        (a) => a.level === "responsible",
      );
      const found = new Map<string, BandejaPerson>();
      if (ctx?.admin || responsibleTeams.length) {
        const joins = await loadJoinRequestsToAnswer(client, orgId);
        if (joins.error) failed.add("personas");
        for (const join of joins.rows)
          found.set(join.id, {
            id: join.id,
            teamId: join.teamId,
            teamName: join.teamName,
            personName: join.personName,
            join,
          });
      }
      await Promise.all(
        responsibleTeams.map(async (team) => {
          const asked = await loadTeamPersonRequests(
            client,
            orgId,
            team.teamId,
          );
          if (asked.error) failed.add("personas");
          for (const r of asked.rows)
            if (personRequestNeedsAttention(r))
              found.set(r.id, {
                id: r.id,
                teamId: team.teamId,
                teamName: r.teamName,
                personName: r.personName,
                invitationRetry: r.invitationRetry,
              });
        }),
      );
      // Nobody leads that team with an account: Admin confirms.
      if (ctx?.admin) {
        const orphans = await loadTeamPersonRequests(client, orgId, null);
        if (orphans.error) failed.add("personas");
        for (const r of orphans.rows)
          if (personRequestNeedsAttention(r) && !r.confirmer)
            found.set(r.id, {
              id: r.id,
              teamId: r.teamId,
              teamName: r.teamName,
              personName: r.personName,
              invitationRetry: r.invitationRetry,
            });
      }
      return [...found.values()];
    }),
    guard("cuentas", [] as PendingAccount[], async () =>
      (await ctxRead)?.admin ? await loadPendingAccounts(client, orgId) : [],
    ),
    guard("revisiones", [] as AccountReview[], async () =>
      (await ctxRead)?.admin
        ? await loadAccountReviews(client, orgId, userId)
        : [],
    ),
    guard("puestos", [] as BandejaGap[], async () => {
      const [ctx, next] = await Promise.all([
        ctxRead,
        // Every upcoming meeting: a «No puedo» far ahead has to be seen too.
        client
          .from("meetings")
          .select("id,title,date")
          .is("parent_meeting_id", null)
          .gte("date", today)
          .not("status", "in", `(${CLOSED_MEETING_STATUSES.join(",")})`)
          .order("date")
          .limit(200),
      ]);
      const scope = coverScope(ctx);
      if (scope && scope.size === 0) return [];
      if (next.error) throw new Error("meetings");
      const list = (next.data ?? []) as {
        id: string;
        title: string;
        date: string;
      }[];
      if (list.length === 0) return [];
      // Apart from the posts: if it fails it is said, and the posts still show.
      const directRead = loadBlockStepDowns(
        client,
        rpc,
        orgId,
        list.map((m) => m.id),
        scope,
      ).catch(() => {
        failed.add("puestos");
        return [] as BlockStepDown[];
      });
      const reads = await Promise.all(
        coverageRanges(list.map((m) => m.date)).map((range) =>
          rpc("coverage_matrix", { p_org: orgId, ...range }),
        ),
      );
      const byId = new Map(list.map((m) => [m.id, m]));
      const rows = reads.flatMap((read) => {
        const parsed = matrixRows.safeParse(read.error ? null : read.data);
        if (!parsed.success) throw new Error("coverage");
        return parsed.data;
      });
      // A post left in a running meeting has its own card. If those could not be
      // read, the row stays: an open post is never hidden.
      const live = await stepDownRead.catch(() => [] as StepDown[]);
      const holes = new Map<string, BandejaGap & { posts: string[] }>();
      for (const r of rows) {
        const meeting = byId.get(r.meetingId);
        if (
          !meeting ||
          r.status !== "unavailable" ||
          r.priority === "optional" ||
          (scope && !scope.has(r.teamId))
        )
          continue;
        const key = `${r.meetingId}-${r.teamId}`;
        const hole = holes.get(key) ?? {
          meetingId: r.meetingId,
          teamId: r.teamId,
          teamName: r.teamName,
          title: meeting.title,
          date: meeting.date,
          names: [],
          posts: [],
        };
        hole.posts.push(r.roleName);
        holes.set(key, hole);
      }
      // Names repeat: an optional post, never listed here, may share its name
      // with a required one that is still open.
      const counted = await Promise.all(
        live.map(
          async (step) =>
            !!holes
              .get(`${step.meetingId}-${step.teamId}`)
              ?.posts.includes(step.roleName) &&
            (await leftRequiredPost(rpc, step)),
        ),
      );
      for (const step of live.filter((_, i) => counted[i])) {
        const key = `${step.meetingId}-${step.teamId}`;
        const at = holes.get(key)?.posts.indexOf(step.roleName) ?? -1;
        if (at >= 0) holes.get(key)!.posts.splice(at, 1);
        if (holes.get(key)?.posts.length === 0) holes.delete(key);
      }
      // Who stepped down is a nicety: without it (a draft, a failed read) the
      // row says which posts are open.
      // Asked next to the staffing read; what this person may not decide is
      // dropped with its answer.
      const named = [...holes.values()].map((hole) => ({
        ...hole,
        gone: rpc("team_stepped_down", {
          p_org: orgId,
          p_team: hole.teamId,
          p_meeting: hole.meetingId,
        }),
      }));
      for (const { gone } of named) Promise.resolve(gone).catch(() => null);
      const decidable = await assignableOnly(rpc, named, (h) => h);
      const gaps: BandejaGap[] = await Promise.all(
        decidable.map(async ({ posts, gone: read, ...hole }) => {
          const gone = await read;
          const names = steppedDownRows.safeParse(
            gone.error ? null : gone.data,
          );
          if (!names.success || !names.data.length) return { ...hole, posts };
          const pick = (left: boolean) =>
            names.data
              .filter((n) => !!n.leftTeam === left)
              .filter(
                (n) =>
                  !live.some(
                    (step) =>
                      step.meetingId === hole.meetingId &&
                      step.teamId === hole.teamId &&
                      step.personName === n.personName &&
                      step.roleName === n.roleName,
                  ),
              )
              .map((n) => n.personName);
          const [stepped, left] = [pick(false), pick(true)];
          return stepped.length || left.length
            ? { ...hole, names: stepped, left }
            : { ...hole, posts };
        }),
      );
      const direct = await assignableOnly(
        rpc,
        (await directRead).filter(
          (d) =>
            !live.some(
              (step) =>
                step.meetingId === d.meetingId &&
                step.teamId === d.teamId &&
                step.personName === d.personName &&
                step.roleName === d.roleName,
            ),
        ),
        (d) => d,
      );
      if (direct.length === 0) return gaps;
      const teamNames = new Map(
        (ctx?.areas ?? []).map((a) => [a.teamId, a.name]),
      );
      const unnamed = direct.filter((d) => !teamNames.has(d.teamId));
      if (unnamed.length) {
        const teams = await client
          .from("teams")
          .select("id,name")
          .in("id", [...new Set(unnamed.map((d) => d.teamId))]);
        for (const t of (teams.data ?? []) as { id: string; name: string }[])
          teamNames.set(t.id, t.name);
      }
      for (const d of direct) {
        let gap = gaps.find(
          (g) => g.meetingId === d.meetingId && g.teamId === d.teamId,
        );
        if (!gap) {
          const meeting = byId.get(d.meetingId)!;
          gap = {
            meetingId: d.meetingId,
            teamId: d.teamId,
            teamName: teamNames.get(d.teamId) ?? "Equipo",
            title: meeting.title,
            date: meeting.date,
            names: [],
          };
          gaps.push(gap);
        }
        const into = d.leftTeam ? (gap.left ??= []) : gap.names;
        if (!into.includes(d.personName)) into.push(d.personName);
      }
      return gaps;
    }),
    guard("puestos", [] as StepDown[], () => stepDownRead),
    // A swap asked on a post this person staffs: they approve or reject it.
    // Read from the real state (the request is pending, the meeting is open),
    // never from `read_at`: «Marcar leídos» must not silence it.
    guard("cambios", [] as BandejaSwap[], async () => {
      const read = await client
        .from("assignment_notifications")
        .select(
          "id,kind,assignment_id,meeting_id,payload_json,created_at,read_at",
        )
        .eq("user_id", userId)
        .eq("kind", "planner_swap_request")
        .order("created_at", { ascending: false })
        .limit(20);
      if (read.error) throw new Error("swaps");
      const rows = parseNoticeList(read.data).filter(
        (n) => n.assignment_id && n.meeting_id,
      );
      if (rows.length === 0) return [];
      const [pending, meetingRows] = await Promise.all([
        client
          .from("swap_requests")
          .select("assignment_id,team_id")
          .eq("status", "pending")
          .in("assignment_id", [...new Set(rows.map((n) => n.assignment_id!))]),
        client
          .from("meetings")
          .select("id,status,date")
          .in("id", [...new Set(rows.map((n) => n.meeting_id!))]),
      ]);
      if (pending.error || meetingRows.error) throw new Error("swaps");
      const pendingRows = (pending.data ?? []) as {
        assignment_id: string;
        team_id?: string | null;
      }[];
      const waiting = new Set(pendingRows.map((r) => r.assignment_id));
      const teamOf = new Map(
        pendingRows.map((r) => [r.assignment_id, r.team_id ?? null]),
      );
      const open = new Map(
        (
          (meetingRows.data ?? []) as {
            id: string;
            status: string;
            date: string;
          }[]
        )
          .filter(
            (m) =>
              m.status !== "cancelled" &&
              m.status !== "finished" &&
              m.date >= today,
          )
          .map((m) => [m.id, m.date]),
      );
      // One decision per assignment: its newest notice.
      const seen = new Set<string>();
      const asked = rows.flatMap((notice) => {
        const date = open.get(notice.meeting_id!);
        if (!date || !waiting.has(notice.assignment_id!)) return [];
        if (seen.has(notice.assignment_id!)) return [];
        seen.add(notice.assignment_id!);
        return [{ notice, date }];
      });
      return assignableOnly(rpc, asked, (w) => ({
        meetingId: w.notice.meeting_id!,
        teamId: teamOf.get(w.notice.assignment_id!) ?? null,
      }));
    }),
    // Only cards show the time: whoever just counts does not read it.
    shared?.calendar ? new Map<string, string>() : loadTurnTimes(client),
    dateChanges ? loadDateChanges(client, userId, today) : null,
  ]);

  // A roles read that failed is named first, as when it was read up front.
  const rolesFailed = !(await ctxRead);
  const meetings = (confirmar?.meetings ?? []).map((m) => ({
    ...m,
    time: times.get(m.meetingId),
    movedFrom: isPendingCard(m)
      ? dateChange(changes?.get(m.meetingId), m.date)
      : null,
  }));
  return {
    ownPersonId: confirmar?.ownPersonId ?? null,
    ownName: meetings.find((m) => m.own.length)?.own[0]?.personName ?? "",
    meetings,
    answered: meetings.filter(isAnsweredCard),
    managesMeeting: meetings.find((m) => m.managesOthers)?.meetingId ?? null,
    proposals: confirmar?.proposals ?? [],
    availability: dates?.availability ?? [],
    asks: dates?.asks ?? [],
    availabilityAnswered: dates?.availabilityAnswered ?? [],
    asksAnswered: dates?.asksAnswered ?? [],
    offers: invitations?.offers ?? [],
    offersAccepted: invitations?.accepted ?? 0,
    rehearsals: invitations?.rehearsals ?? [],
    responsible: invitations?.proposals ?? [],
    requests,
    feedback: feedback.open,
    feedbackSent: feedback.sent,
    swaps,
    reviews,
    returned,
    people,
    accounts,
    accountReviews,
    gaps,
    stepDowns,
    failed: rolesFailed ? ["permisos", ...failed] : [...failed],
  };
}
