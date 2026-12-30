import type { SupabaseClient } from "@supabase/supabase-js";
import type { requireAccess } from "@/lib/auth";
import { argentinaDate } from "@/lib/schedule-list";
import { availabilityRequests } from "@/lib/availability/requests";
import { asksMe } from "@/lib/entre-equipos";
import { requestList } from "@/lib/music/repertoire";
import { pendingReviewsSchema } from "@/lib/review-inbox";
import {
  leftPostsRead,
  parseNoticeList,
  withLeftPosts,
  type AssignmentNotice,
  type LeftPost,
  type NoticeKind,
} from "@/lib/notifications/model";
import { assignableOnly, coverScope } from "@/lib/staffing/assignable-only";
import { loadStepDowns } from "@/lib/live/step-downs";
import { loadNavContext } from "@/lib/nav-context";
import { permissionAsker } from "@/lib/permission-rpc";
import { noteList, type TeamNote } from "@/lib/team-notes";

/** What every Bandeja part receives: the approved session of the page. */
export type BandejaAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;
/** The parts of `searchParams` that carry a message after an action. */
export type BandejaQuery = { ok?: string; error?: string };

/**
 * Where each kind of notice belongs in the Bandeja:
 * - `responder`: it asks for something that «Responder» builds from the real
 *   state. Leer shows it only once the matter is no longer open.
 * - `nota`: Leer shows the note itself instead of the notice.
 * - `lectura`: it only informs.
 * A Record, so a kind added to `noticeKind` does not compile until it is placed.
 */
export type NoticeRole = "responder" | "nota" | "lectura";
const R = "responder";
const N = "nota";
const L = "lectura";
export const NOTICE_ROLE: Record<NoticeKind, NoticeRole> = {
  assigned: R,
  removed: L,
  schedule_changed: R,
  meeting_cancelled: L,
  reminder_pending: R,
  planner_unavailable_response: R,
  planner_unavailability_conflict: R,
  planner_swap_request: R,
  planner_unsure_pending: R,
  swap_rejected: L,
  swap_approved: L,
  live_message: L,
  task_assigned: L,
  task_removed: L,
  task_reset: L,
  task_cancelled: L,
  task_reactivated: L,
  task_reminder: L,
  task_overdue: L,
  primary_function_changed: L,
  live_replacement_needed: R,
  rehearsal_team_withdrawn: L,
  live_replacement_proposed: R,
  live_replacement_accepted: L,
  task_needs_responsible: L,
  task_responsible_offer: L,
  task_responsible_declined: L,
  repertoire_shared: L,
  area_reset: L,
  material_new: L,
  request_received: R,
  request_answered: L,
  review_pending: R,
  review_returned: R,
  review_published: L,
  note_received: N,
  note_reply: N,
  meeting_closed: L,
  live_interrupted: L,
  live_resumed: L,
  invitation_accepted: L,
  invitation_rejected: L,
  invitation_cancelled: L,
  invitation_activated: L,
  invitation_superseded: L,
  access_reduced: L,
  responsible_proposed: R,
  responsible_accepted: L,
  responsible_declined: L,
  team_manager_changed: L,
  faculties_summary: L,
  program_teams_managed: L,
  member_removed: L,
  replacement_needed: L,
  suspension_review: L,
  team_lead_suspended: L,
  account_review_requested: R,
  team_person_requested: R,
  team_person_accepted: L,
  team_person_rejected: L,
  team_person_expired: L,
  team_person_void: L,
  feedback_mention: L,
  meeting_observation: L,
  lyrics_updated: L,
  lyrics_review_pending: L,
  team_ready: L,
  alabanza_habilitada: L,
  lyrics_missing_reminder: L,
  availability_asked: R,
  availability_answered: L,
  team_published: L,
  team_pending: L,
  team_cancelled: L,
  team_left_posts: L,
  rehearsal_accepted: L,
  rehearsal_declined: L,
  join_request_accepted: L,
  join_request_declined: L,
  live_replacement_declined: L,
  task_responsible_accepted: L,
  task_responsible_withdrawn: L,
  task_proposal_accepted: L,
  task_proposal_declined: L,
};

/**
 * What is still open, read from the real state. A set that is missing could
 * not be read (or was not needed): its notices are not known to be open, so
 * they stay visible rather than vanish.
 */
