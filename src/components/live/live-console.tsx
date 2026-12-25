"use client";
import {
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { LiveReplacements } from "./live-replacements";
import { TakeControl } from "@/components/live/take-control";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, LogOut, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessDenied } from "@/components/access-denied";
import { timeLabel } from "@/lib/date-label";
import { type LiveSnapshot } from "@/lib/live/model";
import { otherDayStartWarning, prestartSummary } from "@/lib/live/presentation";
import { canActAsController } from "@/lib/live/model";
import { relayNotice, secondsLeftNow } from "@/lib/live/relay";
import { interruptionView } from "@/lib/live/interruption";
import { pendingChangesView } from "@/lib/live/pending-changes";
import { LyricsUpdatedSignal } from "@/components/live/lyrics-updated-signal";
import { useLiveSync } from "./use-live-sync";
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
    timing,
    focus,
    active,
    next,
    finished,
    waiting,
    allDone,
    clock,
    nextName,
    notes,
    pendingAnswers,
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
  const lostNotice = relayNotice(
    relay,
    relay && relayReadAt ? now - relayReadAt : 0,
  );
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
      <div className="page-heading live-heading">
        <div>
          <h1>En vivo · {snapshot.title}</h1>
          {!snapshot.canOperate && (
            <p>
              <span className="pill live-readonly">Solo ver</span>
              <span className="visually-hidden">
                Para operar se necesita permiso de operación en vivo.
              </span>
            </p>
          )}
          <div className="live-meta">
            <p className="muted live-clock" data-waiting={waiting || undefined}>
              <time>{timeLabel(now, snapshot.timezone)}</time> ·{" "}
              {finished ? "cerró" : "termina"} {clock(timing.eta)}
            </p>
            <p
              className="live-sync"
              role="status"
              data-state={!online ? "offline" : realtime ? "live" : "polling"}
            >
              <span className="live-sync-dot" aria-hidden="true" />
              {!online
                ? "Sin conexión"
                : realtime
                  ? "En línea"
                  : "Actualización cada 10 s"}
              {screenAwake && (
                <span
                  className="live-awake"
                  role="img"
                  aria-label="Pantalla siempre encendida"
                  title="Pantalla siempre encendida"
                >
                  <Monitor size={14} aria-hidden="true" />
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="editor-toolbar">
          {!finished && !operating && (
            <Button
              ref={stageTrigger}
              className="live-stage-open"
              variant="outline"
              onClick={() => setStage(true)}
            >
              <Monitor size={20} aria-hidden="true" />
              <span className="live-stage-open-label">Vista escenario</span>
            </Button>
          )}
          <Link
            className="button button-outline live-toolbar-wide"
            href={`/cronograma/${snapshot.meetingId}/en-vivo`}
          >
            Reunión
          </Link>
          <Link className="button button-outline live-exit" href="/inicio">
            <LogOut size={20} aria-hidden="true" />
            Salir
          </Link>
        </div>
      </div>
      {!online && (
        <section
          className="live-offline"
          role="status"
          aria-label="Sin conexión"
          data-testid="live-offline"
        >
          <p>
            <strong>
              Sin conexión · lo que ves es de las{" "}
              {timeLabel(lastSyncAt, snapshot.timezone)}.
            </strong>{" "}
            {snapshot.canOperate && !finished
              ? "No podés avanzar hasta volver a conectarte."
              : "Se actualiza sola cuando vuelva la conexión."}
          </p>
          <Button
            variant="outline"
            disabled={retrying}
            onClick={() => void retryConnection()}
          >
            {retrying ? "Consultando…" : "Reintentar conexión"}
          </Button>
          {retryNote && <p role="status">{retryNote}</p>}
        </section>
      )}
      {message && online && (
        <p role="alert" className="notice error">
          {message}
        </p>
      )}
      {snapshot.status === "ready" && pendingAnswers > 0 && (
        <p className="live-prestart">
          <span>
            Antes de empezar: {prestartSummary(snapshot.confirmations)}
          </span>
          <Link className="button button-outline" href={answersHref}>
            Ver respuestas
          </Link>
        </p>
      )}
      {/* Who has the control goes before the program: an offer lasts 2 minutes. */}
      {snapshot.canOperate &&
        snapshot.status === "running" &&
        // An offer to this person is answered alone, without «Tomar el control».
        !(relay?.handover.pending && relay.handover.toMe) &&
        (watching || (control && !control.hasController && !finished)) && (
          <section
            className="notice live-control-panel"
            aria-label="Control del vivo"
          >
            {watching && lostNotice?.kind === "lost" ? (
              <div className="live-alert" data-tone="warn">
                <AlertTriangle size={20} aria-hidden="true" />
                <p role="alert">
                  {lostNotice.highlighted && <strong>Sos el suplente. </strong>}
                  {lostNotice.text}
                </p>
                {lostNotice.offered && lostNotice.highlighted ? (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("accept")}
                  >
                    Aceptar el control
                  </Button>
                ) : lostNotice.offered ? (
                  <p className="muted" role="status">
                    Se le ofreció el control a{" "}
                    {lostNotice.substituteName ?? "la persona suplente"}
                    {lostNotice.offerSecondsLeft !== null
                      ? `. Si no responde, podés tomarlo en ${lostNotice.offerSecondsLeft} s.`
                      : "."}
                  </p>
                ) : (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("take")}
                  >
                    Tomar el control
                  </Button>
                )}
                <p className="live-readonly">
                  <Eye size={16} aria-hidden="true" />
                  Solo ver hasta que aceptes el control
                </p>
              </div>
            ) : watching ? (
              <TakeControl
                online={online}
                pending={pending}
                confirming={confirmTake}
                controllerName={control?.controllerName ?? null}
                error={controlError}
                canTake={canTake}
                onAsk={() => setConfirmTake(true)}
                onCancel={() => setConfirmTake(false)}
                onConfirm={() => void changeControl("take")}
              />
            ) : control && !control.hasController && !finished ? (
              <div className="live-alert" data-tone="bad">
                <AlertTriangle size={20} aria-hidden="true" />
                <p role="alert">El vivo está sin controlador</p>
                {controlError && <p role="alert">{controlError}</p>}
                {canTake === false ? (
                  <p className="muted" role="status">
                    Para tomar el control tenés que estar confirmado en esta
                    reunión.
                  </p>
                ) : (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("take")}
                  >
                    Tomar el control
                  </Button>
                )}
              </div>
            ) : null}
          </section>
        )}
      {snapshot.canOperate &&
        snapshot.status === "running" &&
        relay?.handover.pending &&
        (relay.handover.toMe || relay.handover.byMe) && (
          <section
            className="notice live-control-offer"
            aria-label="Cesión del control"
            data-testid="live-handover-offer"
          >
            {relay.handover.toMe ? (
              <>
                <p role="status">
                  <strong>Te ofrecen el control del vivo.</strong>
                  {` Vence en ${secondsLeftNow(relay.handover.secondsLeft, relay && relayReadAt ? now - relayReadAt : 0)} s.`}
                </p>
                <Button
                  disabled={pending || !online}
                  onClick={() => void answerHandover("accept")}
                >
                  Aceptar el control
                </Button>
                <Button
                  variant="outline"
                  disabled={pending || !online}
                  onClick={() => void answerHandover("decline")}
                >
                  Ahora no
                </Button>
              </>
            ) : (
              <>
                <p role="status">
                  Esperando que {relay.handover.toName ?? "la persona"} acepte
                  el control. Seguís con el control hasta que lo haga.
                  {` Vence en ${secondsLeftNow(relay.handover.secondsLeft, relay && relayReadAt ? now - relayReadAt : 0)} s.`}
                </p>
                <Button
                  variant="outline"
                  disabled={pending || !online}
                  onClick={() => void answerHandover("decline")}
                >
                  Cancelar la cesión
                </Button>
              </>
            )}
          </section>
        )}
      {relay?.controlRevoked && (
        <section
          className="notice live-control-lost"
          role="alertdialog"
          aria-label="Ya no tenés el control"
          data-testid="live-control-revoked"
        >
          <p>
            <strong>Ya no tenés el control.</strong>{" "}
            {relay.controlRevokedReason === "confirmation"
              ? "Dejaste de estar confirmado en esta reunión."
              : "Se desactivó tu facultad de operar el vivo."}{" "}
            Ya no podés avanzar las actividades desde esta pantalla.
          </p>
          <Button disabled={pending} onClick={() => void understoodLoss()}>
            Entendido
          </Button>
        </section>
      )}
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
