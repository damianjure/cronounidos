import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { loadMeetingAsks, type MeetingAsk } from "@/lib/availability/asks";
import {
  availabilityRequests,
  type AvailabilityRequest,
} from "@/lib/availability/requests";
import { requestsIn } from "@/lib/entre-equipos";
import { ownFeedbackRequests } from "@/lib/feedback/model";
import { steppedDownRows } from "@/lib/home-team";
import type { InvitationOffer } from "@/lib/invitation-offers";
import { loadNavContext } from "@/lib/nav-context";
import { isProducer } from "@/lib/nav";
import {
  loadInvitations,
  type Invitations,
  type RehearsalInvite,
} from "@/lib/my-invitations";
import { requestList } from "@/lib/music/repertoire";
import { permissionAsker } from "@/lib/permission-rpc";
import { loadPorAprobar, type PendingAccount } from "@/lib/por-aprobar";
import { CLOSED_MEETING_STATUSES } from "@/lib/request-meetings";
import {
  isAnsweredCard,
  loadConfirmar,
  type ConfirmMeeting,
  type LiveProposal,
} from "@/lib/respuestas";
import { pendingReviewsSchema, type PendingReview } from "@/lib/review-inbox";
import { argentinaDate } from "@/lib/schedule-list";
import { matrixRows } from "@/lib/staffing/coverage";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";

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
  | "puestos";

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
  puestos: "No pudimos revisar los puestos sin cubrir de tu equipo.",
};

export type BandejaReader = {
  client: SupabaseClient;
  orgId: string;
  userId: string;
};

type RequestRow = z.infer<typeof requestList>[number];
export type BandejaPerson = {
  id: string;
  teamId: string;
  teamName: string;
  personName: string;
};
export type BandejaGap = {
  meetingId: string;
  teamId: string;
  teamName: string;
  title: string;
  date: string;
  /** Who stepped down; the posts themselves when that read fails. */
  names: string[];
};
export type BandejaReturned = {
  meetingId: string;
  title: string;
  date: string | null;
  reason: string | null;
};

