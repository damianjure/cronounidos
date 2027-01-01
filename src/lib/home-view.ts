import "server-only";
import { z } from "zod";
import type { ApprovedAccess } from "@/lib/action-guards";
import { isDbError } from "@/lib/db-errors";
import type { Chip } from "@/lib/status-chip";
import { answerChip, dueChip } from "@/lib/status-chip";
import { weekdayDateLabel } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";
import { IN_FIRST_MEETING } from "@/lib/onboarding";
import { loadFirstMeeting } from "@/lib/first-meeting-read";
import { ahoraKind, bandejaRow, forYou, staffRows } from "@/lib/home-groups";
import { SUMMARY_ROWS } from "@/lib/list-cuts";
import { bandejaList } from "@/lib/bandeja";
import { shortDayLabel } from "@/lib/home-emphasis";
import { vacancySooner } from "@/lib/home-team";
import {
  participationMeetings,
  upcomingDates,
  type ParticipationMeeting,
} from "@/lib/home-participation";
import { menuRoles } from "@/lib/nav";
import { showWelcome, welcomeLine } from "@/lib/welcome";
import { requestsIn } from "@/lib/entre-equipos";
import { requestList } from "@/lib/music/repertoire";
import { contenidoLinks, loadMeetingContents } from "@/lib/meeting-nav";
import { myOpenTasksSchema } from "@/lib/area-prep";
import {
  areasReady,
  meetingAreas,
  withTeamMarks,
  nextPendingArea,
} from "@/lib/home-admin";
import { loadOwnRows } from "@/lib/own-answer";
import { loadDateChange, loadHomeTurn } from "@/lib/home-turn";
import {
  availabilityRequests,
  pendingByTeam,
} from "@/lib/availability/requests";
import type { HomeData } from "@/lib/home-load";
/** Where a pending assignment is answered (the same link in every list). */
const answerPath = (meetingId: string) =>
  `/bandeja?tab=responder&meeting=${meetingId}`;