export type OpenMatters = {
  /** Meetings that were cancelled, finished or already happened. */
  closedMeetings: Set<string>;
  /** Own assignments still waiting for a firm answer. */
  waitingAssignments?: Set<string>;
  /** Declined posts nobody took over that this person solves in Responder. */
  unstaffed?: Set<string>;
  /** Assignments with a swap request pending. */
  pendingSwaps?: Set<string>;
  /** Dates somebody asked «¿Podés el…?» and are not answered. */
  askedDates?: Set<string>;
  /** Meetings with a request this person still has to answer. */
  requestMeetings?: Set<string>;
  /** Meetings with a draft waiting for this person's approval. */
  reviewMeetings?: Set<string>;
  /** Notices of accounts that asked to be reviewed and still wait. */
  accountReviews?: Set<string>;
};

function isOpen(n: AssignmentNotice, m: OpenMatters) {
  if (n.meeting_id && m.closedMeetings.has(n.meeting_id)) return false;
  const assignment = n.assignment_id;
  switch (n.kind) {
    case "assigned":
    case "schedule_changed":
    case "reminder_pending":
    case "planner_unsure_pending":
      return !!assignment && !!m.waitingAssignments?.has(assignment);
    case "planner_unavailable_response":
    case "planner_unavailability_conflict":
    case "live_replacement_needed":
      return !!assignment && !!m.unstaffed?.has(assignment);
    case "planner_swap_request":
      return !!assignment && !!m.pendingSwaps?.has(assignment);
    case "availability_asked":
      return !!m.askedDates?.has(n.payload_json.date);
    case "request_received":
      return !!n.meeting_id && !!m.requestMeetings?.has(n.meeting_id);
    case "review_pending":
      return !!n.meeting_id && !!m.reviewMeetings?.has(n.meeting_id);
    case "account_review_requested":
      return !!m.accountReviews?.has(n.id);
    default:
      // Matters with no cheap reading of their state stay as reading.
      return false;
  }
}

/** Whether Leer lists this notice: reading, or a matter that is not open. */
export function showInLeer(n: AssignmentNotice, open: OpenMatters) {
  const role = NOTICE_ROLE[n.kind];
  return role === "lectura" || (role === "responder" && !isOpen(n, open));
}

type LeerNotice = {
  notice: AssignmentNotice;
  /** The meeting was cancelled: the notice only informs. */
  cancelled: boolean;
  /** The meeting already happened or was finished. */
  past: boolean;
  /** «Dejó el equipo»: meetings of its posts that no longer need anybody. */
  closed?: Record<string, "cancelled" | "past">;
};
export type LeerData = {
  notices: LeerNotice[];
  /** Notes to read: from others, or mine with something new. Not archived. */
  notes: TeamNote[];
  archived: TeamNote[];
  /** Which part could not be read; the rest is still good. */
  failed: { notices: boolean; state: boolean; notes: boolean };
};

type Rows<T> = { data: T[] | null; error: unknown };
const idsOf = (
  rows: AssignmentNotice[],
  pick: (n: AssignmentNotice) => string | null,
) => [...new Set(rows.flatMap((n) => pick(n) ?? []))];

