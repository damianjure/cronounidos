import { notFound } from "next/navigation";
import { FlashToast } from "@/components/flash-toast";
import {
  EditorPermissionDeniedError,
  canEditMeetings,
  canPublish as loadCanPublish,
  loadReview,
  loadSnapshot,
  managesTemplates,
  MeetingNotFoundError,
  loadCatalog,
} from "@/lib/editor/server";
import { loadPositionsBoard } from "@/lib/staffing/board";
import type { PickerData } from "@/lib/staffing/responsible-list";
import { emptyCatalog } from "@/lib/editor/model";
import { loadRehearsalInfo } from "@/lib/rehearsal-meeting";
import { StatusLine } from "@/components/meeting/status-line";
import { staffing } from "@/lib/staffing/model";
import { loadMissing } from "@/lib/meeting-missing-read";
import { meetingPending } from "@/lib/staffing/pending";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { warm, warmTabs } from "@/components/meeting/warm-tabs";
import { readSeries } from "@/lib/meeting-facts";
import { loadMeetingNav } from "@/lib/meeting-nav";
import { ShareProgramLink } from "@/components/meeting/share-program-link";
import { meetingOrigin } from "@/lib/meeting-origin";
import {
  ProgramaTeamContent,
  loadTeamContentRows,
} from "@/components/meeting/programa-team-content";
import { EditorTour } from "@/components/tour/editor-tour";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { requireAccess } from "@/lib/auth";
import { LeftFreeNotice } from "@/components/editor/left-free-notice";
import {
  ParallelCreated,
  ParallelLive,
  ParallelPrograms,
} from "@/components/editor/parallel-programs";
import { loadParallel } from "@/lib/parallel";
import { argentinaDate } from "@/lib/schedule-list";
import { parseWorshipView } from "@/lib/worship/view";
import { WorshipViewProvider } from "@/lib/worship/context";
import { SetlistProvider } from "@/components/editor/setlist-context";
import { editorSetlist } from "@/lib/music/editor-setlist";
import { LiveChangesPanel } from "@/components/live/live-changes-panel";
import { liveChangeHistory, livePendingChanges } from "@/lib/live/model";
import { permissionRpc } from "@/lib/permission-rpc";
import { meetingVisible } from "@/lib/meeting-visible";
import { teamPostsView } from "@/lib/editor/team-posts";
import { slidesMarks as slidesMarksSchema } from "@/lib/music/repertoire";
import { LedDraft } from "@/components/meeting/led-draft";
import { Consultation } from "./ver/consultation";
import { readAll } from "@/lib/read-all";
import { loadLastSeconds } from "@/lib/editor/last-minutes";
import { preacherRows } from "@/lib/preacher";

export type EditorQuery = {
  block?: string;
  /** Programa principal del paralelo que se acaba de crear. */
  principal?: string;
  creada?: string;
  guardada?: string;
  ensayo?: string;
  volver?: string;
  /** La reunión de la que se copió esta, para decir qué quedó libre. */
  copiada?: string;
};

