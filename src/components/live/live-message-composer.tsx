"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QUICK_MESSAGES } from "@/lib/live/model";
import { clearLiveMessage, sendLiveMessage } from "@/lib/live-actions";
type Team = { id: string; name: string };
// Messages from the live console: to the stage view, to every assigned
// team, or to one team. Only rendered for operators.
export function LiveMessageComposer({
  meetingId,
  teams,
  stageMessage,
  disabled,
  onChange,
}: {
  meetingId: string;
  teams: Team[];
  stageMessage: string | null;
  disabled: boolean;
  onChange: () => void;
}) {
  const [target, setTarget] = useState("stage");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const team = teams.find((t) => t.id === target);
  const label =
    target === "stage"
      ? "Mostrar en escenario"
      : `Enviar a ${team ? team.name : "todos los equipos"}`;
  const hint =
    target === "stage"
      ? "Se ve en la vista escenario hasta que lo quites o lo reemplaces."
      : team
        ? "Llega a su Responsable y a quienes tienen puesto en esta reunión, si tienen la app abierta."
        : "Llega a quienes tienen puesto en esta reunión y a los Responsables de sus equipos, si tienen la app abierta.";
  async function send() {
    setBusy(true);
    setStatus("");
    try {
      const result = await sendLiveMessage({
        meetingId,
        target: target === "stage" || target === "all" ? target : "team",
        teamId: team ? team.id : null,
        body,
      });
      if (result.ok) {
        setBody("");
        setStatus(
          target === "stage" ? "Mensaje en escenario." : "Mensaje enviado.",
        );
        onChange();
      } else setStatus(result.message);
    } finally {
      setBusy(false);
    }
  }
  async function clear() {
    setBusy(true);
    try {
      const result = await clearLiveMessage(meetingId);
      setStatus(result.ok ? "Mensaje quitado del escenario." : result.message);
      if (result.ok) onChange();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="live-compose">
      <fieldset>
        <legend>Para</legend>
        <div className="live-targets">
          {[
            { id: "stage", name: "Escenario" },
            { id: "all", name: "Todos los equipos" },
            ...teams,
          ].map((t) => (
            <label key={t.id}>
              <input
                type="radio"
                name="live-message-target"
                value={t.id}
                checked={target === t.id}
                onChange={() => setTarget(t.id)}
              />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="live-quick" aria-label="Mensajes rápidos" role="group">
        {QUICK_MESSAGES.map((quick) => (
          <Button
            key={quick}
            type="button"
            variant="outline"
            onClick={() => setBody(quick)}
          >
            {quick}
          </Button>
        ))}
      </div>
      <label className="field">
        Mensaje
        <input
          maxLength={80}
          aria-describedby="live-message-help"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <p id="live-message-help" className="muted">
        {body.length}/80 · {hint}
      </p>
      <Button
        disabled={disabled || busy || !body.trim()}
        onClick={() => void send()}
      >
        {label}
      </Button>
      <p role="status" aria-live="polite" className="muted">
        {status}
      </p>
      {stageMessage && (
        <p className="live-current">
          En escenario ahora: «{stageMessage}»{" "}
          <Button
            variant="outline"
            disabled={disabled || busy}
            onClick={() => void clear()}
          >
            Quitar del escenario
          </Button>
        </p>
      )}
    </div>
  );
}
