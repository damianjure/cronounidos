"use client";
import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { OverflowMenu } from "@/components/overflow-menu";
import { MeetingStatePill } from "@/components/meeting/meeting-state-pill";
import { MeetingTitle } from "@/components/meeting/meeting-title";
import {
  PUBLISH_BLOCKED_REASON,
  type editorHeadingSummary,
  type editorSaveState,
  type publishAction,
} from "@/lib/editor/presentation";
import type { EditorSnapshot } from "@/lib/editor/model";
import { seriesLabel, type MeetingSeries } from "@/lib/meeting-title";

/** «Más acciones» of the meeting: share, read-only view, copy and template. */
export function EditorSecondaryActions({
  shareAction,
  demo,
  canSaveTemplate,
  meetingId,
  duplicateSheet,
  templateSheet,
  cancelAction,
}: {
  shareAction?: ReactNode;
  demo: boolean;
  /** Only Admin and the Coordinador keep templates. */
  canSaveTemplate: boolean;
  meetingId: string;
  duplicateSheet: RefObject<HTMLDialogElement | null>;
  templateSheet: RefObject<HTMLDialogElement | null>;
  cancelAction?: ReactNode;
}) {
  return (
    <>
      {shareAction}
      {!demo && (
        <Link
          className="button button-ghost"
          href={`/cronograma/${meetingId}/ver`}
        >
          Ver sin editar
        </Link>
      )}
      <Button
        variant="ghost"
        onClick={(event) => {
          event.currentTarget.closest("details")?.removeAttribute("open");
          duplicateSheet.current?.showModal();
        }}
      >
        Duplicar reunión
      </Button>
      {!demo && canSaveTemplate && (
        <Button
          variant="ghost"
          onClick={(event) => {
            event.currentTarget.closest("details")?.removeAttribute("open");
            templateSheet.current?.showModal();
          }}
        >
          Guardar como plantilla
        </Button>
      )}
      {cancelAction}
    </>
  );
}

/**
 * The heading of the full editor, with the save state and the publish button;
 * phones and desktops lay it out differently.
 */
