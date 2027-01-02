import { Button } from "@/components/ui/button";

// Someone else leads the live: watch, or take over. Taking needs the network,
// so offline the buttons are disabled and the reason is on screen.
export function TakeControl({
  online,
  pending,
  confirming,
  controllerName,
  error = null,
  canTake = null,
  isSubstitute = false,
  onAsk,
  onCancel,
  onConfirm,
}: {
  online: boolean;
  pending: boolean;
  confirming: boolean;
  controllerName: string | null;
  // The server's refusal, shown here and not only in the page banner.
  error?: string | null;
  // false: the server would refuse (not confirmed, controller still active, ...).
  canTake?: boolean | null;
  /** This person was chosen as the substitute of who leads. */
  isSubstitute?: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const reason = !online && (
    <p className="muted" role="status">
      Sin conexión: no se puede tomar el control hasta que vuelva la red.
    </p>
  );
  const refusal = error && (
    <p role="alert" className="notice error">
      {error}
    </p>
  );
  if (canTake === false && !confirming)
    return (
      <p role="status">
        {controllerName ?? "Otra persona"} tiene el control: podés mirar, no
        avanzar.{" "}
        {isSubstitute
          ? "Sos suplente: si pierde la señal y confirmaste que venís, vas a poder tomarlo."
          : "Podrás tomarlo si quedás confirmado en esta reunión o si pierde la señal."}
      </p>
    );
  return confirming ? (
    <>
      <p>
        ¿Tomar el control? La otra persona dejará de poder avanzar la reunión.
      </p>
      {reason}
      {refusal}
      <Button
        disabled={pending || !online}
        aria-busy={pending || undefined}
        onClick={onConfirm}
      >
        {pending ? "Tomando el control…" : "Sí, tomar el control"}
      </Button>{" "}
      {!pending && (
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
      )}
    </>
  ) : (
    <>
      <p role="status">
        {controllerName ?? "Otra persona"} tiene el control: podés mirar, no
        avanzar.
      </p>
      {reason}
      {refusal}
      <Button variant="outline" disabled={!online} onClick={onAsk}>
        Tomar el control
      </Button>
    </>
  );
}
