// How the live console keeps itself up to date: polling, Realtime,
// reconnection, late answers, the life signal and what unmounting must stop.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  advanced,
  answer,
  browser,
  console_,
  deferred,
  install,
  MEETING,
  noParts,
  uninstall,
  world,
} from "./helpers/live-host";

beforeEach(install);
afterEach(uninstall);

const channel = (prefix: string) => {
  const found = world.channels.find((c) => c.name.startsWith(prefix));
  if (!found) throw new Error(`No channel ${prefix}`);
  return found;
};
const realtime = () => channel("meeting-live-pg:");
const broadcast = () => channel(`meeting-live:${MEETING}`);
const reads = () => world.read.mock.calls.length;

it("reads once on mount and then every 10 s without Realtime", async () => {
  const screen = await console_();
  expect(reads()).toBe(1);
  await screen.advance(30_000);
  expect(reads()).toBe(4);
  expect(screen.text()).toContain("Actualización cada 10 s");
});

it("does not read while the tab is hidden", async () => {
  const screen = await console_();
  browser.visibility("hidden");
  await screen.advance(60_000);
  expect(reads()).toBe(1);
});

it("with Realtime healthy reads every 45 s and only replacements between", async () => {
  const screen = await console_();
  realtime().status!("SUBSCRIBED");
  await screen.settle();
  expect(screen.text()).toContain("En línea");
  const replacements = world.replacements.mock.calls.length;
  await screen.advance(40_000);
  expect(reads()).toBe(1);
  expect(world.replacements.mock.calls.length).toBe(replacements + 4);
  await screen.advance(10_000);
  expect(reads()).toBe(2);
});

it("goes back to polling every 10 s when the channel fails", async () => {
  const screen = await console_();
  realtime().status!("SUBSCRIBED");
  await screen.settle();
  realtime().status!("CHANNEL_ERROR");
  await screen.settle();
  expect(screen.text()).toContain("Actualización cada 10 s");
  await screen.advance(10_000);
  expect(reads()).toBe(2);
});

it("a Realtime change reads again after its jitter", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const screen = await console_();
  realtime().handlers.postgres_changes();
  await screen.advance(1_000);
  expect(reads()).toBe(1);
  await screen.advance(500);
  expect(reads()).toBe(2);
});

it("a broadcast reads again only when it announces something newer", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const screen = await console_();
  // The whole payload the database trigger sends; a partial one is ignored.
  const announce = (version: number) =>
    broadcast().handlers.live_state({
      payload: {
        version,
        status: "running",
        activeBlockId: null,
        serverNow: "2099-11-01T13:05:00Z",
        startedAt: "2099-11-01T13:00:00Z",
      },
    });
  announce(3);
  await screen.advance(500);
  expect(reads()).toBe(1);
  announce(4);
  await screen.advance(500);
  expect(reads()).toBe(2);
  broadcast().handlers.live_control();
  await screen.advance(500);
  expect(reads()).toBe(3);
});

it("says it is offline and reads again when the network comes back", async () => {
  const screen = await console_();
  browser.online(false);
  browser.emit("offline");
  await screen.settle();
  expect(screen.labelled("Sin conexión")).toBeDefined();
  expect(screen.button("Esperando conexión…").props.disabled).toBe(true);
  await screen.advance(10_000);
  expect(reads()).toBe(1);
  browser.online(true);
  browser.emit("online");
  await screen.settle();
  expect(reads()).toBe(2);
  expect(screen.labelled("Sin conexión")).toBeUndefined();
});

it("reads as soon as the server is reachable again", async () => {
  world.reachability = "unreachable";
  const screen = await console_();
  expect(screen.labelled("Sin conexión")).toBeDefined();
  const before = reads();
  world.reachability = "reachable";
  screen.rerender();
  await screen.settle();
  expect(reads()).toBe(before + 1);
});

it("keeps what it shows when a read fails, and says so", async () => {
  const screen = await console_();
  world.read.mockRejectedValueOnce(new Error("network"));
  await screen.advance(10_000);
  expect(screen.labelled("Sin conexión")).toBeDefined();
  expect(screen.nowHeading()).toBe("Apertura");
  await screen.advance(10_000);
  expect(screen.labelled("Sin conexión")).toBeUndefined();
  expect(screen.alert()).toBeNull();
});

it("«Reintentar conexión» asks the server and says it is still down", async () => {
  const screen = await console_();
  world.read.mockRejectedValue(new Error("network"));
  await screen.advance(10_000);
  const before = reads();
  await screen.press("Reintentar conexión");
  expect(world.recheck).toHaveBeenCalledTimes(1);
  expect(reads()).toBe(before + 1);
  expect(screen.text()).toContain("Todavía no hay conexión.");
});

it("ignores an older read that answers after a newer one", async () => {
  const screen = await console_();
  const slow = deferred<unknown>();
  world.read.mockReturnValueOnce(slow.promise);
  await screen.advance(10_000);
  world.read.mockImplementationOnce(async () => answer(advanced()));
  browser.emit("focus");
  await screen.settle();
  expect(screen.nowHeading()).toBe("Prédica");
  slow.resolve(answer({ version: 5 }));
  await screen.settle();
  expect(screen.nowHeading()).toBe("Prédica");
});

it("never goes back to an older version of the meeting", async () => {
  const screen = await console_();
  world.read.mockImplementationOnce(async () => answer(advanced()));
  await screen.advance(10_000);
  expect(screen.nowHeading()).toBe("Prédica");
  await screen.advance(10_000);
  expect(screen.nowHeading()).toBe("Prédica");
});

it("the controller sends a life signal every 5 s", async () => {
  world.parts = {
    ...noParts(),
    control: { hasController: true, isMe: true, takenAt: null },
  };
  const screen = await console_();
  world.rpc.mockClear();
  await screen.advance(15_000);
  expect(world.rpc.mock.calls).toEqual(
    Array(3).fill(["live_heartbeat", { p_meeting: MEETING }]),
  );
});

it("who does not control watches the relay every 5 s", async () => {
  const screen = await console_();
  world.rpc.mockClear();
  await screen.advance(10_000);
  expect(world.rpc.mock.calls).toEqual(
    Array(2).fill(["get_live_relay", { p_meeting: MEETING }]),
  );
});

it("sends no life signal when the meeting is not running", async () => {
  const screen = await console_({ status: "ready" });
  await screen.advance(20_000);
  expect(world.rpc).not.toHaveBeenCalled();
});

it("unmounting stops reads, signals, listeners, timers and channels", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  world.parts = {
    ...noParts(),
    control: { hasController: true, isMe: true, takenAt: null },
  };
  const screen = await console_();
  // A read is waiting out its jitter when the screen closes.
  realtime().handlers.postgres_changes();
  screen.unmount();
  const [before, signals] = [reads(), world.rpc.mock.calls.length];
  browser.emit("focus");
  browser.emit("online");
  await vi.advanceTimersByTimeAsync(120_000);
  expect(reads()).toBe(before);
  expect(world.rpc.mock.calls.length).toBe(signals);
  expect(browser.listenerCount()).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  expect(world.channels).toHaveLength(2);
  expect(world.channels.every((c) => c.removed)).toBe(true);
});
