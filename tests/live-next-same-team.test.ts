// Owner, 29/12/2026: «Ahora» and «Sigue» are never the same color. When both
// activities belong to one team, «Sigue» wears its color in light.
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  console_,
  install,
  rawSnapshot,
  uninstall,
  world,
} from "./helpers/live-host";
import { findAll, type Node } from "./helpers/hook-host";

beforeEach(install);
afterEach(uninstall);

const band = (nodes: Node[], name: string) =>
  findAll(nodes, (n) =>
    String(n.props.className ?? "")
      .split(" ")
      .includes(name),
  )[0]!;

/** «Ahora» and «Sigue» of the console, and the same two of the stage. */
async function bands(over: Record<string, unknown> = {}) {
  const screen = await console_(over);
  const pair = (nodes: Node[]) => ({
    now: band(nodes, "live-now").props["data-team"],
    next: band(nodes, "live-next").props["data-team"],
    same: band(nodes, "live-next").props["data-same-team"],
  });
  const desk = pair(screen.all(() => true));
  await screen.call(screen.stubs("LiveActionsMenu")[0]!, "onSelect", "stage");
  return {
    desk,
    stage: pair([screen.all((n) => n.type === "dialog")[0]!]),
  };
}

/** The meeting of the helper with other names for «Ahora» and «Sigue». */
const named = (now: string, next: string) => {
  const [first, second, ...rest] = rawSnapshot().blocks;
  return {
    blocks: [{ ...first, name: now }, { ...second, name: next }, ...rest],
  };
};

it("two activities of one team: «Sigue» is told apart in both screens", async () => {
  const both = await bands();
  expect(both.desk).toEqual({ now: 3, next: 3, same: true });
  expect(both.stage).toEqual(both.desk);
});

it("of different teams, each one keeps its own color", async () => {
  const both = await bands(named("Apertura", "Alabanza"));
  expect(both.desk.next).not.toBe(both.desk.now);
  expect(both.desk.same).toBeUndefined();
  expect(both.stage).toEqual(both.desk);
});

it("two pauses in a row, with no team, are told apart too", async () => {
  const both = await bands(named("Café", "Almuerzo"));
  expect(both.desk).toEqual({ now: "none", next: "none", same: true });
  expect(both.stage).toEqual(both.desk);
});

it("before the start there is no «Ahora» to be told apart from", async () => {
  const [first, ...rest] = rawSnapshot().blocks;
  const screen = await console_({
    status: "ready",
    startedAt: null,
    activeBlockId: null,
    blocks: [{ ...first, status: "pending", actualStart: null }, ...rest],
  });
  const next = band(
    screen.all(() => true),
    "live-next",
  );
  expect(next.props["data-team"]).toBe(3);
  expect(next.props["data-same-team"]).toBeUndefined();
  expect(world.actions.operateLive).not.toHaveBeenCalled();
});