export async function EditorContent({
  id,
  query,
}: {
  id: string;
  query: EditorQuery;
}) {
  // Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
  // Responsable del equipo dueño abre el ensayo en la pantalla de la reunión,
  // con la etiqueta del equipo y el editor en modo simple.
  const volver = await meetingOrigin(id, query.volver);
  if (!(await canEditMeetings())) {
    // Drawn by the consult view and by the simple editor alike.
    warmTabs(id);
    // Una lectura fallida del ensayo no se disfraza de «no existe», pero tampoco
    // se convierte en una pantalla vacía: se resuelve como reunión no visible.
    const [rehearsal, visible] = await Promise.all([
      loadRehearsalInfo(id).catch(() => null),
      meetingVisible(id),
    ]);
    if (!rehearsal?.manages) {
      // Quien no edita llega al destino que le toca sin pasar por un
      // `notFound()`/`redirect()` tardío (~1,4 s y ~2,4 s con CPU ×4): la vista
      // de consulta en el lugar y, si la reunión no es visible para esa persona,
      // el borrador de solo lectura (Responsable de equipo) o «No encontramos».
      if (!visible) return <LedDraft id={id} volver={volver} />;
      return <Consultation id={id} query={{ volver: query.volver }} />;
    }
    let snapshot: Awaited<ReturnType<typeof loadSnapshot>>;
    let access: Awaited<ReturnType<typeof requireAccess>>;
    try {
      [snapshot, access] = await Promise.all([
        loadSnapshot(id),
        requireAccess(),
      ]);
    } catch (error) {
      if (
        error instanceof EditorPermissionDeniedError ||
        error instanceof MeetingNotFoundError
      )
        notFound();
      throw error;
    }
    return (
      <>
        <MeetingBack id={id} volver={volver} date={snapshot.metadata.date} />
        <p className="muted meeting-series">{rehearsal.label}</p>
        {query.creada === "1" && <FlashToast message="Ensayo creado" />}
        {query.ensayo === "invitaciones" && (
          <p className="notice error" role="alert">
            El ensayo se creó, pero no se pudieron invitar todos los equipos.
            Sumalos desde Personas.
          </p>
        )}
        <MeetingEditor
          simple
          tabs={
            <MeetingNav
              id={id}
              moment="preparar"
              sub="programa"
              volver={volver}
              share={false}
              draftTime={snapshot.metadata.startLocalTime}
            />
          }
          shareAction={<ShareProgramLink id={id} />}
          initial={snapshot}
          catalog={emptyCatalog}
          canCreatePerson={false}
          // Always true on purpose: the database lets the Responsable of the
          // team that owns the rehearsal publish it without the `publish`
          // permission (decision of 11/11/2026, migration
          // 20261216130000_responsable_edita_ensayo: publish_editor_snapshot
          // accepts `rehearsal_editor_allowed`). `loadCanPublish` would hide
          // a button that the database does allow.
          canPublish
          initialReview={null}
          userId={access.state === "approved" ? access.user.id : null}
        />
      </>
    );
  }
  // Solo para quien edita (sin gastar consultas en quien no entra): lo que
  // los hijos van a pedir sale ya, junto con las lecturas propias del editor.
  warmTabs(id);
  warm(loadTeamContentRows(id));
  let snapshot: Awaited<ReturnType<typeof loadSnapshot>>;
  let catalog: Awaited<ReturnType<typeof loadCatalog>>;
  let access: Awaited<ReturnType<typeof requireAccess>>;
  let canPublish: boolean;
  let review: Awaited<ReturnType<typeof loadReview>>;
  try {
    [snapshot, catalog, access, canPublish, review] = await Promise.all([
      loadSnapshot(id),
      loadCatalog(),
      requireAccess(),
      loadCanPublish(),
      loadReview(id),
    ]);
  } catch (error) {
    if (
      error instanceof EditorPermissionDeniedError ||
      error instanceof MeetingNotFoundError
    )
      notFound();
    throw error;
  }
  const approved = access.state === "approved" ? access : null;
  const day = snapshot.metadata.date;
  // De acá en adelante cada lectura depende solo de la sesión y de la reunión,
  // así que salen todas juntas. Una consulta de Supabase no sale hasta que
  // alguien la espera, y sale otra vez por cada espera: `Promise.resolve` la
  // dispara ahora y deja una sola respuesta para quien la comparta.
  //
  // «Qué falta» y la lista de responsables leen los mismos puestos: una vez.
  const staffingRead = approved
    ? Promise.resolve(
        approved.client.rpc("get_meeting_staffing", { p_meeting: id }),
      )
    : null;
  const [
    nav,
    away,
    canCreatePerson,
    parallelPart,
    live,
    series,
    worship,
    setlist,
    staffingResult,
    missing,
    leftFree,
    pickerData,
    preacherControls,
    slidesMarks,
    canSaveTemplate,
    lastSeconds,
    preachers,
  ] = await Promise.all([
    // «Compartir» after publishing: the same permission as the share page.
    loadMeetingNav(id),
    // Future marked days only; RLS limits rows to people this session can assign.
    approved
      ? readAll(
          () =>
            approved.client
              .from("person_unavailability")
              .select("person_id,starts_on,ends_on")
              .gte("ends_on", argentinaDate()),
          ["id"],
        )
      : { data: [], error: null },
    // «Crear persona» is offered only to who can already create people.
    approved
      ? permissionRpc(approved.client, "has_permission", {
          p_org: approved.orgId,
          p_permission: "assign",
          p_team: null,
        }).then((r) => r.data === true)
      : false,
    approved ? readParallel(approved, id) : null,
    approved ? readLive(approved, id) : null,
    approved ? readMeetingSeries(approved, id) : null,
    // Alabanza (S9, S10): la lectura acotada del día, una sola vez para toda la
    // tarjeta cerrada. Trae solo posición, título, si tiene letra, los enlaces y
    // las voces como ids; una lectura fallida deja la tarjeta como hoy.
    approved
      ? Promise.resolve(
          approved.client.rpc("get_worship_view", { p_meeting: id }),
        ).then((r) => parseWorshipView(r.data))
      : null,
    // The songs of each activity come from the Setlist, to read. A failed or
    // refused read leaves the ones the programme already had.
    approved
      ? Promise.all([
          approved.client.rpc("get_repertoire", { p_meeting: id }),
          approved.client.rpc("get_group_songs", { p_meeting: id }),
        ]).then(([list, groups]) => editorSetlist(id, list.data, groups.data))
      : null,
    staffingRead,
    // Boceto G: what is left, with its link, above the activities. A failed
    // read (of the posts or the tasks) gives null and the status line stays.
    approved ? loadMissing(approved, id, "reunion", staffingRead!) : null,
    // A failed read only drops the notice: the copy is already there.
    query.copiada && approved
      ? Promise.resolve(
          approved.client.rpc("copy_left_free", {
            p_source: query.copiada,
            p_target: id,
          }),
        ).then((r) => r.data)
      : null,
    // Who can, per team, for the responsibles list: the same reading as the
    // posts. A failed one leaves the plain list, which says so.
    approved
      ? loadPositionsBoard(approved, id, day, staffingRead!)
          .then(
            (board): PickerData | null =>
              board && { day, failed: false, teams: board.pickerTeams() },
          )
          .catch((): PickerData => ({ day, failed: true, teams: [] }))
      : null,
    // Who may see or hide the preacher's name; a failed read hides it.
    approved
      ? Promise.resolve(
          approved.client.rpc("preacher_controls", { p_org: approved.orgId }),
        ).then((r) => parsePreacherControls(r.data))
      : parsePreacherControls(null),
    // Who may pass the message slides to Multimedia gets the marked keys;
    // anyone else (or a failed read) gets null and the option is not offered.
    approved
      ? Promise.resolve(
          approved.client.rpc("list_message_slides_marks", { p_meeting: id }),
        ).then((r) => (r.error ? null : slidesMarksSchema.safeParse(r.data)))
      : null,
    managesTemplates().catch(() => false),
    // A new activity starts with the minutes its type had last time.
    approved ? loadLastSeconds(approved.client, approved.orgId, id, day) : null,
    // Who preaches each message, already without the names this person may not
    // see. A failed read only leaves out the line under the message.
    approved
      ? Promise.resolve(
          approved.client.rpc("message_preachers", { p_org: approved.orgId }),
        ).then((r) => preacherRows.safeParse(r.data).data)
      : null,
  ]);
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  const canShare =
    nav.kind === "loaded" &&
    nav.data.canShare &&
    nav.data.status !== "cancelled";
  // «Qué falta»: the coverage line under the title. It answers only to who the
  // database lets read the staffing; a failed or forbidden read hides it.
  const staffingView =
    staffingResult && !staffingResult.error
      ? staffing.safeParse(staffingResult.data)
      : null;
  const pending = staffingView?.success
    ? meetingPending(staffingView.data, id, volver)
    : null;
  const parallel = parallelPart?.parallel ?? null;
  const child = parallel?.kind === "child" ? parallel : null;
  const canAddParallel = parallelPart?.canAdd ?? false;
  const publicAgenda = parallelPart?.publicAgenda ?? null;
  const liveStatus = live?.status ?? null;
  const liveChanges = live?.changes ?? null;
  return (
    <>
      <WorshipViewProvider value={worship}>
        <SetlistProvider value={setlist}>
          <EditorTour justCreated={!!query.creada} />
          <MeetingEditor
            backLink={
              <MeetingBack
                id={id}
                volver={volver}
                date={snapshot.metadata.date}
                parent={child?.parent}
              />
            }
            series={series}
            live={liveStatus === "running"}
            headerNotes={
              <>
                {query.creada === "1" && (
                  <FlashToast message="Borrador creado" duration={3000} />
                )}
                <LeftFreeNotice data={leftFree} />
                {query.principal && (
                  <ParallelCreated parentId={query.principal} />
                )}
                {query.guardada === "plantilla" && (
                  <FlashToast message="Plantilla guardada" />
                )}
                {query.guardada === "error" && (
                  <p className="notice error" role="alert">
                    No se guardó la plantilla. Recargá y reintentá.
                  </p>
                )}
                {query.ensayo === "invitaciones" && (
                  <p className="notice error" role="alert">
                    El ensayo se creó, pero no se pudieron invitar todos los
                    equipos. Sumalos desde Personas.
                  </p>
                )}
              </>
            }
            tabs={
              <MeetingNav
                id={id}
                moment="preparar"
                sub="programa"
                volver={volver}
                share={false}
                draftTime={snapshot.metadata.startLocalTime}
              />
            }
            shareAction={<ShareProgramLink id={id} />}
            liveAction={
              child?.live && (
                <ParallelLive
                  id={id}
                  live={child.live}
                  today={day === argentinaDate()}
                />
              )
            }
            // Once it started the database refuses it: it is closed from the live.
            cancellable={
              child && (!child.live || child.live.status === "ready")
                ? { past: day < argentinaDate() }
                : null
            }
            statusLine={pending ? <StatusLine pending={pending} /> : null}
            missing={missing}
            initial={snapshot}
            catalog={{
              ...catalog,
              blockTypes: catalog.blockTypes.map((type) => ({
                ...type,
                lastSeconds: lastSeconds?.get(type.id),
              })),
              messages: catalog.messages.map((message) => ({
                ...message,
                preacher: preachers?.find((p) => p.messageId === message.id),
              })),
            }}
            initialBlock={query.block}
            unavailability={away.data ?? []}
            pickerData={pickerData}
            preacher={preacherControls}
            slidesShare={
              slidesMarks?.success && slidesMarks.data
                ? { meetingId: id, marked: slidesMarks.data }
                : null
            }
            teamPosts={Object.fromEntries(
              teamPostsView(staffingView?.success ? staffingView.data : null),
            )}
            canCreatePerson={canCreatePerson}
            canPublish={canPublish}
            canSaveTemplate={canSaveTemplate}
            canShare={canShare}
            initialReview={review}
            publicAgenda={publicAgenda}
            userId={access.state === "approved" ? access.user.id : null}
          />
        </SetlistProvider>
      </WorshipViewProvider>
      {liveStatus && liveChanges && (
        <LiveChangesPanel
          meetingId={id}
          liveStatus={liveStatus}
          canSend
          initial={liveChanges.pending}
          history={liveChanges.history}
          timezone={snapshot.metadata.timezone}
        />
      )}
      <ProgramaTeamContent id={id} volver={volver} />
      {/* Secondary block: the title and activities come first (V2 E13 · S7). */}
      {parallel?.kind === "main" && (
        <ParallelPrograms
          parentId={id}
          data={parallel}
          canAdd={canAddParallel}
        />
      )}
    </>
  );
}

