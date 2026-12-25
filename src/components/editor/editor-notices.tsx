"use client";
import { Button } from "@/components/ui/button";

/** Why the last operation failed, and the way out when reloading is it. */
export function EditorErrorNotice({
  error,
  conflict,
  dirty,
  unconfirmed,
}: {
  error: string;
  conflict: boolean;
  dirty: boolean;
  unconfirmed: boolean;
}) {
  // With an unconfirmed save or somebody else's version, reloading is the way to see what is stored.
  return (
    error && (
      <div className="notice error" role="alert">
        <p>{error}</p>
        {conflict && dirty && (
          <p>Lo que cambiaste acá se pierde al recargar.</p>
        )}
        {(unconfirmed || conflict) && (
          <div className="meeting-row-actions">
            <Button variant="outline" onClick={() => window.location.reload()}>
              {conflict ? "Recargar" : "Recargar para comprobar"}
            </Button>
          </div>
        )}
      </div>
    )
  );
}

/** The local copy of unsaved changes found on this device. */
export function BackupOfferNotice({
  onRestore,
  onDiscard,
}: {
  onRestore: () => Promise<void>;
  onDiscard: () => void;
}) {
  return (
    <div className="notice" role="status">
      <p>Recuperamos cambios sin guardar de tu última sesión.</p>
      <div className="meeting-row-actions">
        <Button onClick={() => void onRestore()}>Restaurar</Button>
        <Button variant="outline" onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </div>
  );
}

/** A local copy that can no longer be restored: somebody else saved. */
export function BackupStaleNotice({ onDiscard }: { onDiscard: () => void }) {
  return (
    <div className="notice" role="status">
      <p>Otra persona guardó cambios; tu copia no se puede restaurar.</p>
      <div className="meeting-row-actions">
        <Button variant="outline" onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </div>
  );
}
