"use client";
import {
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { LiveReplacements } from "./live-replacements";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { topLayerHost } from "@/components/ui/confirm-dialog";
import { AccessDenied } from "@/components/access-denied";
import { type LiveSnapshot } from "@/lib/live/model";
import { otherDayStartWarning } from "@/lib/live/presentation";
import { canActAsController } from "@/lib/live/model";
import { interruptionView } from "@/lib/live/interruption";
import { pendingChangesView } from "@/lib/live/pending-changes";
import { LyricsUpdatedSignal } from "@/components/live/lyrics-updated-signal";
import { useLiveSync } from "./use-live-sync";
import { LiveProgramChanges } from "./live-program-changes";
import { LiveResume } from "./live-resume";
import { LiveActionBar } from "./live-action-bar";
import { LiveDialogs, type LiveDialogName } from "./live-dialogs";
import { LiveHeader } from "./live-header";
import { LiveControlPanels } from "./live-control-panels";
import { LiveOwnPosts } from "./live-own-posts";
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
import { useBlockSongs } from "./use-block-songs";
import { useWorshipSongs } from "./use-worship-songs";
import { liveMenu, type LiveMenuAction } from "@/lib/live/menu";
import { LiveAnnouncer } from "@/components/live/live-announcer";
import { liveAnnouncement } from "@/lib/live/announcement";
import { useWakeLock } from "./use-wake-lock";
import { readLiveCandidates } from "@/lib/live-actions";
export function LiveConsole({
  initial,
  initialReplacements = [],
  canStaffMeeting = false,
  answersHref = `/cronograma/${initial.meetingId}/personas`,
}: {
  initial: LiveSnapshot;
  initialReplacements?: LiveReplacementSummary[] | null;
  canStaffMeeting?: boolean;
  answersHref?: string;
}) {
  // Reading, clock, Realtime and reconnection live in useLiveSync, the commands
  // in useLiveCommands; this component wires them and lays out the screen.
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
    replacementsStale,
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
    understoodOutcome,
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
  const [dialog, setDialog] = useState<LiveDialogName>(null);
  const [dialogHost, setDialogHost] = useState<HTMLElement | null>(null);
  const screenAwake = useWakeLock(snapshot?.status === "running");
  const { stage, setStage, stageDialog, stageTrigger, closeStage, keepStage } =
    useStageView();
  useLiveRelaySignals({
    meetingId: initial.meetingId,
    snapshot,
    control,
    applyRelay,
    mounted,
    supabase,
  });
  function openDialog(name: LiveDialogName) {
    keepStage();
    setDialogHost(topLayerHost());
    setDialog(name);
  }
  // A dialog drawn inside the stage view cannot outlive it.
  function leaveStage() {
    setDialog(null);
    closeStage();
  }
  function chooseMenuAction(action: LiveMenuAction) {
    if (action === "stage") setStage(true);
    else if (action === "sync") void refresh();
    else if (action === "finish_block" || action === "previous")
      void operate(action);
    else if (action === "handover") {
      loadCandidates(readLiveCandidates, setCandidates);
      openDialog("handover");
    } else openDialog(action);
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
      <summary>Interrumpir reunión</summary>
      <p>
        La reunión se detiene y se avisa a las personas asignadas. Se conservan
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
    canGoBack: Boolean(snapshot.previousStep),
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
  const actionBar = (onStage: boolean) => (
    <LiveActionBar
      snapshot={snapshot}
      view={view}
      menu={menu}
      online={online}
      pending={pending}
      canTake={canTake}
      startWarning={startWarning}
      chooseMenuAction={chooseMenuAction}
      closeFoldRound={closeFoldRound}
      setCloseFoldRound={setCloseFoldRound}
      confirmStart={confirmStart}
      setConfirmStart={setConfirmStart}
      operate={operate}
      advance={advance}
      onStage={onStage}
    />
  );
  // Above «Ahora» while it matters; once closed, the summary goes first.
  const stageMessage = snapshot.stageMessage && (
    <p className="notice live-stage-message" role="status">
      Mensaje en escenario: «{snapshot.stageMessage.body}»
    </p>
  );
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
        understoodOutcome={understoodOutcome}
        handOver={handOver}
      />
      <div className="live-layout">
        <div className="live-primary">
          {!view.finished && stageMessage}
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
          {snapshot.status === "running" && (
            <LiveOwnPosts meetingId={snapshot.meetingId} />
          )}
          {view.finished && stageMessage}
        </div>
        <div className="live-side">
          {showsLiveReplacements(snapshot.status) && (
            <LiveReplacements
              meetingId={snapshot.meetingId}
              replacements={replacements}
              stale={replacementsStale}
              canManageNow={canStaffMeeting && snapshot.status === "running"}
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
        <LiveProgramChanges
          changes={changes}
          pendingChanges={pendingChanges}
          pending={pending}
          online={online}
          applyChanges={applyChanges}
        />
      )}
      {interrupted.kind === "interrupted" &&
        (snapshot.canOperate || snapshot.canLead) && (
          <p
            className="notice live-kept"
            role="status"
            data-testid="live-interrupted"
          >
            Las actividades realizadas y sus tiempos se conservan.
          </p>
        )}
      {interrupted.kind === "interrupted" &&
        snapshot.canLead &&
        resumeOptions && (
          <LiveResume
            resumeOptions={resumeOptions}
            resumeChoice={resumeChoice}
            setResumeChoice={setResumeChoice}
            resumeMinutes={resumeMinutes}
            setResumeMinutes={setResumeMinutes}
            closeDayAck={closeDayAck}
            setCloseDayAck={setCloseDayAck}
            pending={pending}
            online={online}
            resume={resume}
            closeDay={closeDay}
          />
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
        <section
          className="live-actionbar live-actionbar-dark"
          aria-label="Interrumpir reunión"
        >
          {requestInterruption}
        </section>
      )}
      {operating && actionBar(false)}
      <LiveDialogs
        snapshot={snapshot}
        view={view}
        dialog={dialog}
        setDialog={setDialog}
        host={dialogHost}
        operating={operating}
        online={online}
        pending={pending}
        refresh={refresh}
        candidates={candidates}
        candidateError={candidateError}
        handOver={handOver}
        interrupt={interrupt}
        changeControl={changeControl}
        operate={operate}
      />
      {stage && (
        <LiveStageView
          stageDialog={stageDialog}
          closeStage={leaveStage}
          onCancel={(event) => {
            if (!dialog) return;
            event.preventDefault();
            setDialog(null);
          }}
          snapshot={snapshot}
          now={now}
          view={view}
          menu={menu}
          error={online && message ? message : null}
          actions={operating && actionBar(true)}
        />
      )}
    </>
  );
}
