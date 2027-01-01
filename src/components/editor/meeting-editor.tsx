"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { DuplicateSheet } from "./duplicate-sheet";
import { useWorshipView } from "@/lib/worship/context";
import { worshipForBlock } from "@/lib/worship/view";
import type { TeamPosts } from "@/lib/editor/team-posts";
import type { DetailTab } from "./detail-panel";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import type { PickerData } from "@/lib/staffing/responsible-list";
import { unavailableOn } from "@/lib/availability/model";
import type { Preacher } from "./new-message";
import {
  plannedTimes,
  type Catalog,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { useLocalCopy } from "./use-local-copy";
import {
  useEditorPersistence,
  useSilentAutosave,
} from "./use-editor-persistence";
import { useBlockReorder } from "./use-block-reorder";
import { BlockDetailSheet } from "./block-detail-sheet";
import { useCatalogAdditions } from "./use-catalog-additions";
import { useEditSheet } from "./use-edit-sheet";
import { usePublishFlow } from "./use-publish-flow";
import { useDuplicateMeeting } from "./use-duplicate-meeting";
import { CancelMeetingForm } from "./cancel-meeting-form";
import { EditorMetadata } from "./editor-metadata";
import { useBlockActions } from "./use-block-actions";
import { EditorTimeline } from "./editor-timeline";
import { useAddBlockDialogs } from "./use-add-block-dialogs";
import { TemplateSheet } from "./template-sheet";
import { RehearsalEditor } from "./rehearsal-editor";
import { EditorErrorNotice } from "./editor-notices";
import { EditorHeader, EditorSecondaryActions } from "./editor-header";
import { ReviewPanel } from "./review-panel";
import { PublishedNext } from "./published-next";
import { MissingCard } from "@/components/meeting/missing-rows";
import { blocksToComplete } from "@/lib/editor/completion";
import type { MissingItem } from "@/lib/meeting-missing";
import type { MeetingReview } from "@/lib/editor/review";
import type { MeetingSeries } from "@/lib/meeting-title";
import { editorViewState } from "./editor-view-state";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useDetailStack } from "@/components/ui/detail-sheet";
import {
  AgendaDetails,
  type AgendaFrame,
} from "@/components/agenda/agenda-view";

