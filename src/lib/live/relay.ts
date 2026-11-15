import type { LiveRelay } from "./model";

// Texto del aviso cuando la consola que controla dejó de dar señal.
export function lostMessage(name: string | null, seconds: number) {
  const who = name ?? "Quien controlaba";
  const since =
    seconds < 120 ? `${seconds} s` : `${Math.floor(seconds / 60)} min`;
  return `${who} perdió la conexión hace ${since}`;
}

export type RelayNotice =
  | { kind: "unknown" }
  | { kind: "none" }
  | { kind: "mine" }
  | { kind: "other" }
  | {
      kind: "lost";
      text: string;
      highlighted: boolean;
      // The control is offered to the substitute (30 to 60 s of silence).
      offered: boolean;
      substituteName: string | null;
      offerSecondsLeft: number | null;
    };

// Segundos que le quedan a una cesión ofrecida: los de la lectura menos lo que
// pasó desde entonces, sin bajar de 0 (VIVO-9).
export function secondsLeftNow(secondsLeft: number, elapsedMs: number) {
  return Math.max(0, secondsLeft - Math.floor(elapsedMs / 1000));
}

// `elapsedMs` es lo que pasó desde que se leyó el estado: los segundos del
// aviso siguen corriendo, pero que haya aviso lo decide siempre el servidor.
export function relayNotice(
  relay: LiveRelay | null,
  elapsedMs: number,
): RelayNotice {
  if (!relay) return { kind: "unknown" };
  if (!relay.hasController) return { kind: "none" };
  if (relay.isMe) return { kind: "mine" };
  if (!relay.lost) return { kind: "other" };
  const seconds = (relay.silentSeconds ?? 0) + Math.floor(elapsedMs / 1000);
  return {
    kind: "lost",
    text: lostMessage(relay.controllerName ?? null, seconds),
    highlighted: relay.isSubstitute,
    offered: relay.offerActive,
    substituteName: relay.substituteName,
    offerSecondsLeft:
      relay.offerSecondsLeft === null
        ? null
        : Math.max(0, relay.offerSecondsLeft - Math.floor(elapsedMs / 1000)),
  };
}

// Señal de vida: se manda enseguida y luego cada `intervalMs`, nunca dos a la
// vez, y un fallo de red se ignora (el próximo intento vuelve a probar).
export function startHeartbeat(options: {
  send: () => Promise<LiveRelay | null>;
  onResult?: (relay: LiveRelay) => void;
  intervalMs: number;
  canSend: () => boolean;
}) {
  let inFlight = false;
  let stopped = false;
  const beat = async () => {
    if (stopped || inFlight || !options.canSend()) return;
    inFlight = true;
    try {
      const result = await options.send();
      if (result && !stopped) options.onResult?.(result);
    } catch {
      // Sin red: el aviso lo ven las demás consolas; acá se reintenta.
    } finally {
      inFlight = false;
    }
  };
  void beat();
  const timer = setInterval(() => void beat(), options.intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