function parsePreacherControls(data: unknown) {
  const value = (data ?? {}) as { canSee?: unknown; canHide?: unknown };
  return { canSee: value.canSee === true, canHide: value.canHide === true };
}

type Approved = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

/**
 * The parallel programs of a main meeting, or the main meeting of one. The
 * permission and the public agenda go out with it and are used only for a main
 * program. The agenda link follows what an anonymous reader would actually get:
 * a finished or cancelled meeting has none. Parallel programs never do.
 */
async function readParallel(access: Approved, id: string) {
  const [parallel, plan, agenda] = await Promise.all([
    loadParallel(access, id),
    permissionRpc(access.client, "has_permission", {
      p_org: access.orgId,
      p_permission: "plan",
      p_team: null,
    }),
    access.client.rpc("public_agenda", { p_meeting: id }),
  ]);
  const isMain = parallel?.kind === "main";
  return {
    parallel,
    canAdd: isMain && plan.data === true,
    publicAgenda: isMain
      ? Array.isArray(agenda.data) && agenda.data.length > 0
      : null,
  };
}

/** E15 T7: once the meeting is live, who leads it can send changes to the live. */
async function readLive(access: Approved, id: string) {
  const row = await access.client
    .from("meeting_live_state")
    .select("status")
    .eq("meeting_id", id)
    .maybeSingle();
  const status =
    row.data?.status === "running" || row.data?.status === "interrupted"
      ? (row.data.status as "running" | "interrupted")
      : null;
  if (!status) return null;
  // The history answers only to who can lead the live: that is who may send.
  const [history, pending] = await Promise.all([
    access.client.rpc("get_live_change_history", { p_meeting: id }),
    access.client.rpc("get_live_pending_changes", { p_meeting: id }),
  ]);
  const parsedHistory = history.error
    ? null
    : liveChangeHistory.safeParse(history.data);
  if (!parsedHistory?.success) return { status, changes: null };
  const parsedPending = pending.error
    ? null
    : livePendingChanges.safeParse(pending.data);
  return {
    status,
    changes: {
      pending: parsedPending?.success ? parsedPending.data : { pending: false },
      history: parsedHistory.data,
    },
  };
}

/** The row of the meeting says which series it is in; the title is another read. */
async function readMeetingSeries(access: Approved, id: string) {
  const row = await access.client
    .from("meetings")
    .select("series_id,series_number")
    .eq("id", id)
    .maybeSingle();
  return readSeries(
    access.client,
    row.data?.series_id,
    row.data?.series_number ?? null,
  );
}