/** What Inicio shows with what it read, and the reads that depend on it. */
export async function buildHome(
  access: ApprovedAccess,
  data: HomeData,
  query: { respondido?: string } | undefined,
  showingAll: boolean,
) {
  const {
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
    assignmentsFailed,
    upcomingFailed,
    permissionsFailed,
    canEdit,
    canAdmin,
    today,
    nextMeeting,
    seesAreas,
    nextCard,
    staffing,
    openPosts,
    overview,
    teamMarks,
    takingPart,
    dismissed,
    published,
    steps,
    summary,
    missingRead,
    firstEntry,
  } = data;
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
        takingPart?.[0] ?? null,
        takingPart?.[1] ?? null,
      )
    : null;
  const areas = seesAreas && involved ? involved : [];
  const pendingAreas = areas.filter((a) => a.state === "pending").length;
  const totalAreas = areasReady(areas).total;
  const firstPending = nextPendingArea(areas);
  // The card button. One team: straight to the work. Several: the meeting's
  // «Personas», where every team has its state and its posts.
  const pendingTeamsHref =
    pendingAreas > 1 && nextMeeting
      ? `/cronograma/${nextMeeting.id}/personas`
      : firstPending && nextMeeting
        ? `/mi-area?area=${firstPending.teamId}&meeting=${nextMeeting.id}`
        : undefined;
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
    /** A critical post: the row says «Crítico» like the rest of the app. */
    critical?: boolean;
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
  const askedRows = availabilityRequests.safeParse(asked.data);
  // One question per team asking, with each of its days (not one per day).
  const asks =
    !askedFailed && askedRows.success ? pendingByTeam(askedRows.data) : [];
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
    askedFailed && {
      tag: "Disponibilidad",
      label: "No pudimos leer tus consultas de disponibilidad",
      action: "Ver",
      description: "Ver tus consultas de disponibilidad",
      href: "/bandeja?tab=responder",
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
  const { count: invitationCount } = invitations;
  const requestsFailed = !showingAll && (!requestsRead || !!requestsRead.error);
  // Same authenticated list and «Me piden» filter as Pedidos: only the caller's
  // visible pending rows that the RPC says they can answer.
  const parsedRequests = requestList.safeParse(requestsRead?.data);
  const pendingRequests =
    !requestsFailed && parsedRequests.success
      ? // The Bandeja's list already leaves out those of a cancelled meeting.
        (bandejaLoad?.requests ?? requestsIn(parsedRequests.data, "me-piden"))
      : [];
  // Without the roles read there is no telling which menu to explain.
  const welcomeRole = roles ? menuRoles(roles)[0] : null;
  const welcomeOffer =
    firstEntry && showWelcome(firstEntry) ? welcomeLine(firstEntry) : null;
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
  const countRow = bandejaRow(bandejaPending);
  const forYouAll: TodoEntry[] = [
    ...(countRow ? [countRow] : []),
    // The posts to cover, each with its meeting's day. A task has its own due
    // date, so there the day says whose it is.
    ...(missing ?? []).map((item) => ({
      tag: `${item.detail} · ${item.task ? "reunión del " : ""}${weekdayDateLabel(nextMeeting!.date)}`,
      label: item.title,
      action: "Ver",
      description: `Ver ${item.title}`,
      href: item.href,
      critical: item.critical,
    })),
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
        label: `${t.title}${t.dueDate ? ` · vence ${weekdayDateLabel(t.dueDate)}` : ""}`,
        tag: `Tarea · ${t.meetingTitle} · ${weekdayDateLabel(t.meetingDate)}`,
        action: "Ver",
        description: `Ver la tarea ${t.title}`,
        href: `/mi-area?area=${t.teamId}&meeting=${t.meetingId}`,
        ...(t.overdue ? { chip: dueChip(true) } : {}),
      })),
  ];
  const readFailed = assignmentsFailed || upcomingFailed || requestsFailed;
  const ahora = ahoraKind({
    live: !!nextCard?.live,
    responses: invitationCount + pendingRequests.length,
    showsAssignment: !!stepAssignment,
    preparing,
    canEdit,
    permissionsFailed,
    forYouTotal: forYouAll.length,
    openPosts: openPosts.length > 0,
    teamStaffing: !!staffing && !seesAreas,
    teamSooner: vacancySooner(
      staffing,
      data.staffingMeeting?.date,
      openPosts[0]?.date,
    ),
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
      ? await loadFirstMeeting(
          access.client,
          access.orgId,
          today,
          published,
        ).catch(() => null)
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
  // What else the person has that same day: the card is the day (owner,
  // 28/12/2026), so «Tus fechas» does not repeat it.
  const sameDay = emphasized
    ? ownMeetings.filter(
        (meeting) =>
          meeting.id !== emphasized.id && meeting.date === emphasized.date,
      )
    : [];
  const inCard = new Set(sameDay.map((meeting) => meeting.id));
  const listedAssignments = upcomingDates(
    ownMeetings.filter((meeting) => !inCard.has(meeting.id)),
    emphasized?.id,
    SUMMARY_ROWS,
  );
  // An assignment that «Tus fechas» already lists with its state and the same
  // way to answer it is not repeated here (tanda 7: one meeting, one place).
  const listedAnswerHrefs = new Set(
    [...listedAssignments, ...sameDay].map((meeting) => answerPath(meeting.id)),
  );
  // The first question to answer goes inside «Para hacer» (a date of a meeting,
  // else a team asking about its days); it and the meeting «Ahora» asks to
  // answer are part of the Bandeja's number, so the row counts only the rest.
  const askCard = dateAsks[0] ?? asks[0] ?? null;
  const shownAbove = (emphasized?.pending ? 1 : 0) + (askCard ? 1 : 0);
  const restRow =
    shownAbove > 0 ? bandejaRow(bandejaPending, shownAbove) : countRow;
  const forYouList = forYou(
    forYouAll
      .flatMap((entry) =>
        entry !== countRow ? [entry] : restRow ? [restRow] : [],
      )
      .filter(
        (entry) =>
          entry.href !== shownAssignmentHref &&
          !(entry.tag === "Asignación" && listedAnswerHrefs.has(entry.href)),
      ),
  );
  // The meetings where this person has no post: «Tus fechas» lists them when
  // they have no dates of their own to show.
  const ownShown = new Set([
    ...listedAssignments.map((meeting) => meeting.id),
    ...(emphasized ? [emphasized.id, ...inCard] : []),
  ]);
  const nearby = foldedMeetings.filter((meeting) => !ownShown.has(meeting.id));
  // The example is for a church that has no meeting yet (owner, 17/12/2026).
  const hasMeetings = !!nextMeeting || ownMeetings.length > 0;
  const quiet = nothingPending && foldedMeetings.length === 0;
  const showSetup = foldSteps.length > 0;
  // «Días que puedo servir» is for whoever serves: with a post or in a team.
  const serves = ownMeetings.length > 0 || !!roles?.areas.length;
  const showDates =
    listedAssignments.length > 0 ||
    serves ||
    (!quiet && (upcomingFailed || nearby.length > 0));
  // Coordinación and Admin read one list that adds up to the Bandeja's number.
  // With a failed read there is no number, so the page stays as for everybody.
  const staff = (canEdit || canAdmin) && bandejaPending !== null;
  const waitingItems = staff && bandejaLoad ? bandejaList(bandejaLoad) : [];
  // Invitations keep their inline answers, inside «Para hacer».
  const invitationCard = staff && ahora === "respond" && invitationCount > 0;
  const askCovers = dateAsks[0] ? 1 : (asks[0]?.days.length ?? 0);
  const covered = staff
    ? askCovers +
      (invitationCard
        ? waitingItems.filter((i) =>
            ["invitacion", "ensayo", "responsable"].includes(i.kind),
          ).length
        : 0)
    : 0;
  const rows = staffRows({
    items: waitingItems,
    covered,
    requests: pendingRequests,
    turnPost: (id) => ownMeetings.find((meeting) => meeting.id === id)?.post,
    day: shortDayLabel,
  });
  // What the Bandeja does not count stays apart, outside the number.
  const extras = forYouAll.filter(
    (entry) => entry !== countRow && entry.tag !== "Asignación",
  );
  // The requests and invitations are rows here, not an «Ahora» card.
  const ahoraShown =
    !!((ahora && !(staff && ahora === "respond")) || answeredNext) ||
    !!firstRun;
  // The meeting whose programme the «Ahora» card draws on a computer.
  const cardMeetingId = firstRun
    ? null
    : (emphasized?.id ??
      (nextInAhora
        ? nextMeeting?.id
        : ahora === "team"
          ? data.staffingMeeting?.id
          : ahora === "open-posts"
            ? openPosts[0]?.meetingId
            : null) ??
      null);
  return {
    ...data,
    cardMeetingId,
    setup,
    ownMeetings,
    answered,
    areas,
    pendingTeamsHref,
    asks,
    forYouAll,
    ahora,
    firstRun,
    foldSteps,
    nextInAhora,
    foldedMeetings,
    answeredNext,
    emphasized,
    sameDay,
    turn,
    movedFrom,
    emphasisLinks,
    listedAssignments,
    askCard,
    forYouList,
    nearby,
    hasMeetings,
    showSetup,
    serves,
    showDates,
    staff,
    waitingItems,
    invitationCard,
    rows,
    extras,
    ahoraShown,
    welcomeRole,
    welcomeOffer,
    pendingRequests,
    requestsFailed,
  };
}

export type HomeView = Awaited<ReturnType<typeof buildHome>>;
