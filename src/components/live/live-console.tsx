"use client";
import {
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { LiveReplacements } from "./live-replacements";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AccessDenied } from "@/components/access-denied";
import { type LiveSnapshot } from "@/lib/live/model";
import { otherDayStartWarning, prestartSummary } from "@/lib/live/presentation";
import { canActAsController } from "@/lib/live/model";
import { interruptionView } from "@/lib/live/interruption";
import { pendingChangesView } from "@/lib/live/pending-changes";
import { LyricsUpdatedSignal } from "@/components/live/lyrics-updated-signal";
import { useLiveSync } from "./use-live-sync";
import { LiveHeader } from "./live-header";
import { LiveControlPanels } from "./live-control-panels";
import { LiveNowCard } from "./live-now-card";
import { LiveNextCard } from "./live-next-card";
import { LiveAfter } from "./live-after";
import { LivePlan } from "./live-plan";
import { useStageView } from "./use-stage-view";
import { LiveStageView } from "./live-stage-view";
import { liveView } from "./live-view";
import { advanceButton } from "./live-advance";
import { useLiveCommands } from "./use-live-commands";
import { useLiveCandidates } from "./use-live-candidates";
import { useLiveRelaySignals } from "./use-live-relay-signals";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { InterruptionPanel } from "./interruption-panel";
import { LiveMessageComposer } from "./live-message-composer";
import { LiveActionsMenu } from "./live-actions-menu";
import { LiveDialog } from "./live-dialog";
import { HandoverPicker } from "./handover-picker";
import { LiveCloseConfirm } from "./live-close-confirm";
import { LiveStartConfirm } from "./live-start-confirm";
import { useBlockSongs } from "./use-block-songs";
import { useWorshipSongs } from "./use-worship-songs";
import { closeWarning, liveMenu, type LiveMenuAction } from "@/lib/live/menu";
import { LiveAnnouncer } from "@/components/live/live-announcer";
import { liveAnnouncement } from "@/lib/live/announcement";
import { useWakeLock } from "./use-wake-lock";
import { readLiveCandidates } from "@/lib/live-actions";
export function LiveConsole({
  initial,
  initialReplacements = [],
  answersHref = `/cronograma/${initial.meetingId}/personas`,
}: {
  initial: LiveSnapshot;
  initialReplacements?: LiveReplacementSummary[];
  answersHref?: string;
}) {
  // Reading, clock, Realtime and reconnection live in useLiveSync; this
  // component keeps the screen and the commands.
  const {
    snapshot,
    now,
    message,
    setMessage,
    accessDenied,
    lastSyncAt,
    online,
    realtime,
    control,
    relay,
    canTake,
    relayReadAt,
    interruption,
    pendingChanges,
    resumeOptions,
    replacements,
    refresh,
    apply,
    applyRelay,
    mounted,
    supabase,
    lastReadOk,
  } = useLiveSync(initial, initialReplacements);
  const {
    pending,
    retrying,
    retryNote,
    confirmTake,
    setConfirmTake,
    controlError,
    resumeChoice,
    setResumeChoice,
    resumeMinutes,
    setResumeMinutes,
    closeDayAck,
    setCloseDayAck,
    operate,
    retryConnection,
    handOver,
    chooseSubstitute,
    answerHandover,
    changeControl,
    interrupt,
    applyChanges,
    understoodLoss,
    resume,
    closeDay,
  } = useLiveCommands({
    meetingId: initial.meetingId,
    snapshot,
    online,
    control,
    pendingChanges,
    resumeOptions,
    setMessage,
    refresh,
    apply,
    mounted,
    lastReadOk,
  });
  const {
    candidates,
    substitutes,
    candidateError,
    loadCandidates,
    setCandidates,
    setSubstitutes,
  } = useLiveCandidates(initial.meetingId);
  // Remounts the fold's confirmation box each time the fold is closed.
  const [closeFoldRound, setCloseFoldRound] = useState(0);
  const [confirmStart, setConfirmStart] = useState(false);
  const mobileLayout = useMobileLayout();
  const [interruptChoice, setInterruptChoice] = useState<
    "finish" | "interrupt"
  >("interrupt");
  // Dialog opened from the ⋮ menu (one at a time).
  const [dialog, setDialog] = useState<
    "message" | "note" | "handover" | "interrupt" | "close" | null
  >(null);
  const screenAwake = useWakeLock(snapshot?.status === "running");
  const { stage, setStage, stageDialog, stageTrigger, closeStage } =
    useStageView();
  useLiveRelaySignals({
    meetingId: initial.meetingId,
    snapshot,
    control,
    applyRelay,
    mounted,
    supabase,
  });
  function chooseMenuAction(action: LiveMenuAction) {
    if (action === "stage") setStage(true);
    else if (action === "sync") void refresh();
    else if (action === "release") void changeControl("release");
    else if (action === "finish_block") void operate("finish_block");
    else if (action === "handover") {
      loadCandidates(readLiveCandidates, setCandidates);
      setDialog("handover");
    } else setDialog(action);
  }
  // Same rule liveFocus uses for «Sigue»: first activity still pending.
  const nextBlockId =
    snapshot && snapshot.status !== "finished"
      ? (snapshot.blocks.find((b) => b.status === "pending")?.id ?? null)
      : null;
  const blockSongs = useBlockSongs(nextBlockId ? [nextBlockId] : []);
  // Alabanza (S9, S11): cuando las canciones del día están en el repertorio
  // compartido de Música, la lectura acotada manda; si no, block_songs como hoy.
  const worshipSongs = useWorshipSongs(
    nextBlockId,
    snapshot?.meetingId ?? null,
  );
  if (!snapshot) {
    if (accessDenied)
      return (
        <AccessDenied
          reason={message || "No tenés permiso para operar esta reunión."}
        />
      );
    return (
      <>
        <h1>Modo en vivo</h1>
        <p role="alert" className="notice">
          No podés ver esta reunión.
        </p>
      </>
    );
  }
  const view = liveView(snapshot, now);
  const {
    canStartClose,
    focus,
    active,
    next,
    finished,
    waiting,
    allDone,
    nextName,
    notes,
    partNow,
  } = view;
  const startWarning =
    waiting && canStartClose && confirmStart
      ? otherDayStartWarning(
          snapshot.blocks[0]?.plannedStart,
          now,
          snapshot.timezone,
        )
      : null;
  const holdsControl = canActAsController(control);
  const operating = snapshot.canOperate && !finished && holdsControl;
  const interrupted = interruptionView(
    interruption,
    snapshot.status,
    snapshot.canLead,
  );
  const changes = pendingChangesView(pendingChanges, snapshot.status);
  const requestInterruption = interrupted.canRequest && (
    <details>
      <summary>Interrumpir jornada</summary>
      <p>
        La jornada se detiene y se avisa a las personas asignadas. Se conservan
        las actividades realizadas y sus tiempos; las que no empezaron quedan
        como no realizadas. Si otra persona controla el vivo, primero se le
        pregunta si la actividad en curso terminó o se interrumpió.
      </p>
      <Button
        variant="outline"
        disabled={pending || !online}
        onClick={() => void interrupt("request")}
      >
        Pedir la interrupción
      </Button>
    </details>
  );
  const watching = snapshot.canOperate && !finished && !holdsControl;
  const menu = liveMenu({
    canLead: snapshot.canLead,
    holdsControl: Boolean(control?.isMe),
    canRequestInterruption: interrupted.canRequest,
    canClose: canStartClose,
    running: snapshot.status === "running",
    allDone,
    stage: !finished,
  });
  const nextSongs = next ? (worshipSongs ?? blockSongs[next.id] ?? []) : [];
  const advance = advanceButton({
    snapshot,
    view,
    canTake,
    pending,
    online,
    operate,
  });
  return (
    <>
      <LiveAnnouncer
        text={liveAnnouncement({
          status: snapshot.status,
          now: focus.free ? null : (active?.name ?? null),
          part: partNow?.title,
          next: nextName ?? null,
        })}
      />
      <LiveHeader
        snapshot={snapshot}
        view={view}
        now={now}
        online={online}
        realtime={realtime}
        screenAwake={screenAwake}
        operating={operating}
        stageTrigger={stageTrigger}
        setStage={setStage}
        lastSyncAt={lastSyncAt}
        retrying={retrying}
        retryConnection={retryConnection}
        retryNote={retryNote}
        message={message}
        answersHref={answersHref}
      />
      <LiveControlPanels
        snapshot={snapshot}
        view={view}
        now={now}
        online={online}
        pending={pending}
        control={control}
        relay={relay}
        relayReadAt={relayReadAt}
        watching={watching}
        canTake={canTake}
        confirmTake={confirmTake}
        setConfirmTake={setConfirmTake}
        controlError={controlError}
        changeControl={changeControl}
        answerHandover={answerHandover}
        understoodLoss={understoodLoss}
      />
      <div className="live-layout">
        <div className="live-primary">
          <div className="live-columns">
            {/* Before the start, the first activity card is the hero: a separate
          «Lista para iniciar» card would only repeat its time. */}
            {!(waiting && next) && (
              <LiveNowCard snapshot={snapshot} view={view} online={online} />
            )}
            {next && (
              <LiveNextCard
                snapshot={snapshot}
                view={view}
                next={next}
                relay={relay}
                pending={pending}
                online={online}
                loadCandidates={loadCandidates}
                setSubstitutes={setSubstitutes}
                substitutes={substitutes}
                candidateError={candidateError}
                chooseSubstitute={chooseSubstitute}
                nextSongs={nextSongs}
              />
            )}
            <LiveAfter view={view} />
          </div>
          {snapshot.stageMessage && (
            <p className="notice live-stage-message" role="status">
              Mensaje en escenario: «{snapshot.stageMessage.body}»
            </p>
          )}
        </div>
        <div className="live-side">
          {showsLiveReplacements(snapshot.status) && (
            <LiveReplacements
              meetingId={snapshot.meetingId}
              replacements={replacements}
              canManageNow={snapshot.status === "running"}
            />
          )}
          <LivePlan
            snapshot={snapshot}
            view={view}
            mobileLayout={mobileLayout}
          />
        </div>
      </div>
      <LyricsUpdatedSignal
        meetingId={initial.meetingId}
        active={snapshot.status === "running"}
      />
      {changes.show && snapshot.canOperate && (
        <section
          className="notice live-pending-changes"
          aria-label="Cambios del programa"
          data-testid="live-pending-changes"
        >
          <p role="status">
            <strong>{changes.notice}.</strong>
            {pendingChanges?.sentByName
              ? ` Los envió ${pendingChanges.sentByName}.`
              : ""}
          </p>
          <details>
            <summary>Revisar los cambios</summary>
            <ul>
              {changes.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {changes.currentQuestion === "changed" && (
              <p>
                Hay cambios en la actividad en curso. Podés dejarla como está
                ejecutándose o aplicarle los cambios también.
              </p>
            )}
            {changes.currentQuestion === "removed" && (
              <p>
                Los cambios quitan la actividad en curso. Si los aplicás, esa
                actividad termina ahora y queda sin actividad en curso.
              </p>
            )}
            {changes.canApply ? (
              <>
                {changes.currentQuestion !== "removed" && (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void applyChanges(false)}
                  >
                    {changes.currentQuestion === "changed"
                      ? "Aplicar sin tocar la actividad en curso"
                      : "Aplicar cambios"}
                  </Button>
                )}{" "}
                {changes.currentQuestion !== "none" && (
                  <Button
                    variant="outline"
                    disabled={pending || !online}
                    onClick={() => void applyChanges(true)}
                  >
                    {changes.currentQuestion === "removed"
                      ? "Aplicar y quitar la actividad en curso"
                      : "Aplicar también a la actividad en curso"}
                  </Button>
                )}
              </>
            ) : (
              <p className="muted">{changes.blocked}</p>
            )}
          </details>
        </section>
      )}
      {interrupted.kind === "interrupted" &&
        (snapshot.canOperate || snapshot.canLead) && (
          <p className="notice" role="status" data-testid="live-interrupted">
            Jornada interrumpida. Las actividades realizadas y sus tiempos se
            conservan.
          </p>
        )}
      {interrupted.kind === "interrupted" &&
        snapshot.canLead &&
        resumeOptions && (
          <section
            className="notice live-resume"
            aria-label="Reanudar la jornada"
            data-testid="live-resume"
          >
            <p>
              <strong>Reanudar la jornada.</strong> Elegí cómo sigue. La
              interrupción no cuenta como tiempo de ejecución.
            </p>
            <label className="field">
              Cómo sigue
              <select
                value={resumeChoice}
                onChange={(e) => {
                  setResumeChoice(e.target.value);
                  setResumeMinutes("");
                }}
              >
                <option value="">Elegir…</option>
                {resumeOptions.interrupted && (
                  <option value={resumeOptions.interrupted.id}>
                    Continuar «{resumeOptions.interrupted.name}»
                  </option>
                )}
                {resumeOptions.pending.map((p) => (
                  <option key={p.id} value={p.id}>
                    Pasar a «{p.name}»
                  </option>
                ))}
                {!resumeOptions.interrupted && (
                  <option value="none">Sin actividad en curso</option>
                )}
              </select>
            </label>
            {resumeOptions.interrupted &&
              resumeChoice === resumeOptions.interrupted.id && (
                <label>
                  Minutos restantes{" "}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={Math.max(
                      1,
                      Math.ceil(
                        resumeOptions.interrupted.remainingSeconds / 60,
                      ),
                    )}
                    max={Math.floor(
                      resumeOptions.interrupted.durationSeconds / 60,
                    )}
                    placeholder={String(
                      Math.ceil(
                        resumeOptions.interrupted.remainingSeconds / 60,
                      ),
                    )}
                    value={resumeMinutes}
                    onChange={(e) => setResumeMinutes(e.target.value)}
                  />
                  <span className="muted">
                    {" "}
                    Ya se ejecutaron{" "}
                    {Math.floor(
                      resumeOptions.interrupted.executedSeconds / 60,
                    )}{" "}
                    min de{" "}
                    {Math.floor(resumeOptions.interrupted.durationSeconds / 60)}
                    .
                    {resumeOptions.interrupted.remainingSeconds === 0
                      ? " Ya llegó al tiempo planificado: indicá el tiempo adicional."
                      : ""}
                  </span>
                </label>
              )}
            <Button
              disabled={
                pending ||
                !online ||
                !resumeChoice ||
                (resumeOptions.interrupted?.id === resumeChoice &&
                  resumeOptions.interrupted.remainingSeconds === 0 &&
                  resumeMinutes === "")
              }
              onClick={() => void resume()}
            >
              Reanudar la jornada
            </Button>
            <details>
              <summary>Cerrar jornada</summary>
              <p>No se podrá reanudar. Lo pendiente queda sin hacer.</p>
              <label className="live-close-confirm">
                <input
                  type="checkbox"
                  checked={closeDayAck}
                  onChange={(e) => setCloseDayAck(e.target.checked)}
                />{" "}
                Entiendo que es definitivo
              </label>
              <Button
                variant="outline"
                disabled={pending || !online || !closeDayAck}
                onClick={() => void closeDay()}
              >
                Cerrar jornada definitivamente
              </Button>
            </details>
          </section>
        )}
      {interrupted.kind === "pending" &&
        (snapshot.canOperate || snapshot.canLead) && (
          <InterruptionPanel
            view={interrupted}
            busy={pending || !online}
            choice={interruptChoice}
            onChoice={setInterruptChoice}
            onAct={(action, choice) => void interrupt(action, choice)}
          />
        )}
      {!operating && interrupted.canRequest && (
        <section className="live-actionbar" aria-label="Interrumpir jornada">
          {requestInterruption}
        </section>
      )}
      {operating &&
        snapshot.status === "running" &&
        !canStartClose &&
        !allDone && (
          <p className="muted" data-testid="live-lead-note">
            Solo el Coordinador de reunión o Admin puede cerrar la reunión.
          </p>
        )}
      {operating && (
        <section className="live-actionbar" aria-label="Acciones en vivo">
          {startWarning && (
            <p className="live-start-warning" role="alert">
              {startWarning}
            </p>
          )}
          <LiveActionsMenu
            everyone={menu.everyone}
            leaders={menu.leaders}
            more={menu.more}
            disabled={(action) =>
              action === "message" || action === "note"
                ? action === "message" && !online
                : !online || pending || (action === "finish_block" && !active)
            }
            onSelect={chooseMenuAction}
          />
          {allDone && canStartClose && (
            <details
              onToggle={(e) => {
                if (!e.currentTarget.open)
                  setCloseFoldRound((round) => round + 1);
              }}
            >
              <summary className="button button-primary">
                Cerrar reunión
              </summary>
              <LiveCloseConfirm
                key={closeFoldRound}
                disabled={pending || !online}
                onConfirm={() => void operate("close")}
              />
            </details>
          )}
          {snapshot.status === "ready" && !canStartClose ? (
            <p className="muted" data-testid="live-lead-note">
              Solo el Coordinador de reunión o Admin puede iniciar la reunión.
            </p>
          ) : snapshot.status === "ready" && canTake === false ? (
            <p role="status">
              Para iniciar tenés que estar confirmado en esta reunión.{" "}
              <Link href="/bandeja?tab=responder" className="link-action">
                Ver mis pendientes
              </Link>
            </p>
          ) : snapshot.status === "ready" ? (
            confirmStart ? (
              <LiveStartConfirm
                summary={prestartSummary(snapshot.confirmations)}
                answersHref={answersHref}
                disabled={pending || !online || !snapshot.blocks.length}
                onCancel={() => setConfirmStart(false)}
                onConfirm={() => {
                  setConfirmStart(false);
                  void operate("start");
                }}
              />
            ) : (
              <Button
                disabled={pending || !online || !snapshot.blocks.length}
                onClick={() => setConfirmStart(true)}
              >
                Iniciar reunión
              </Button>
            )
          ) : !online && advance ? (
            <Button disabled>Esperando conexión…</Button>
          ) : (
            advance
          )}
        </section>
      )}
      <LiveDialog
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
        open={dialog === "interrupt"}
        title="Interrumpir jornada"
        description="La jornada se detiene y se avisa a las personas asignadas. Se conservan las actividades realizadas y sus tiempos; las que no empezaron quedan como no realizadas. Si otra persona controla el vivo, primero se le pregunta si la actividad en curso terminó o se interrumpió."
        onClose={() => setDialog(null)}
      >
        <Button
          variant="outline"
          disabled={pending || !online}
          onClick={() => {
            void interrupt("request");
            setDialog(null);
          }}
        >
          Pedir la interrupción
        </Button>
      </LiveDialog>
      <LiveDialog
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
      {stage && (
        <LiveStageView
          stageDialog={stageDialog}
          closeStage={closeStage}
          snapshot={snapshot}
          now={now}
          view={view}
          menu={menu}
          advance={advance}
          holdsControl={holdsControl}
        />
      )}
    </>
  );
}
