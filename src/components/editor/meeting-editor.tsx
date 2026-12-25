"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { useRef, useState } from "react";
import { AddSheet } from "./add-sheet";
import { DuplicateSheet } from "./duplicate-sheet";
import { useWorshipView } from "@/lib/worship/context";
import { worshipForBlock } from "@/lib/worship/view";
import type { TeamPosts } from "@/lib/editor/team-posts";
import type { DetailTab } from "./detail-panel";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import type { PickerData } from "@/lib/staffing/responsible-list";
import { unavailableOn } from "@/lib/availability/model";
import { saveTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import type { Preacher } from "./new-message";
import {
  freeBlock,
  headerBlock,
  isFreeBlock,
  isHeaderBlock,
  plannedTimes,
  type Catalog,
  type EditorSnapshot,
  emptyBlock,
} from "@/lib/editor/model";
import { predefinedBlock } from "@/lib/program/parts";
import { blockFromTemplate } from "@/lib/editor/templates";
import { BlockPicker } from "./block-picker";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { useEditorBackup } from "./use-editor-backup";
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
import { EditorMetadata } from "./editor-metadata";
import { useBlockActions } from "./use-block-actions";
import { EditorTimeline } from "./editor-timeline";
import { RehearsalEditor } from "./rehearsal-editor";
import {
  EditorErrorNotice,
  BackupOfferNotice,
  BackupStaleNotice,
} from "./editor-notices";
import { EditorHeader, EditorSecondaryActions } from "./editor-header";
import { ReviewPanel } from "./review-panel";
import { PublishedNext } from "./published-next";
import type { MeetingReview } from "@/lib/editor/review";
import {
  editorHeadingSummary,
  editorSaveState,
  publishAction,
} from "@/lib/editor/presentation";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useDetailStack } from "@/components/ui/detail-sheet";
import { SheetDialog } from "@/components/account-sheet";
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
  canShare = false,
  pickerData = null,
  preacher = { canSee: true, canHide: false },
  teamPosts = {},
  slidesShare = null,
  initialReview = null,
  tabs,
  backLink,
  headerNotes,
  shareAction,
  statusLine,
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
  /** Series and one-off notices of the screen, under that row. */
  headerNotes?: React.ReactNode;
  // «Compartir programa» inside «Más acciones», when the person can share.
  shareAction?: React.ReactNode;
  /** «Qué falta»: the coverage line under the title (Preparar › Programa). */
  statusLine?: React.ReactNode;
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
    coveredByWorship,
    confirm,
    persist,
    setError,
  });
  const duplicateSheet = useRef<HTMLDialogElement>(null);
  const templateSheet = useRef<HTMLDialogElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Position where the picker inserts (null = at the end).
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("datos");
  const reorder = useBlockReorder({ snapshot, requestMove });
  const times = plannedTimes(snapshot.metadata, snapshot.blocks);
  const leaveDialog = useUnsavedChanges(dirty || busy, {}, { back: dirty });
  const totalMinutes =
    snapshot.blocks.reduce((total, block) => total + block.durationSeconds, 0) /
    60;
  const end = times.at(-1)?.end;
  const endLabel = end
    ? new Intl.DateTimeFormat("es-AR", {
        timeZone: snapshot.metadata.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(end))
    : "—";
  const endDate = end
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: snapshot.metadata.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(end))
    : "";
  const sheet = useEditSheet({
    snapshot,
    setSnapshot,
    catalog,
    busy,
    details,
    selectBlock,
    persist,
    move,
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
  // Local copy of what has not reached the server (sheet open, failed save),
  // offered again if the page is reopened. Restoring only fills the editor.
  const backup = useEditorBackup({
    enabled: !demo,
    userId,
    initial,
    snapshot,
    lastSaved,
    dirty,
    busy,
    suspended,
    saveFailed,
    onRestore: (restored) => {
      setSnapshot(restored);
      setSelected((current) =>
        restored.blocks.some((b) => b.clientKey === current)
          ? current
          : (restored.blocks[0]?.clientKey ?? ""),
      );
    },
  });
  // Restoring replaces what is on screen: ask first if it changed meanwhile.
  async function restoreBackup() {
    if (
      (dirty || lastSaved.version !== initial.version) &&
      !(await confirm({
        title: "¿Restaurar la copia?",
        description: "Lo que cambiaste acá se pierde al restaurar.",
        confirmLabel: "Restaurar",
        cancelLabel: "Seguir editando",
      }))
    )
      return;
    backup.restore();
  }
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
  const openSheet = (at: number | null) => {
    setInsertAt(at);
    setSheetOpen(true);
  };
  const sheetAbove =
    insertAt === null
      ? snapshot.blocks[snapshot.blocks.length - 1]
      : snapshot.blocks[insertAt - 1];
  const sheetParent =
    sheetAbove && !isHeaderBlock(sheetAbove) && !isFreeBlock(sheetAbove)
      ? sheetAbove
      : null;
  const unavailable = unavailableOn(unavailability, snapshot.metadata.date);
  const headingSummary = editorHeadingSummary({
    title: snapshot.metadata.title,
    date: snapshot.metadata.date,
    startLocalTime: snapshot.metadata.startLocalTime,
    endLabel,
    endDate,
    totalMinutes,
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    compact: mobile,
    autosave: !demo,
  });
  const saveState = editorSaveState({
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    conflict,
    autosave: !demo,
  });
  const publish = publishAction({
    canPublish,
    busy,
    blockCount: snapshot.blocks.length,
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
      meetingId={snapshot.meetingId}
      duplicateSheet={duplicateSheet}
      templateSheet={templateSheet}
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
        backupNotice={
          backup.offered && (
            <BackupOfferNotice
              onRestore={restoreBackup}
              onDiscard={backup.discard}
            />
          )
        }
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
        headerNotes={headerNotes}
        tabs={tabs}
        statusLine={statusLine}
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
      {pickerOpen && (
        <BlockPicker
          types={catalog.blockTypes}
          onClose={() => {
            setPickerOpen(false);
            setInsertAt(null);
          }}
          onCreate={(typeId, name, seconds) => {
            addBlock(
              {
                ...emptyBlock(
                  name,
                  catalog.blockTypes.find((type) => type.id === typeId),
                ),
                name,
                durationSeconds: seconds,
              },
              insertAt ?? undefined,
            );
            setPickerOpen(false);
            setInsertAt(null);
          }}
        />
      )}
      <AddSheet
        open={sheetOpen}
        parent={sheetParent ? { name: sheetParent.name } : null}
        templates={catalog.blockTemplates ?? []}
        busy={busy}
        onClose={() => setSheetOpen(false)}
        onPart={() => sheetParent && addPart(sheetParent.clientKey)}
        onParallel={() => sheetParent && addParallel(sheetParent.clientKey)}
        onType={() => setPickerOpen(true)}
        onPredefined={(key) =>
          addBlock(predefinedBlock(key), insertAt ?? undefined)
        }
        onTemplate={(templateId) => {
          const template = catalog.blockTemplates?.find(
            (t) => t.id === templateId,
          );
          if (template)
            addBlock(
              blockFromTemplate(template.definition),
              insertAt ?? undefined,
            );
        }}
        onFree={() => addBlock(freeBlock(), insertAt ?? undefined)}
        onHeader={() => addBlock(headerBlock(), insertAt ?? undefined)}
      />
      {!mobile && demoNotice}
      {backup.offered && (
        <BackupOfferNotice
          onRestore={restoreBackup}
          onDiscard={backup.discard}
        />
      )}
      {backup.stale && <BackupStaleNotice onDiscard={backup.discard} />}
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
          coveredByWorship={coveredByWorship}
          openEdit={openEdit}
          selectBlock={selectBlock}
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
      {mobile && metadataPanel}
      {!demo && (
        <SheetDialog
          id="plantilla"
          title="Guardar como plantilla"
          dialogRef={templateSheet}
        >
          <form action={saveTemplate} className="field-grid">
            <RequiredLegend />
            <input type="hidden" name="meetingId" value={snapshot.meetingId} />
            <input type="hidden" name="version" value={snapshot.version} />
            <label className="field">
              <RequiredLabel>Nombre de la plantilla</RequiredLabel>
              <input
                name="name"
                defaultValue={snapshot.metadata.title}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <SubmitButton
              disabled={busy || dirty}
              variant="outline"
              pendingText="Guardando…"
            >
              Guardar como plantilla
            </SubmitButton>
          </form>
        </SheetDialog>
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
          className="button button-ghost"
          href={`/reuniones/${snapshot.meetingId}`}
        >
          Ver agenda pública publicada
        </Link>
      )}
      {confirmDialog}
      {leaveDialog}
      {reasonDialog}
    </>
  );
}
