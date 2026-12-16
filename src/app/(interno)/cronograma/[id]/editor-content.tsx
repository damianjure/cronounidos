import { notFound } from "next/navigation";
import { FlashToast } from "@/components/flash-toast";
import {
  EditorPermissionDeniedError,
  canEditMeetings,
  canPublish as loadCanPublish,
  loadReview,
  loadSnapshot,
  MeetingNotFoundError,
  loadCatalog,
} from "@/lib/editor/server";
import { loadPositionsBoard } from "@/lib/staffing/board";
import type { PickerData } from "@/lib/staffing/responsible-list";
import { emptyCatalog } from "@/lib/editor/model";
import { loadRehearsalInfo } from "@/lib/rehearsal-meeting";
import { StatusLine } from "@/components/meeting/status-line";
import { staffing } from "@/lib/staffing/model";
import { MissingCard } from "@/components/meeting/missing-rows";
import { loadMissing } from "@/lib/meeting-missing-read";
import { meetingPending } from "@/lib/staffing/pending";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { loadMeetingNav } from "@/lib/meeting-nav";
import { ShareProgramLink } from "@/components/meeting/share-program-link";
import { meetingOrigin } from "@/lib/meeting-origin";
import { ProgramaTeamContent } from "@/components/meeting/programa-team-content";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { requireAccess } from "@/lib/auth";
import { LeftFreeNotice } from "@/components/editor/left-free-notice";
import {
  ParallelCreated,
  ParallelPrograms,
  type ParallelData,
} from "@/components/editor/parallel-programs";
import { argentinaDate } from "@/lib/schedule-list";
import { parseWorshipView } from "@/lib/worship/view";
import { WorshipViewProvider } from "@/lib/worship/context";
import { LiveChangesPanel } from "@/components/live/live-changes-panel";
import { liveChangeHistory, livePendingChanges } from "@/lib/live/model";
import { permissionRpc } from "@/lib/permission-rpc";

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
    // Una lectura fallida del ensayo no se disfraza de «no existe», pero tampoco
    // se convierte en una pantalla vacía: se resuelve como reunión no visible.
    const rehearsal = await loadRehearsalInfo(id).catch(() => null);
    if (!rehearsal?.manages) notFound();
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
  // «Compartir» after publishing: the same permission as the share page.
  const nav = await loadMeetingNav(id);
  const canShare =
    nav.kind === "loaded" &&
    nav.data.canShare &&
    nav.data.status !== "cancelled";
  // «Qué falta»: the coverage line under the title. It answers only to who the
  // database lets read the staffing; a failed or forbidden read hides it.
  const staffingRead =
    access.state === "approved"
      ? access.client.rpc("get_meeting_staffing", { p_meeting: id })
      : null;
  // Future marked days only; RLS limits rows to people this session can assign.
  const away =
    access.state === "approved"
      ? await access.client
          .from("person_unavailability")
          .select("person_id,starts_on,ends_on")
          .gte("ends_on", argentinaDate())
      : { data: [], error: null };
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  // «Crear persona» is offered only to who can already create people.
  const canCreatePerson =
    access.state === "approved" &&
    (
      await permissionRpc(access.client, "has_permission", {
        p_org: access.orgId,
        p_permission: "assign",
        p_team: null,
      })
    ).data === true;
  // Only a main program has parallel programs; a child answers Forbidden.
  const parallel =
    access.state === "approved"
      ? await access.client.rpc("parallel_programs", { p_parent: id })
      : null;
  const isMain =
    !!parallel &&
    !parallel.error &&
    Array.isArray((parallel.data as ParallelData | null)?.programs);
  const canAddParallel =
    isMain &&
    access.state === "approved" &&
    (
      await permissionRpc(access.client, "has_permission", {
        p_org: access.orgId,
        p_permission: "plan",
        p_team: null,
      })
    ).data === true;
  // The public agenda link follows what an anonymous reader would actually get:
  // a finished or cancelled meeting has none. Parallel programs never do.
  const agenda =
    isMain && access.state === "approved"
      ? await access.client.rpc("public_agenda", { p_meeting: id })
      : null;
  const publicAgenda = agenda
    ? Array.isArray(agenda.data) && agenda.data.length > 0
    : null;
  // E15 T7: once the meeting is live, who leads it can send changes to the live.
  const liveRow =
    access.state === "approved"
      ? await access.client
          .from("meeting_live_state")
          .select("status")
          .eq("meeting_id", id)
          .maybeSingle()
      : null;
  const liveStatus =
    liveRow?.data?.status === "running" ||
    liveRow?.data?.status === "interrupted"
      ? liveRow.data.status
      : null;
  let liveChanges: {
    pending: ReturnType<typeof livePendingChanges.parse>;
    history: ReturnType<typeof liveChangeHistory.parse>;
  } | null = null;
  if (liveStatus && access.state === "approved") {
    // The history answers only to who can lead the live: that is who may send.
    const history = await access.client.rpc("get_live_change_history", {
      p_meeting: id,
    });
    const parsedHistory = history.error
      ? null
      : liveChangeHistory.safeParse(history.data);
    if (parsedHistory?.success) {
      const pending = await access.client.rpc("get_live_pending_changes", {
        p_meeting: id,
      });
      const parsedPending = pending.error
        ? null
        : livePendingChanges.safeParse(pending.data);
      liveChanges = {
        pending: parsedPending?.success
          ? parsedPending.data
          : { pending: false },
        history: parsedHistory.data,
      };
    }
  }
  // E19 T8: name and number of the series, together, in the internal view
  // only (the public agenda shows neither: P13). A failed read just hides it.
  const seriesRow =
    access.state === "approved"
      ? await access.client
          .from("meetings")
          .select("series_id,series_number")
          .eq("id", id)
          .maybeSingle()
      : null;
  const seriesTitle =
    access.state === "approved" && seriesRow?.data?.series_id
      ? (
          await access.client
            .from("series")
            .select("title")
            .eq("id", seriesRow?.data?.series_id)
            .maybeSingle()
        ).data?.title
      : null;
  // Alabanza (S9, S10): la lectura acotada del día, una sola vez para toda la
  // tarjeta cerrada. Trae solo posición, título, si tiene letra, los enlaces y
  // las voces como ids; una lectura fallida deja la tarjeta como hoy.
  const worship =
    access.state === "approved"
      ? parseWorshipView(
          (await access.client.rpc("get_worship_view", { p_meeting: id })).data,
        )
      : null;
  const staffingResult = staffingRead ? await staffingRead : null;
  const staffingView =
    staffingResult && !staffingResult.error
      ? staffing.safeParse(staffingResult.data)
      : null;
  const pending = staffingView?.success
    ? meetingPending(staffingView.data, id, volver)
    : null;
  // Boceto G: what is left, with its link, above the activities. With nothing
  // missing (or a failed read) the status line stays as it was.
  const missing =
    staffingView?.success && access.state === "approved"
      ? await loadMissing(access, id, "reunion")
      : null;
  // A failed read only drops the notice: the copy is already there.
  const leftFree =
    query.copiada && access.state === "approved" && access.client
      ? (
          await access.client.rpc("copy_left_free", {
            p_source: query.copiada,
            p_target: id,
          })
        ).data
      : null;
  // Who can, per team, for the responsibles list: the same reading as the
  // posts. A failed one leaves the plain list, which says so.
  const day = snapshot.metadata.date;
  let pickerData: PickerData | null = null;
  if (access.state === "approved") {
    try {
      const board = await loadPositionsBoard(access, id, day);
      if (board)
        pickerData = { day, failed: false, teams: board.pickerTeams() };
    } catch {
      pickerData = { day, failed: true, teams: [] };
    }
  }
  return (
    <>
      <MeetingBack id={id} volver={volver} date={snapshot.metadata.date} />
      {seriesTitle && (
        <p className="muted meeting-series">
          Serie: {seriesTitle}
          {seriesRow?.data?.series_number
            ? ` · N.º ${seriesRow?.data?.series_number}`
            : ""}
        </p>
      )}
      {query.creada === "1" && (
        <FlashToast message="Borrador creado" duration={3000} />
      )}
      <LeftFreeNotice data={leftFree} />
      {query.principal && <ParallelCreated parentId={query.principal} />}
      {query.guardada === "plantilla" && (
        <FlashToast message="Plantilla guardada" />
      )}
      {query.guardada === "error" && (
        <p className="notice error" role="alert">
          No se guardó la plantilla. Recargá y probá de nuevo.
        </p>
      )}
      {query.ensayo === "invitaciones" && (
        <p className="notice error" role="alert">
          El ensayo se creó, pero no se pudieron invitar todos los equipos.
          Sumalos desde Personas.
        </p>
      )}
      <WorshipViewProvider value={worship}>
        <MeetingEditor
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
          statusLine={
            missing?.length ? (
              <MissingCard items={missing} />
            ) : pending ? (
              <StatusLine pending={pending} />
            ) : null
          }
          initial={snapshot}
          catalog={catalog}
          initialBlock={query.block}
          unavailability={away.data ?? []}
          pickerData={pickerData}
          canCreatePerson={canCreatePerson}
          canPublish={canPublish}
          canShare={canShare}
          initialReview={review}
          publicAgenda={publicAgenda}
          userId={access.state === "approved" ? access.user.id : null}
        />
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
      {isMain && (
        <ParallelPrograms
          parentId={id}
          data={parallel.data as ParallelData}
          canAdd={canAddParallel}
        />
      )}
    </>
  );
}
