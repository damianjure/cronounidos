"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { dateTimeLabel } from "@/lib/date-label";
import { sendLiveChanges } from "@/app/(interno)/en-vivo/[id]/actions";
import {
  type LiveChangeHistory,
  type LivePendingChanges,
} from "@/lib/live/model";
import { pendingChangesView } from "@/lib/live/pending-changes";

const KIND: Record<"sent" | "withdrawn" | "applied", string> = {
  sent: "Enviados al vivo",
  withdrawn: "Retirados (ya no hay diferencias)",
  applied: "Aplicados",
};

// Editor side of «Cambios durante el vivo»: Administración and the Responsable
// de Programa send what they last saved; whoever controls the live applies it.
export function LiveChangesPanel({
  meetingId,
  liveStatus,
  canSend,
  initial,
  history,
  timezone = "America/Argentina/Buenos_Aires",
}: {
  meetingId: string;
  liveStatus: "running" | "interrupted";
  canSend: boolean;
  initial: LivePendingChanges;
  history: LiveChangeHistory;
  timezone?: string;
}) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  if (!canSend) return null;
  const view = pendingChangesView(initial, liveStatus);
  async function send() {
    if (working) return;
    setWorking(true);
    setMessage("");
    try {
      const result = await sendLiveChanges(meetingId);
      if (!result.ok) setMessage(result.message);
      else router.refresh();
    } finally {
      setWorking(false);
    }
  }
  return (
    <section
      className="panel live-changes"
      aria-label="Cambios durante el vivo"
    >
      <h2>Cambios durante el vivo</h2>
      {view.show ? (
        <>
          <p role="status">
            <strong>Enviados al controlador, pendientes de aplicar.</strong>{" "}
            {initial.sentByName ? `Los envió ${initial.sentByName}. ` : ""}
            Los equipos siguen viendo el programa anterior hasta que se
            apliquen.
          </p>
          <ul>
            {view.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="muted">
          La reunión ya empezó. Lo que guardes acá no cambia el vivo hasta que
          lo envíes y quien controla lo aplique.
        </p>
      )}
      <p className="muted">
        Se envía lo último que guardaste. Guardá antes de enviar.
      </p>
      <Button disabled={working} onClick={() => void send()}>
        Enviar cambios al vivo
      </Button>
      {message && (
        <p role="alert" className="notice">
          {message}
        </p>
      )}
      {history.length > 0 && (
        <details>
          <summary>Historial de cambios al vivo</summary>
          <ol className="member-list">
            {history.map((e, i) => (
              <li key={`${e.at}-${i}`}>
                {KIND[e.kind]}
                {e.byName ? ` por ${e.byName}` : ""} ·{" "}
                <time dateTime={e.at}>{dateTimeLabel(e.at, timezone)}</time>
                {e.kind === "applied" && e.includeCurrent
                  ? " · con la actividad en curso"
                  : ""}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
