import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  lostMessage,
  relayNotice,
  secondsLeftNow,
  startHeartbeat,
} from "@/lib/live/relay";
import type { LiveRelay } from "@/lib/live/model";

const base: LiveRelay = {
  hasController: true,
  isMe: false,
  takenAt: "2029-10-01T13:00:00.000Z",
  controllerName: "Ana",
  silentSeconds: 2,
  lost: false,
  substituteName: null,
  isSubstitute: false,
  offerActive: false,
  offerSecondsLeft: null,
  controlRevoked: false,
  controlRevokedReason: null,
  handover: {
    pending: false,
    toMe: false,
    byMe: false,
    toName: null,
    secondsLeft: 0,
    outcome: null,
    toUserId: null,
  },
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("texto del aviso con nombre y segundos", () => {
  expect(lostMessage("Ana", 40)).toBe("Ana perdió la conexión hace 40 s");
  expect(lostMessage("Ana", 125)).toBe("Ana perdió la conexión hace 2 min");
  expect(lostMessage(null, 31)).toBe(
    "Quien controlaba perdió la conexión hace 31 s",
  );
});

it("qué ve cada consola", () => {
  expect(relayNotice(null, 0)).toEqual({ kind: "unknown" });
  expect(relayNotice({ ...base, hasController: false }, 0).kind).toBe("none");
  expect(relayNotice({ ...base, isMe: true }, 0).kind).toBe("mine");
  expect(relayNotice(base, 0).kind).toBe("other");
  // El aviso aparece por lo que dijo el servidor, y los segundos siguen corriendo.
  const lost = relayNotice({ ...base, lost: true, silentSeconds: 38 }, 3000);
  expect(lost).toMatchObject({
    kind: "lost",
    text: "Ana perdió la conexión hace 41 s",
    highlighted: false,
  });
  expect(
    relayNotice(
      { ...base, lost: true, silentSeconds: 38, isSubstitute: true },
      0,
    ),
  ).toMatchObject({ kind: "lost", highlighted: true });
});

it("E15: el ofrecimiento al suplente se ve distinto para él y para los demás, y su cuenta regresiva sigue corriendo", () => {
  const offered = {
    ...base,
    lost: true,
    silentSeconds: 40,
    substituteName: "Pedro",
    offerActive: true,
    offerSecondsLeft: 20,
  };
  expect(relayNotice({ ...offered, isSubstitute: true }, 0)).toMatchObject({
    kind: "lost",
    highlighted: true,
    offered: true,
  });
  expect(relayNotice(offered, 5000)).toMatchObject({
    offered: true,
    highlighted: false,
    substituteName: "Pedro",
    offerSecondsLeft: 15,
  });
  expect(
    relayNotice({ ...offered, offerActive: false, offerSecondsLeft: null }, 0),
  ).toMatchObject({ offered: false, offerSecondsLeft: null });
});

it("la señal se manda enseguida y cada pocos segundos, sin solaparse", async () => {
  let release: () => void = () => {};
  const send = vi.fn(
    () => new Promise<LiveRelay | null>((r) => (release = () => r(base))),
  );
  const stop = startHeartbeat({ send, intervalMs: 5000, canSend: () => true });
  expect(send).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(10000);
  expect(send).toHaveBeenCalledTimes(1); // la anterior sigue en vuelo
  release();
  await vi.advanceTimersByTimeAsync(5000);
  expect(send).toHaveBeenCalledTimes(2);
  stop();
  release();
  await vi.advanceTimersByTimeAsync(20000);
  expect(send).toHaveBeenCalledTimes(2);
});

it("sin red no manda ni rompe, y retoma al volver", async () => {
  let online = false;
  const send = vi.fn(async (): Promise<LiveRelay | null> => {
    throw new Error("network");
  });
  const onResult = vi.fn();
  const stop = startHeartbeat({
    send,
    onResult,
    intervalMs: 5000,
    canSend: () => online,
  });
  await vi.advanceTimersByTimeAsync(15000);
  expect(send).not.toHaveBeenCalled();
  online = true;
  await vi.advanceTimersByTimeAsync(5000); // falla pero no explota
  expect(send).toHaveBeenCalledTimes(1);
  expect(onResult).not.toHaveBeenCalled();
  send.mockResolvedValue({ ...base, isMe: true });
  await vi.advanceTimersByTimeAsync(5000);
  expect(onResult).toHaveBeenCalledWith(
    expect.objectContaining({ isMe: true }),
  );
  stop();
});

it("E15 T8: el aviso «Ya no tenés el control» llega en el relay y sin él no se muestra", async () => {
  const { liveRelay } = await import("@/lib/live/model");
  const { controlRevoked: _drop, ...rest } = base;
  void _drop;
  expect(liveRelay.parse(rest).controlRevoked).toBe(false);
  expect(
    liveRelay.parse({ ...rest, controlRevoked: true }).controlRevoked,
  ).toBe(true);
});

it("E15 T9: la cesión pendiente llega en el relay y sin ella no hay oferta", async () => {
  const { liveRelay } = await import("@/lib/live/model");
  const { handover: _drop, ...rest } = base;
  void _drop;
  expect(liveRelay.parse(rest).handover).toMatchObject({
    pending: false,
    toMe: false,
    byMe: false,
    secondsLeft: 0,
  });
  expect(
    liveRelay.parse({
      ...rest,
      handover: {
        pending: true,
        toMe: true,
        byMe: false,
        toName: "Rita",
        secondsLeft: 90,
      },
    }).handover,
  ).toMatchObject({ pending: true, toMe: true, secondsLeft: 90 });
});

it("E15 T10: el relay dice por qué se perdió el control", async () => {
  const { liveRelay } = await import("@/lib/live/model");
  expect(
    liveRelay.parse({
      ...base,
      controlRevoked: true,
      controlRevokedReason: "confirmation",
    }).controlRevokedReason,
  ).toBe("confirmation");
  const { controlRevokedReason: _d, ...rest } = base;
  void _d;
  expect(liveRelay.parse(rest).controlRevokedReason).toBeNull();
});

it("la cuenta de la cesión baja con el reloj y no pasa de 0 (VIVO-9)", () => {
  expect(secondsLeftNow(120, 0)).toBe(120);
  expect(secondsLeftNow(120, 4999)).toBe(116);
  expect(secondsLeftNow(120, 5000)).toBe(115);
  expect(secondsLeftNow(3, 9000)).toBe(0);
});