/** Notices (Avisos) and notes (Notas) as Leer shows them. */
export async function loadLeerData(
  client: SupabaseClient,
  orgId: string,
  userId: string,
): Promise<LeerData> {
  const [noticeRead, noteRead] = await Promise.all([
    client
      .from("assignment_notifications")
      .select(
        "id,kind,assignment_id,meeting_id,payload_json,created_at,read_at",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    client.rpc("list_team_notes", { p_org: orgId }),
  ]);
  const failed = { notices: false, state: false, notes: false };
  let all = noticeRead.error ? [] : parseNoticeList(noticeRead.data);
  failed.notices = !!noticeRead.error;
  // The row of «dejó el equipo» names no meeting: its posts are asked each time,
  // so one the person may no longer read is not there. Without them, the notice
  // still says who left and how many posts.
  if (all.some((n) => n.kind === "team_left_posts")) {
    const read = await client.rpc("list_left_posts");
    const parsed = leftPostsRead.safeParse(read.data);
    if (read.error || !parsed.success) failed.state = true;
    all = withLeftPosts(all, parsed.success && !read.error ? parsed.data : []);
  }
  const parsedNotes = noteList.safeParse(noteRead.data);
  failed.notes = !!noteRead.error || !parsedNotes.success;
  // The database marks a note nobody opened as unread, its author included: one
  // the viewer sent and nobody answered has nothing new for them.
  const allNotes = (parsedNotes.success ? parsedNotes.data : []).map((n) =>
    n.mine && n.replyCount === 0 ? { ...n, unread: false } : n,
  );

  const asks = (kinds: NoticeKind[]) =>
    all.filter((n) => kinds.includes(n.kind));
  const assignmentIds = idsOf(
    asks([
      "assigned",
      "schedule_changed",
      "reminder_pending",
      "planner_unsure_pending",
      "planner_unavailable_response",
      "planner_unavailability_conflict",
      "live_replacement_needed",
    ]),
    (n) => n.assignment_id,
  );
  const swapIds = idsOf(asks(["planner_swap_request"]), (n) => n.assignment_id);
  const meetingIds = [
    ...new Set(
      all.flatMap((n) => [
        ...(n.meeting_id ? [n.meeting_id] : []),
        ...(n.payload_json.posts ?? []).map((post) => post.meetingId),
      ]),
    ),
  ];
  const reviewAsks = asks(["account_review_requested"]).filter(
    (n) => !n.payload_json.resolved,
  );
  const reviewUsers = idsOf(
    reviewAsks,
    (n) => n.payload_json.requested_by ?? null,
  );
  const wants = (kind: NoticeKind) => all.some((n) => n.kind === kind);
  const [
    assignments,
    meetings,
    swaps,
    availability,
    requests,
    reviews,
    suspended,
  ] = (await Promise.all([
    assignmentIds.length
      ? client
          .from("assignments")
          .select(
            "id,status,replaced_by_id,meeting_id,meeting_required_positions(team_id,priority)",
          )
          .in("id", assignmentIds)
      : null,
    meetingIds.length
      ? client
          .from("meetings")
          .select("id,status,date,parent_meeting_id")
          .in("id", meetingIds)
      : null,
    swapIds.length
      ? client
          .from("swap_requests")
          .select("assignment_id")
          .eq("status", "pending")
          .in("assignment_id", swapIds)
      : null,
    wants("availability_asked")
      ? client.rpc("list_my_availability_requests")
      : null,
    wants("request_received") ? client.rpc("list_requests") : null,
    wants("review_pending")
      ? client.rpc("list_pending_reviews", { p_org: orgId })
      : null,
    reviewUsers.length
      ? client
          .from("memberships")
          .select("user_id")
          .eq("org_id", orgId)
          .eq("status", "suspended")
          .in("user_id", reviewUsers)
      : null,
  ])) as (Rows<Record<string, unknown>> | null)[];

  const open: OpenMatters = { closedMeetings: new Set() };
  const unreadable = () => {
    failed.state = true;
  };
  if (assignments) {
    if (assignments.error) unreadable();
    else {
      const rows = (assignments.data ?? []) as {
        id: string;
        status: string;
        replaced_by_id: string | null;
        meeting_id: string;
        meeting_required_positions: {
          team_id: string;
          priority: string;
        } | null;
      }[];
      open.waitingAssignments = new Set(
        rows
          .filter((r) => r.status === "pending" || r.status === "unsure")
          .map((r) => r.id),
      );
      // Responder lists declined, required posts of the teams this person covers
      // in a main meeting. Any other «No puedo» (an activity, an optional post, a
      // parallel program, a team with its own Responsable) would show nowhere, so
      // its notice stays in Leer.
      const inResponder = new Set(
        ((meetings?.data ?? []) as Record<string, unknown>[])
          .filter((m) => !m.parent_meeting_id)
          .map((m) => m.id),
      );
      const declined = rows.filter(
        (r) =>
          r.status === "unavailable" &&
          !r.replaced_by_id &&
          inResponder.has(r.meeting_id) &&
          r.meeting_required_positions &&
          r.meeting_required_positions.priority !== "optional",
      );
      const scope = declined.length
        ? coverScope(
            await loadNavContext(
              client,
              orgId,
              userId,
              permissionAsker(client),
            ).catch(() => null),
          )
        : null;
      open.unstaffed = new Set(
        (
          await assignableOnly(
            (fn, args) => client.rpc(fn, args),
            declined.filter(
              (r) => !scope || scope.has(r.meeting_required_positions!.team_id),
            ),
            (r) => ({
              meetingId: r.meeting_id,
              teamId: r.meeting_required_positions?.team_id ?? null,
            }),
          )
        ).map((r) => r.id),
      );
    }
  }
  // The card «no puede seguir» also covers optional posts and parallel programs.
  if (wants("live_replacement_needed")) {
    try {
      const steps = await loadStepDowns(
        (fn, args) => client.rpc(fn, args),
        orgId,
      );
      open.unstaffed = new Set([
        ...(open.unstaffed ?? []),
        ...steps.map((s) => s.assignmentId),
      ]);
    } catch {
      unreadable();
    }
  }
  const today = argentinaDate();
  const meetingRows = (meetings?.data ?? []) as {
    id: string;
    status: string;
    date: string;
  }[];
  if (meetings?.error) unreadable();
  const cancelledIds = new Set(
    meetingRows.filter((m) => m.status === "cancelled").map((m) => m.id),
  );
  const pastIds = new Set(
    meetingRows
      .filter((m) => m.status === "finished" || m.date < today)
      .map((m) => m.id),
  );
  open.closedMeetings = new Set([...cancelledIds, ...pastIds]);
  const closedOf = (posts: LeftPost[]) => {
    const closed: Record<string, "cancelled" | "past"> = {};
    for (const { meetingId } of posts)
      if (cancelledIds.has(meetingId)) closed[meetingId] = "cancelled";
      else if (pastIds.has(meetingId)) closed[meetingId] = "past";
    return closed;
  };
  if (swaps) {
    if (swaps.error) unreadable();
    else
      open.pendingSwaps = new Set(
        ((swaps.data ?? []) as { assignment_id: string }[]).map(
          (r) => r.assignment_id,
        ),
      );
  }
  if (availability) {
    const parsed = availabilityRequests.safeParse(availability.data);
    if (availability.error || !parsed.success) unreadable();
    else
      open.askedDates = new Set(
        parsed.data
          .filter((r) => r.answer === "pending" && !r.auto_absence)
          .map((r) => r.date),
      );
  }
  if (requests) {
    const parsed = requestList.safeParse(requests.data);
    if (requests.error || !parsed.success) unreadable();
    else
      open.requestMeetings = new Set(
        parsed.data
          .filter((r) => r.state === "pending" && asksMe(r))
          .map((r) => r.meetingId),
      );
  }
  if (reviews) {
    const parsed = pendingReviewsSchema.safeParse(reviews.data);
    if (reviews.error || !parsed.success) unreadable();
    else open.reviewMeetings = new Set(parsed.data.map((r) => r.meetingId));
  }
  if (suspended) {
    if (suspended.error) unreadable();
    else {
      const waiting = new Set((suspended.data ?? []).map((r) => r.user_id));
      open.accountReviews = new Set(
        reviewAsks
          .filter((n) => waiting.has(n.payload_json.requested_by))
          .map((n) => n.id),
      );
    }
  }

  return {
    notices: all
      .filter((n) => showInLeer(n, open))
      .map((notice) => ({
        notice,
        cancelled: !!notice.meeting_id && cancelledIds.has(notice.meeting_id),
        past:
          !!notice.meeting_id &&
          !cancelledIds.has(notice.meeting_id) &&
          pastIds.has(notice.meeting_id),
        ...(notice.payload_json.posts
          ? { closed: closedOf(notice.payload_json.posts) }
          : {}),
      })),
    notes: allNotes.filter((n) => !n.archived && (!n.mine || n.unread)),
    archived: allNotes.filter((n) => n.archived),
    failed,
  };
}

/**
 * Unread items that Leer would show: notices and notes. `null` when any
 * read fails; a number that could be wrong is never shown as zero.
 */
export function unreadCount(data: LeerData): number | null {
  if (data.failed.notices || data.failed.state || data.failed.notes)
    return null;
  return (
    data.notices.filter((n) => !n.notice.read_at).length +
    data.notes.filter((n) => n.unread).length
  );
}

/** The same number for whoever does not draw the list. */
export async function loadUnreadCount(
  client: SupabaseClient,
  orgId: string,
  userId: string,
): Promise<number | null> {
  return unreadCount(await loadLeerData(client, orgId, userId));
}

export const noticeOkMessages: Record<string, string> = {
  confirmed: "Confirmaste la asignación.",
  unavailable: "Listo, avisamos que no podés.",
  cambio: "Pedido enviado. Te avisamos cuando Coordinación lo resuelva.",
  aprobado: "Cambio aprobado. Ambas personas reciben su aviso.",
  rechazado: "Pedido rechazado. Quien lo pidió recibe un aviso.",
  cancelado: "Cancelaste el pedido de cambio.",
  leidos: "Marcaste todos los avisos como leídos.",
};

export const noticeErrorMessages: Record<string, string> = {
  "lectura-parcial": "Respuesta guardada.",
  lectura:
    "No se pudieron marcar los avisos como leídos. Podés volver a intentar.",
  motivo: "El motivo puede tener hasta 300 caracteres.",
  datos: "No se pudo leer ese aviso.",
  vigente:
    "Esa asignación ya no está vigente. Revisá el aviso más reciente de esa reunión.",
  conflicto:
    "La asignación cambió mientras respondías. Revisá el estado actual en la Bandeja.",
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  "cambio-pendiente":
    "Ya hay un pedido de cambio esperando para esa asignación.",
  resuelto: "Ese pedido de cambio ya fue resuelto o la asignación cambió.",
  disponibilidad:
    "Esa persona no puede ese día. Elegí otra o anotá el motivo en Personas.",
};