export type BandejaLoad = {
  ownPersonId: string | null;
  ownName: string;
  meetings: ConfirmMeeting[];
  /** Cards the person already answered: the fold at the bottom. */
  answered: ConfirmMeeting[];
  /** A meeting where the person may also answer for others. */
  managesMeeting: string | null;
  proposals: LiveProposal[];
  availability: AvailabilityRequest[];
  asks: MeetingAsk[];
  offers: InvitationOffer[];
  offersAccepted: number;
  rehearsals: RehearsalInvite[];
  responsible: Invitations["proposals"];
  requests: RequestRow[];
  feedback: { id: string; title: string }[];
  reviews: PendingReview[];
  returned: BandejaReturned[];
  people: BandejaPerson[];
  accounts: PendingAccount[];
  gaps: BandejaGap[];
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
  const ctx = await loadNavContext(
    client,
    orgId,
    userId,
    permissionAsker(client),
  ).catch(() => null);
  if (!ctx) failed.add("permisos");
  const publishes = !!ctx && isProducer(ctx);
  const responsibleTeams = (ctx?.areas ?? []).filter(
    (a) => a.level === "responsible",
  );
  const today = argentinaDate();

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
    gaps,
  ] = await Promise.all([
    guard("turnos", null, async () => {
      const read = await loadConfirmar(client, orgId, userId);
      if (read.failed || read.proposalsFailed) failed.add("turnos");
      return read;
    }),
    guard("invitaciones", null, async () => {
      const read = await loadInvitations(client, userId);
      if (read.failed || read.offers === null) failed.add("invitaciones");
      return read;
    }),
    guard("fechas", null, async () => {
      const [read, asks] = await Promise.all([
        client.rpc("list_my_availability_requests"),
        loadMeetingAsks(client),
      ]);
      const parsed = availabilityRequests.safeParse(read.data);
      if (read.error || !parsed.success || !asks) {
        failed.add("fechas");
        return null;
      }
      return {
        availability: parsed.data.filter(
          (r) => r.answer === "pending" && !r.auto_absence,
        ),
        asks: asks.filter((a) => a.answer === "pending"),
      };
    }),
    guard("pedidos", [] as RequestRow[], async () => {
      const read = await client.rpc("list_requests");
      const parsed = requestList.safeParse(read.data);
      if (read.error || !parsed.success) {
        failed.add("pedidos");
        return [];
      }
      return requestsIn(parsed.data, "me-piden");
    }),
    guard("feedback", [] as BandejaLoad["feedback"], async () => {
      const read = await client.rpc("my_feedback_requests", { p_org: orgId });
      const parsed = ownFeedbackRequests.safeParse(read.data);
      if (read.error || !parsed.success) {
        failed.add("feedback");
        return [];
      }
      return parsed.data
        .filter((r) => r.submittedAt === null)
        .map((r) => ({ id: r.id, title: r.title }));
    }),
    // Only who publishes asks for drafts to approve; the database refuses the rest.
    guard("borradores", [] as PendingReview[], async () => {
      if (!publishes) return [];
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
      // The notice says it was returned once; only the draft knows if it still is.
      const checked = await Promise.all(
        open.map(async (n) => {
          const state = await client.rpc("get_meeting_review", {
            p_meeting: n.meeting_id,
          });
          const message = (state.error as { message?: string } | null)?.message;
          // Lost the editor since: nothing to open any more, not a failed read.
          if (state.error && !message?.includes("Forbidden"))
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
      const found = new Map<string, BandejaPerson>();
      await Promise.all(
        responsibleTeams.map(async (team) => {
          const [joins, asked] = await Promise.all([
            loadTeamRequestInbox(client, orgId, team.teamId),
            loadTeamPersonRequests(client, orgId, team.teamId),
          ]);
          if (joins.error || asked.error) failed.add("personas");
          for (const r of joins.rows)
            found.set(r.id, {
              id: r.id,
              teamId: team.teamId,
              teamName: r.teamName,
              personName: r.personName,
            });
          for (const r of asked.rows)
            if (r.status === "pending" && !r.mine)
              found.set(r.id, {
                id: r.id,
                teamId: team.teamId,
                teamName: r.teamName,
                personName: r.personName,
              });
        }),
      );
      return [...found.values()];
    }),
    guard("cuentas", [] as PendingAccount[], async () =>
      ctx?.admin
        ? (await loadPorAprobar(client, orgId, userId)).pendingAccounts
        : [],
    ),
    guard("puestos", [] as BandejaGap[], async () => {
      const scope = publishes
        ? null
        : new Set(responsibleTeams.map((t) => t.teamId));
      if (scope && scope.size === 0) return [];
      // The same four meetings Inicio looks at, in one coverage read of at most 42 days.
      const next = await client
        .from("meetings")
        .select("id,title,date")
        .is("parent_meeting_id", null)
        .gte("date", today)
        .not("status", "in", `(${CLOSED_MEETING_STATUSES.join(",")})`)
        .order("date")
        .limit(4);
      if (next.error) throw new Error("meetings");
      const list = (next.data ?? []) as {
        id: string;
        title: string;
        date: string;
      }[];
      if (list.length === 0) return [];
      const end = new Date(`${list[0].date}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 42);
      const limit = end.toISOString().slice(0, 10);
      const within = list.filter((m) => m.date < limit);
      const read = await client.rpc("coverage_matrix", {
        p_org: orgId,
        p_from: within[0].date,
        p_to: within[within.length - 1].date,
      });
      const rows = matrixRows.safeParse(read.error ? null : read.data);
      if (!rows.success) throw new Error("coverage");
      const holes = new Map<string, BandejaGap & { posts: string[] }>();
      for (const r of rows.data) {
        const meeting = within.find((m) => m.id === r.meetingId);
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
      // Who stepped down is a nicety: a failed read names the posts instead.
      return Promise.all(
        [...holes.values()].map(async ({ posts, ...hole }) => {
          const gone = await client.rpc("team_stepped_down", {
            p_org: orgId,
            p_team: hole.teamId,
            p_meeting: hole.meetingId,
          });
          const names = steppedDownRows.safeParse(
            gone.error ? null : gone.data,
          );
          return {
            ...hole,
            names:
              names.success && names.data.length
                ? names.data.map((n) => n.personName)
                : posts,
          };
        }),
      );
    }),
  ]);

  const meetings = confirmar?.meetings ?? [];
  return {
    ownPersonId: confirmar?.ownPersonId ?? null,
    ownName: meetings.find((m) => m.own.length)?.own[0]?.personName ?? "",
    meetings,
    answered: meetings.filter(isAnsweredCard),
    managesMeeting: meetings.find((m) => m.managesOthers)?.meetingId ?? null,
    proposals: confirmar?.proposals ?? [],
    availability: dates?.availability ?? [],
    asks: dates?.asks ?? [],
    offers: invitations?.offers ?? [],
    offersAccepted: invitations?.accepted ?? 0,
    rehearsals: invitations?.rehearsals ?? [],
    responsible: invitations?.proposals ?? [],
    requests,
    feedback,
    reviews,
    returned,
    people,
    accounts,
    gaps,
    failed: [...failed],
  };
}