export function MeetingEditor({
  initial,
  catalog: baseCatalog,
  demo = false,
  practice,
  initialBlock,
  unavailability = [],
  canCreatePerson = demo,
  canPublish = true,
  canSaveTemplate = false,
  canShare = false,
  pickerData = null,
  preacher = { canSee: true, canHide: false },
  teamPosts = {},
  slidesShare = null,
  initialReview = null,
  tabs,
  backLink,
  series = null,
  live = false,
  headerNotes,
  shareAction,
  liveAction,
  cancellable = null,
  statusLine,
  missing = null,
  userId = null,
  simple = false,
  publicAgenda = null,
}: {
  initial: EditorSnapshot;
  catalog: Catalog;
  demo?: boolean;
  /** «Modo práctica»: a demo that moves on once it is «published». */
  practice?: { onPublished: (snapshot: EditorSnapshot) => void };
  initialBlock?: string;
  // «Crear persona» needs the directory create permission (`assign`).
  canCreatePerson?: boolean;
  // Drafting and publishing are separate permissions; the database enforces it.
  canPublish?: boolean;
  /** «Guardar como plantilla»: Admin and the Coordinador. */
  canSaveTemplate?: boolean;
  /** Whether «Compartir» is offered after publishing. */
  canShare?: boolean;
  // Who can, per team, for the saved date. Null without that reading.
  pickerData?: PickerData | null;
  /** preacher_controls: who may see the name and who may hide it. */
  preacher?: Preacher;
  /** The team's posts of the meeting by team, for the activity sheet. */
  teamPosts?: Record<string, TeamPosts>;
  /** Who may pass message slides to Multimedia: the marked activity keys. */
  slidesShare?: { meetingId: string; marked: string[] } | null;
  // Pending or returned review of the draft (S6); null when there is none.
  initialReview?: MeetingReview;
  tabs?: React.ReactNode;
  /** «‹ Reuniones»: on phones it shares the row with «···» and «Publicar». */
  backLink?: React.ReactNode;
  /** The series of the meeting, internal view only. */
  series?: MeetingSeries | null;
  /** The live of this meeting is running: the state says «En curso». */
  live?: boolean;
  /** One-off notices of the screen; on phones, under the tabs. */
  headerNotes?: React.ReactNode;
  // «Compartir programa» inside «Más acciones», when the person can share.
  shareAction?: React.ReactNode;
  /** Parallel program: its way into the live, right under the title. */
  liveAction?: React.ReactNode;
  /** Parallel program: it is in no list, so it is cancelled from here. */
  cancellable?: { past: boolean } | null;
  /** «Qué falta»: the coverage line under the title (Preparar › Programa). */
  statusLine?: React.ReactNode;
  /** Open posts and tasks; null when they are not known (or in the demo). */
  missing?: MissingItem[] | null;
  // Signed-in person: keys the local copy of unsaved changes. Null in the demo.
  userId?: string | null;
  // Marked days of people the session can assign (dates only, no notes).
  unavailability?: { person_id: string; starts_on: string; ends_on: string }[];
  /**
   * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»):
   * «el mismo editor, en un modo simple para el Responsable». Solo actividades
   * y minutos; sin catálogo, personas, canciones ni revisiones.
   */
  simple?: boolean;
  // Whether /reuniones/[id] has something to show. Null: this meeting never has
  // a public agenda (rehearsal or parallel program).
  publicAgenda?: boolean | null;
}) {
  const mobile = useMobileLayout();
  // Index of the guest being turned into a directory person.
  const [converting, setConverting] = useState<number | null>(null);
  const [confirmDialog, confirm] = useConfirm();
  const [reasonDialog, askReason] = useReasonPrompt();
  const details = useDetailStack<AgendaFrame>();
  const [snapshot, setSnapshot] = useState(initial);
  const [selected, setSelected] = useState(
    initial.blocks.find((b) => b.clientKey === initialBlock)?.clientKey ??
      initial.blocks[0]?.clientKey ??
      "",
  );
  const {
    lastSaved,
    setLastSaved,
    dirty,
    busy,
    setBusy,
    pending: pendingRef,
    autosave,
    message,
    setMessage,
    error,
    setError,
    saveFailed,
    unconfirmed,
    conflict,
    justPublished,
    notified,
    publishedPublic,
    review,
    setReview,
    failDemo,
    setFailDemo,
    persist,
    dropRejected,
    requestMove,
    move,
  } = useEditorPersistence({
    initial,
    initialReview,
    snapshot,
    setSnapshot,
    demo,
    practice,
  });
  const { catalog, createLink, createMessage, createPerson } =
    useCatalogAdditions({ baseCatalog, demo, preacher, setError });
  // Alabanza's shared leader counts as covered.
  const worshipView = useWorshipView();
  const coveredByWorship = (b: { blockTypeId: string | null }) => {
    const worship = worshipForBlock(worshipView, b.blockTypeId);
    return worship?.source === "shared" && !!worship.leaderName;
  };
  const { publishing, requestPublish } = usePublishFlow({
    snapshot,
    demo,
    hasAgenda: publicAgenda !== null,
    coveredByWorship,
    confirm,
    persist,
    setError,
  });
  const duplicateSheet = useRef<HTMLDialogElement>(null);
  const templateSheet = useRef<HTMLDialogElement>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("datos");
  const reorder = useBlockReorder({ snapshot, requestMove });
  const times = plannedTimes(snapshot.metadata, snapshot.blocks);
  const leaveDialog = useUnsavedChanges(dirty || busy, {}, { back: dirty });
  const sheet = useEditSheet({
    snapshot,
    setSnapshot,
    catalog,
    busy,
    details,
    selectBlock,
    persist,
    move,
    dropRejected,
  });
  const { openEdit } = sheet;
  // Also not while the «Editar actividad» sheet or the publish dialog is open.
  const suspended = sheet.suspends || publishing;
  useSilentAutosave(autosave, {
    snapshot,
    dirty,
    busy,
    suspended,
    saveFailed,
    demo,
  });
  const localCopy = useLocalCopy({
    demo,
    userId,
    initial,
    snapshot,
    lastSaved,
    dirty,
    busy,
    suspended,
    saveFailed,
    setSnapshot,
    setSelected,
    confirm,
  });
  function selectBlock(key: string, tab: DetailTab = "datos") {
    setSelected(key);
    setDetailTab(tab);
    setConverting(null);
  }
  const actions = useBlockActions({
    snapshot,
    setSnapshot,
    selected,
    setSelected,
    selectBlock,
    setMessage,
    confirm,
    mobile,
    openAdded: sheet.openAdded,
    closeIfEditing: sheet.closeIfEditing,
  });
  const {
    addBlock,
    removeWithUndo,
    requestDelete,
    edit,
    editBlock,
    addPart,
    addParallel,
  } = actions;
  const { picker, addSheet, openSheet } = useAddBlockDialogs({
    snapshot,
    catalog,
    busy,
    addBlock,
    addPart,
    addParallel,
  });
  const unavailable = unavailableOn(unavailability, snapshot.metadata.date);
  const { headingSummary, saveState, publish } = editorViewState({
    snapshot,
    times,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    conflict,
    mobile,
    demo,
    canPublish,
    live,
  });
  const errorNotice = (
    <EditorErrorNotice
      error={error}
      conflict={conflict}
      dirty={dirty}
      unconfirmed={unconfirmed}
    />
  );
  const reviewNode = !demo && (
    <ReviewPanel
      meetingId={snapshot.meetingId}
      version={snapshot.version}
      review={review}
      onReview={setReview}
      canPublish={canPublish}
      dirty={dirty}
      busy={busy}
      blockCount={snapshot.blocks.length}
      revisionId={snapshot.revisionId}
      publishedRevisionId={snapshot.publishedRevisionId}
      timezone={snapshot.metadata.timezone}
    />
  );
  const duplicate = useDuplicateMeeting({
    snapshot,
    setSnapshot,
    setLastSaved,
    setSelected,
    dirty,
    demo,
    pendingRef,
    setBusy,
    setError,
    setMessage,
  });
  const secondaryActions = (
    <EditorSecondaryActions
      shareAction={shareAction}
      demo={demo}
      canSaveTemplate={canSaveTemplate}
      meetingId={snapshot.meetingId}
      duplicateSheet={duplicateSheet}
      templateSheet={templateSheet}
      cancelAction={
        cancellable && (
          <CancelMeetingForm
            id={snapshot.meetingId}
            version={snapshot.version}
            published={!!snapshot.publishedRevisionId}
            past={cancellable.past}
            publicLink={false}
          />
        )
      }
    />
  );
  // «Modo práctica» says it under the title, through `statusLine`.
  const demoNotice = demo && !practice && (
    <div className="notice editor-demo-notice">
      <strong>Demostración con datos ficticios</strong>
      <p>Es solo una prueba: no se guardan ni publican datos reales.</p>
      <label>
        <input
          type="checkbox"
          checked={failDemo}
          onChange={(e) => setFailDemo(e.target.checked)}
        />{" "}
        Simular fallo al guardar para probar rollback
      </label>
    </div>
  );
  const metadataPanel = (
    <EditorMetadata
      snapshot={snapshot}
      catalog={catalog}
      schedule={headingSummary.schedule}
      mobile={mobile}
      busy={busy}
      setSnapshot={setSnapshot}
    />
  );
  if (simple)
    return (
      <RehearsalEditor
        tabs={tabs}
        snapshot={snapshot}
        headingSummary={headingSummary}
        saveState={saveState}
        dirty={dirty}
        busy={busy}
        publish={publish}
        persist={persist}
        requestPublish={requestPublish}
        backupNotice={localCopy.offeredNotice}
        errorNotice={errorNotice}
        message={message}
        metadataPanel={metadataPanel}
        editBlock={editBlock}
        removeWithUndo={removeWithUndo}
        addBlock={addBlock}
        confirmDialog={confirmDialog}
        leaveDialog={leaveDialog}
      />
    );
  const pickPeople = (key: string) => {
    if (mobile) openEdit(key, "personas");
    else selectBlock(key, "personas");
  };
  // One notice of what is missing: the posts and tasks the server read plus
  // the activities nobody leads, counted live.
  const lacking = blocksToComplete(snapshot.blocks, coveredByWorship).map(
    (block) => ({
      key: block.clientKey,
      name: block.name,
      onOpen: () => {
        document
          .querySelector(`[data-drag-key="${block.clientKey}"]`)
          ?.scrollIntoView({ block: "center" });
        pickPeople(block.clientKey);
      },
    }),
  );
  const lacksSomething = lacking.length > 0 || !!missing?.length;
  const publishedNext = justPublished &&
    !dirty &&
    snapshot.revisionId === snapshot.publishedRevisionId && (
      <PublishedNext
        meetingId={snapshot.meetingId}
        canShare={canShare}
        notified={notified}
      />
    );
  return (
    <>
      <EditorHeader
        mobile={mobile}
        snapshot={snapshot}
        headingSummary={headingSummary}
        demo={demo}
        dirty={dirty}
        canPublish={canPublish}
        saveState={saveState}
        publish={publish}
        backLink={backLink}
        series={series}
        headerNotes={
          <>
            {mobile && liveAction}
            {headerNotes}
          </>
        }
        tabs={tabs}
        statusLine={
          <>
            {!mobile && liveAction}
            {(!missing || !lacksSomething) && statusLine}
            <MissingCard items={missing} activities={lacking} />
          </>
        }
        metadataPanel={metadataPanel}
        reviewNode={reviewNode}
        publishedNext={publishedNext}
        secondaryActions={secondaryActions}
        persist={persist}
        requestPublish={requestPublish}
      />
      {mobile && initialBlock && (
        <Button variant="outline" onClick={() => openEdit(selected)}>
          Editar actividad seleccionada
        </Button>
      )}
      {picker}
      {addSheet}
      {!mobile && demoNotice}
      {localCopy.offeredNotice}
      {localCopy.staleNotice}
      {errorNotice}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {!mobile && metadataPanel}
      <div className="editor-layout">
        <EditorTimeline
          mobile={mobile}
          busy={busy}
          snapshot={snapshot}
          catalog={catalog}
          times={times}
          selected={selected}
          reorder={reorder}
          actions={actions}
          openEdit={openEdit}
          selectBlock={selectBlock}
          pickPeople={pickPeople}
          move={move}
          openSheet={openSheet}
          endForecast={headingSummary.endForecast}
        />
        <BlockDetailSheet
          mobile={mobile}
          open={sheet.open}
          error={error}
          onClose={sheet.closeEdit}
          onSave={sheet.saveEdit}
          selected={selected}
          askReason={askReason}
          busy={busy}
          canCreatePerson={canCreatePerson}
          catalog={catalog}
          confirm={confirm}
          converting={converting}
          createPerson={createPerson}
          createLink={createLink}
          createMessage={createMessage}
          demo={demo}
          detailTab={detailTab}
          edit={edit}
          onMove={sheet.moveFromSheet}
          pickerData={pickerData}
          preacher={preacher}
          teamPosts={teamPosts}
          slides={
            slidesShare && {
              ...slidesShare,
              savedKeys: lastSaved.blocks.map((b) => b.clientKey),
            }
          }
          requestDelete={requestDelete}
          selectBlock={selectBlock}
          setConverting={setConverting}
          setDetailTab={setDetailTab}
          setError={setError}
          setSnapshot={setSnapshot}
          snapshot={snapshot}
          unavailable={unavailable}
        />
        <AgendaDetails stack={details} onEdit={sheet.editFromSummary} />
      </div>
      {mobile && demoNotice}
      {!demo && canSaveTemplate && (
        <TemplateSheet
          dialogRef={templateSheet}
          snapshot={snapshot}
          disabled={busy || dirty}
        />
      )}
      <DuplicateSheet
        dialogRef={duplicateSheet}
        title={snapshot.metadata.title}
        date={snapshot.metadata.date}
        startLocalTime={snapshot.metadata.startLocalTime}
        busy={busy}
        onDuplicate={duplicate}
      />
      {!demo && publicAgenda !== null && (publishedPublic ?? publicAgenda) && (
        <Link
          className="button button-ghost public-agenda-link"
          href={`/reuniones/${snapshot.meetingId}`}
        >
          Ver enlace público
        </Link>
      )}
      {confirmDialog}
      {leaveDialog}
      {sheet.dialog}
      {reasonDialog}
    </>
  );
}
