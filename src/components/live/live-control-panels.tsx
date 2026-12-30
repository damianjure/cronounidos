"use client";
// Who has the control: taking it, answering a hand-over and losing it.
import { AlertTriangle, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TakeControl } from "@/components/live/take-control";
import type { LiveControl, LiveRelay, LiveSnapshot } from "@/lib/live/model";
import { firstName } from "@/lib/home-admin";
import { relayNotice, secondsLeftNow } from "@/lib/live/relay";
import type { LiveView } from "./live-view";
import type { useLiveCommands } from "./use-live-commands";

type Commands = ReturnType<typeof useLiveCommands>;

export function LiveControlPanels({
  snapshot,
  view,
  now,
  online,
  pending,
  control,
  relay,
  relayReadAt,
  watching,
  canTake,
  confirmTake,
  setConfirmTake,
  controlError,
  changeControl,
  answerHandover,
  understoodLoss,
  understoodOutcome,
  handOver,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  now: number;
  online: boolean;
  pending: boolean;
  control: LiveControl | null;
  relay: LiveRelay | null;
  relayReadAt: number;
  watching: boolean;
  canTake: boolean | null;
  confirmTake: boolean;
  setConfirmTake: Commands["setConfirmTake"];
  controlError: string | null;
  changeControl: Commands["changeControl"];
  answerHandover: Commands["answerHandover"];
  understoodLoss: Commands["understoodLoss"];
  understoodOutcome: Commands["understoodOutcome"];
  handOver: Commands["handOver"];
}) {
  const { finished } = view;
  const ended = relay?.handover.outcome ? relay.handover : null;
  const asked = firstName(ended?.toName) ?? "La persona";
  const lostNotice = relayNotice(
    relay,
    relay && relayReadAt ? now - relayReadAt : 0,
  );
  return (
    <>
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
                isSubstitute={relay?.isSubstitute}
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
      {/* In the flow, above the clock: it never covers it nor the next button. */}
      {snapshot.canOperate && snapshot.status === "running" && ended && (
        <section
          className="notice live-control-offer"
          aria-label="Respuesta a la cesión"
          data-testid="live-handover-outcome"
        >
          <p role="status">
            {ended.outcome === "declined"
              ? `${asked} no puede tomar el control ahora. Seguís vos.`
              : `${asked} no respondió a tiempo. Seguís con el control.`}
          </p>
          <Button
            disabled={pending || !online || !ended.toUserId}
            onClick={() => void handOver(ended.toUserId ?? "")}
          >
            Ofrecer de nuevo
          </Button>
          <Button
            variant="outline"
            disabled={pending || !online}
            onClick={() => void understoodOutcome()}
          >
            Entendido
          </Button>
        </section>
      )}
      {relay?.controlRevoked && (
        <section
          className="notice live-control-lost"
          role="alertdialog"
          aria-label="Ya no tenés el control"
          data-testid="live-control-revoked"
        >
          {relay.controlRevokedReason === "confirmation" ? (
            <p>
              <strong>Ya no tenés el control.</strong> Dejaste de estar
              confirmado en esta reunión. Ya no podés avanzar las actividades
              desde esta pantalla.
            </p>
          ) : (
            <p>
              <strong>Ya no tenés el control:</strong> te quitaron el permiso
              para operar el vivo.
            </p>
          )}
          <Button disabled={pending} onClick={() => void understoodLoss()}>
            Entendido
          </Button>
        </section>
      )}
    </>
  );
}
