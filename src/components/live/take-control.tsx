import { Button } from "@/components/ui/button";

// Someone else leads the live: watch, or take over. Taking needs the network,
// so offline the buttons are disabled and the reason is on screen.
export function TakeControl({
  online,
  pending,
  confirming,
  controllerName,
  onAsk,
  onCancel,
  onConfirm,
}: {
  online: boolean;
  pending: boolean;
  confirming: boolean;
  controllerName: string | null;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const reason = !online && (
    <p className="muted" role="status">
      Sin conexión: no se puede tomar el control hasta que vuelva la red.
    </p>
  );
  return confirming ? (
    <>
      <p>
        ¿Tomar el control? La otra persona dejará de poder avanzar la reunión.
      </p>
      {reason}
      <Button disabled={pending || !online} onClick={onConfirm}>
        Sí, tomar el control
      </Button>{" "}
      <Button variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
    </>
  ) : (
    <>
      <p role="status">
        {controllerName ?? "Otra persona"} tiene el control: podés mirar, no
        avanzar.
      </p>
      {reason}
      <Button variant="outline" disabled={!online} onClick={onAsk}>
        Tomar el control
      </Button>
    </>
  );
}
