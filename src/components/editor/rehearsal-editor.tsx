"use client";
import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { MeetingStatePill } from "@/components/meeting/meeting-state-pill";
import {
  emptyBlock,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
import type {
  editorHeadingSummary,
  editorSaveState,
  publishAction,
} from "@/lib/editor/presentation";

// Plan 4.3: el Responsable edita el ensayo de su equipo con este mismo editor,
// en modo simple (actividades y minutos). Las guardas del servidor son las
// mismas: versión, reunión abierta y `can_edit_rehearsal`.
export function RehearsalEditor({
  tabs,
  snapshot,
  headingSummary,
  saveState,
  dirty,
  busy,
  publish,
  persist,
  requestPublish,
  backupNotice,
  errorNotice,
  message,
  metadataPanel,
  editBlock,
  removeWithUndo,
  addBlock,
  confirmDialog,
  leaveDialog,
}: {
  tabs?: ReactNode;
  snapshot: EditorSnapshot;
  headingSummary: ReturnType<typeof editorHeadingSummary>;
  saveState: ReturnType<typeof editorSaveState>;
  dirty: boolean;
  busy: boolean;
  publish: ReturnType<typeof publishAction>;
  persist: (next: EditorSnapshot) => Promise<boolean>;
  requestPublish: () => Promise<void>;
  backupNotice: ReactNode;
  errorNotice: ReactNode;
  message: string;
  metadataPanel: ReactNode;
  editBlock: (key: string, patch: Partial<EditorBlock>) => void;
  removeWithUndo: (key: string) => void;
  addBlock: (block: EditorBlock) => void;
  confirmDialog: ReactNode;
  leaveDialog: ReactNode;
}) {
  const addRehearsalActivity = (
    <Button
      type="button"
      disabled={busy}
      variant="outline"
      onClick={() =>
        addBlock({
          ...emptyBlock("Nueva actividad"),
          durationSeconds: 30 * 60,
          visibility: "internal",
        })
      }
    >
      <Plus size={18} /> Agregar actividad
    </Button>
  );
  return (
    <>
      {tabs}
      <div className="page-heading page-heading-detail editor-heading">
        <div className="page-heading-title">
          <h1>{snapshot.metadata.title}</h1>
          <div className="editor-mobile-state">
            <span className="editor-mobile-schedule">
              {headingSummary.schedule}
            </span>
            <MeetingStatePill {...saveState.publication} />
          </div>
        </div>
        <div className="editor-toolbar page-heading-actions">
          <span
            className="editor-save-state"
            aria-live="polite"
            data-dirty={dirty || undefined}
          >
            {saveState.failureLabel ??
              saveState.note ??
              (saveState.save.kind === "status"
                ? saveState.save.label
                : "Guardado")}
          </span>
          <Button
            disabled={busy || !dirty}
            variant={dirty ? "default" : "outline"}
            onClick={() => void persist(snapshot)}
          >
            Guardar
          </Button>
          <Button
            disabled={publish.disabled}
            variant={saveState.publishPrimary ? "default" : "outline"}
            onClick={() => void requestPublish()}
          >
            Publicar
          </Button>
        </div>
      </div>
      {backupNotice}
      {errorNotice}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {metadataPanel}
      <section className="panel timeline-panel">
        <div className="section-title">
          <h2>Actividades</h2>
        </div>
        <ol className="editor-timeline">
          {snapshot.blocks.map((block, index) => (
            <li key={block.clientKey} className="meeting-row">
              <label className="field">
                Actividad
                <input
                  value={block.name}
                  maxLength={200}
                  disabled={busy}
                  aria-label={`Actividad ${index + 1}`}
                  onChange={(e) =>
                    editBlock(block.clientKey, { name: e.target.value })
                  }
                />
              </label>
              <label className="field">
                Minutos
                <input
                  type="number"
                  min={1}
                  max={600}
                  disabled={busy}
                  value={Math.round(block.durationSeconds / 60)}
                  aria-label={`Minutos de ${block.name || `la actividad ${index + 1}`}`}
                  onChange={(e) =>
                    editBlock(block.clientKey, {
                      durationSeconds:
                        Math.min(
                          600,
                          Math.max(1, Number(e.target.value) || 1),
                        ) * 60,
                    })
                  }
                />
              </label>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => removeWithUndo(block.clientKey)}
              >
                Quitar
              </Button>
            </li>
          ))}
        </ol>
        {snapshot.blocks.length ? (
          addRehearsalActivity
        ) : (
          <EmptyState
            title="Todavía no hay actividades"
            hint="Agregá la primera del ensayo."
            action={addRehearsalActivity}
          />
        )}
      </section>
      {confirmDialog}
      {leaveDialog}
    </>
  );
}