export function EditorHeader({
  mobile,
  snapshot,
  headingSummary,
  demo,
  dirty,
  canPublish,
  saveState,
  publish,
  backLink,
  series,
  headerNotes,
  tabs,
  metadataPanel,
  statusLine,
  reviewNode,
  publishedNext,
  secondaryActions,
  persist,
  requestPublish,
}: {
  mobile: boolean;
  snapshot: EditorSnapshot;
  headingSummary: ReturnType<typeof editorHeadingSummary>;
  demo: boolean;
  dirty: boolean;
  canPublish: boolean;
  saveState: ReturnType<typeof editorSaveState>;
  publish: ReturnType<typeof publishAction>;
  backLink?: ReactNode;
  series?: MeetingSeries | null;
  headerNotes?: ReactNode;
  tabs?: ReactNode;
  /** «Datos de la reunión»: on phones, right under the heading. */
  metadataPanel: ReactNode;
  statusLine?: ReactNode;
  reviewNode: ReactNode;
  publishedNext: ReactNode;
  secondaryActions: ReactNode;
  persist: (next: EditorSnapshot) => Promise<boolean>;
  requestPublish: () => Promise<void>;
}) {
  // Where the draft saves itself the state is said as text; the button only
  // stays for the demo, an unconfirmed save and «Reintentar».
  const saveControl =
    saveState.save.kind === "status" ? (
      <span
        className="editor-save-status"
        data-failed={saveState.failureLabel ? "" : undefined}
        role="status"
        aria-live="polite"
      >
        {saveState.save.label}
      </span>
    ) : (
      <>
        {saveState.failureLabel && (
          <span className="editor-save-status" data-failed="" role="alert">
            {saveState.failureLabel}
          </span>
        )}
        <Button
          disabled={saveState.save.disabled}
          // On phones «Publicar» is the only filled button.
          variant={
            !mobile && (dirty || saveState.save.failed) ? "default" : "outline"
          }
          onClick={() => void persist(snapshot)}
        >
          {saveState.save.label}
        </Button>
      </>
    );
  const saveNote = saveState.note && (
    <span className="editor-save-status">{saveState.note}</span>
  );
  // Shown in both layouts when the session cannot publish.
  const publishNote = publish.note && (
    <p className="editor-publication-note" role="note">
      {publish.note}
    </p>
  );
  if (mobile) {
    // One pill says the state and how the save goes; who listens to the screen
    // still hears every step.
    const manualSave =
      saveState.save.kind === "button" && !saveState.save.failed;
    return (
      <>
        <div className="page-heading page-heading-detail meeting-heading meeting-card editor-mobile-heading">
          {backLink}
          <section
            className="page-heading-actions"
            aria-label="Acciones del cronograma"
          >
            {saveState.failureLabel ? (
              <Button
                disabled={
                  saveState.save.kind === "button" && saveState.save.disabled
                }
                variant="outline"
                onClick={() => void persist(snapshot)}
              >
                Reintentar
              </Button>
            ) : (
              canPublish && (
                <Button
                  data-tour="publish"
                  disabled={publish.disabled}
                  variant={saveState.publishPrimary ? "default" : "outline"}
                  aria-describedby={
                    snapshot.blocks.length ? undefined : "publish-reason"
                  }
                  onClick={() => void requestPublish()}
                >
                  {demo ? "Simular publicación" : "Publicar"}
                </Button>
              )
            )}
            <OverflowMenu panelClassName="secondary-content">
              {secondaryActions}
            </OverflowMenu>
          </section>
          <MeetingTitle
            full
            title={snapshot.metadata.title}
            date={snapshot.metadata.date}
            time={snapshot.metadata.startLocalTime}
            end={headingSummary.end}
            series={seriesLabel(series ?? null)}
            state={
              <>
                <MeetingStatePill {...saveState.pill} />
                {manualSave ? (
                  <>
                    {saveNote}
                    {saveControl}
                  </>
                ) : (
                  <span
                    className="editor-save-status visually-hidden"
                    role={saveState.failureLabel ? "alert" : "status"}
                    aria-live={saveState.failureLabel ? undefined : "polite"}
                  >
                    {saveState.failureLabel ?? saveState.save.label}
                  </span>
                )}
              </>
            }
          />
        </div>
        {tabs}
        <div className="editor-mobile-notes">
          {headerNotes}
          {canPublish && !snapshot.blocks.length && (
            <p id="publish-reason" className="editor-publish-reason">
              {PUBLISH_BLOCKED_REASON}
            </p>
          )}
          {publishNote}
          {reviewNode}
          {publishedNext}
        </div>
        {metadataPanel}
        {statusLine}
      </>
    );
  }
  return (
    <>
      {backLink}
      {series && (
        <p className="muted meeting-series">
          Serie: {series.title}
          {series.number ? ` · N.º ${series.number}` : ""}
        </p>
      )}
      {headerNotes}
      {tabs}
      <div className="page-heading editor-heading">
        <div>
          <h1>{snapshot.metadata.title}</h1>
          <div className="editor-save-line" aria-live="polite">
            <MeetingStatePill {...saveState.publication} />
            {saveNote}
          </div>
          {publishNote}
          {reviewNode}
        </div>
        <div className="editor-toolbar">
          {saveControl}
          {canPublish && (
            <Button
              data-tour="publish"
              disabled={publish.disabled}
              variant={saveState.publishPrimary ? "default" : "outline"}
              onClick={() => void requestPublish()}
            >
              {demo ? "Simular publicación" : "Publicar"}
            </Button>
          )}
          <OverflowMenu panelClassName="secondary-content">
            {secondaryActions}
          </OverflowMenu>
        </div>
      </div>
      {publishedNext}
      {statusLine}
    </>
  );
}
