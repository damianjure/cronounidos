"use client";
// The dialogs the ⋮ menu opens, one at a time.
import { Button } from "@/components/ui/button";
import type { LiveSnapshot } from "@/lib/live/model";
import { closeWarning } from "@/lib/live/menu";
import { LiveDialog } from "./live-dialog";
import { LiveMessageComposer } from "./live-message-composer";
import { HandoverPicker } from "./handover-picker";
import { LiveCloseConfirm } from "./live-close-confirm";
import type { LiveView } from "./live-view";
import type { useLiveCandidates } from "./use-live-candidates";
import type { useLiveCommands } from "./use-live-commands";

type Commands = ReturnType<typeof useLiveCommands>;
type Candidates = ReturnType<typeof useLiveCandidates>;
export type LiveDialogName =
  "message" | "note" | "handover" | "interrupt" | "release" | "close" | null;

export function LiveDialogs({
  snapshot,
  view,
  dialog,
  setDialog,
  host,
  operating,
  online,
  pending,
  refresh,
  candidates,
  candidateError,
  handOver,
  interrupt,
  changeControl,
  operate,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  dialog: LiveDialogName;
  setDialog: (next: LiveDialogName) => void;
  host: HTMLElement | null;
  operating: boolean;
  online: boolean;
  pending: boolean;
  refresh: () => Promise<void>;
  candidates: Candidates["candidates"];
  candidateError: string;
  handOver: Commands["handOver"];
  interrupt: Commands["interrupt"];
  changeControl: Commands["changeControl"];
  operate: Commands["operate"];
}) {
  const { active, notes } = view;
  return (
    <>
      <LiveDialog
        host={host}
        open={dialog === "message"}
        title="Enviar mensaje"
        onClose={() => setDialog(null)}
      >
        {operating && (
          <LiveMessageComposer
            meetingId={snapshot.meetingId}
            teams={snapshot.messageTeams}
            stageMessage={snapshot.stageMessage?.body ?? null}
            disabled={!online}
            onChange={() => void refresh()}
          />
        )}
      </LiveDialog>
      <LiveDialog
        host={host}
        open={dialog === "note"}
        title="Indicación de la actividad"
        onClose={() => setDialog(null)}
      >
        {notes.length > 0 ? (
          notes.map((note) => (
            <div key={note.tag} className="live-note">
              <h3>
                {note.tag} · {note.name}
              </h3>
              <p>{note.text}</p>
            </div>
          ))
        ) : (
          <p className="muted">
            Ni la actividad en curso ni la que sigue tienen indicación para en
            vivo.
          </p>
        )}
      </LiveDialog>
      <LiveDialog
        host={host}
        open={dialog === "handover"}
        title="Ceder el control"
        description="Lo seguís teniendo hasta que lo acepte."
        onClose={() => setDialog(null)}
      >
        <HandoverPicker
          candidates={candidates}
          disabled={pending || !online}
          error={candidateError}
          onSend={(userId) => {
            void handOver(userId);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      </LiveDialog>
      <LiveDialog
        host={host}
        open={dialog === "interrupt"}
        title="¿Interrumpir la reunión?"
        description={
          <ul>
            <li>Se avisa a las personas asignadas.</li>
            <li>Lo ya hecho se conserva con sus tiempos.</li>
            <li>Lo que no empezó queda como no realizado.</li>
            <li>Si otra persona controla el vivo, primero se le pregunta.</li>
          </ul>
        }
        closeButton={false}
        onClose={() => setDialog(null)}
      >
        <div className="confirm-actions">
          <Button variant="outline" onClick={() => setDialog(null)}>
            Volver
          </Button>
          <Button
            disabled={pending || !online}
            onClick={() => {
              void interrupt("request");
              setDialog(null);
            }}
          >
            Pedir la interrupción
          </Button>
        </div>
      </LiveDialog>
      <LiveDialog
        host={host}
        open={dialog === "release"}
        title="¿Soltar el control?"
        description="Nadie dirige el vivo hasta que alguien lo tome."
        closeButton={false}
        onClose={() => setDialog(null)}
      >
        <div className="confirm-actions">
          <Button variant="outline" onClick={() => setDialog(null)}>
            Volver
          </Button>
          <Button
            disabled={pending || !online}
            onClick={() => {
              void changeControl("release");
              setDialog(null);
            }}
          >
            Soltar el control
          </Button>
        </div>
      </LiveDialog>
      <LiveDialog
        host={host}
        open={dialog === "close"}
        title="Cerrar reunión"
        description={closeWarning(active?.name ?? null)}
        onClose={() => setDialog(null)}
      >
        <LiveCloseConfirm
          disabled={pending || !online}
          onConfirm={() => {
            setDialog(null);
            void operate("close");
          }}
        />
      </LiveDialog>
    </>
  );
}
