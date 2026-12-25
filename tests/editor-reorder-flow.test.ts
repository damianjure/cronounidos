// Reordering the editor's activities by keyboard and by dragging.
import "./helpers/editor-mocks";
import { beforeEach, describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import type { EditorSnapshot } from "@/lib/editor/model";
import { env, mount, resetEnv, type Screen } from "./helpers/editor-harness";

const { snapshot, catalog } = demoEditor();
const NAMES = snapshot.blocks.map((b) => b.name);
const KEYS = snapshot.blocks.map((b) => b.clientKey);

const open = () =>
  mount(h(MeetingEditor, { initial: snapshot, catalog, demo: false }));
const rows = (screen: Screen) => screen.byType("SortableBlock");
const flags = (screen: Screen, prop: string) =>
  rows(screen).map((row) => row.props[prop]);
const list = (screen: Screen) => screen.byClass("editor-timeline")[0];
const live = (screen: Screen) =>
  screen.text(
    screen.all(
      (node) => node.type === "p" && node.props["aria-atomic"] === "true",
    )[0],
  );
const context = (screen: Screen) => screen.one("DndContext");
const sentOrder = () =>
  (env.actions.saveMeeting.mock.calls[0][0] as EditorSnapshot).blocks.map(
    (b) => b.name,
  );

beforeEach(() => {
  resetEnv();
  env.actions.saveMeeting.mockImplementation(async (next: EditorSnapshot) => ({
    ok: true,
    snapshot: { ...next, version: next.version + 1 },
  }));
});

describe("reordering with the keyboard", () => {
  it("picks a row, moves the target inside the list and drops it", async () => {
    const screen = await open();
    await screen.fire(rows(screen)[1], "onKeyboardToggle");
    expect(flags(screen, "keyboardActive")).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(flags(screen, "keyboardTarget")).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(list(screen).props["data-drag-over"]).toBe(KEYS[1]);
    expect(live(screen)).toBe(
      `Moviendo ${NAMES[1]}. Destino: posición 2 de 4. Espacio confirma; Escape cancela.`,
    );
    for (let step = 0; step < 5; step++)
      await screen.fire(rows(screen)[1], "onKeyboardMove", 1);
    expect(flags(screen, "keyboardTarget")).toEqual([
      false,
      false,
      false,
      true,
    ]);
    for (let step = 0; step < 5; step++)
      await screen.fire(rows(screen)[1], "onKeyboardMove", -1);
    expect(flags(screen, "keyboardTarget")).toEqual([
      true,
      false,
      false,
      false,
    ]);
    // Another row's arrows do not move it.
    await screen.fire(rows(screen)[2], "onKeyboardMove", 1);
    expect(flags(screen, "keyboardTarget")).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();

    await screen.fire(rows(screen)[1], "onKeyboardToggle");
    expect(sentOrder()).toEqual([NAMES[1], NAMES[0], NAMES[2], NAMES[3]]);
    expect(flags(screen, "keyboardActive")).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(live(screen)).toBe("");
    expect(list(screen).props["data-drag-over"]).toBeUndefined();
  });

  it("saves nothing when dropped in place or cancelled", async () => {
    const screen = await open();
    await screen.fire(rows(screen)[0], "onKeyboardToggle");
    await screen.fire(rows(screen)[0], "onKeyboardToggle");
    await screen.fire(rows(screen)[0], "onKeyboardToggle");
    await screen.fire(rows(screen)[0], "onKeyboardMove", 2);
    await screen.fire(rows(screen)[0], "onKeyboardCancel");
    expect(flags(screen, "keyboardActive")).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });
});

describe("reordering by dragging", () => {
  it("marks the list while dragging and saves where it was dropped", async () => {
    const screen = await open();
    await screen.fire(context(screen), "onDragStart");
    expect(list(screen).props["data-dragging"]).toBe(true);
    await screen.fire(context(screen), "onDragOver", { over: { id: KEYS[2] } });
    expect(list(screen).props["data-drag-over"]).toBe(KEYS[2]);
    expect(flags(screen, "keyboardTarget")).toEqual([
      false,
      false,
      true,
      false,
    ]);
    await screen.fire(context(screen), "onDragOver", { over: null });
    expect(list(screen).props["data-drag-over"]).toBeUndefined();
    await screen.fire(context(screen), "onDragOver", { over: { id: KEYS[2] } });
    await screen.fire(context(screen), "onDragEnd", {
      active: { id: KEYS[0] },
      over: { id: KEYS[2] },
    });
    expect(list(screen).props["data-dragging"]).toBeUndefined();
    expect(list(screen).props["data-drag-over"]).toBeUndefined();
    expect(sentOrder()).toEqual([NAMES[1], NAMES[2], NAMES[0], NAMES[3]]);
  });

  it("saves nothing when cancelled or dropped nowhere", async () => {
    const screen = await open();
    await screen.fire(context(screen), "onDragStart");
    await screen.fire(context(screen), "onDragOver", { over: { id: KEYS[1] } });
    await screen.fire(context(screen), "onDragCancel");
    expect(list(screen).props["data-dragging"]).toBeUndefined();
    expect(list(screen).props["data-drag-over"]).toBeUndefined();
    for (const over of [null, { id: KEYS[0] }, { id: "elsewhere" }])
      await screen.fire(context(screen), "onDragEnd", {
        active: { id: KEYS[0] },
        over,
      });
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });

  it("keeps the drag set-up: sensors, vertical axis and announcements", async () => {
    const screen = await open();
    const props = context(screen).props as {
      id: string;
      sensors: unknown;
      collisionDetection: unknown;
      modifiers: ((args: unknown) => unknown)[];
      accessibility: {
        screenReaderInstructions: { draggable: string };
        announcements: Record<string, (args: unknown) => string>;
      };
    };
    expect(props.id).toBe("editor-blocks");
    expect(props.collisionDetection).toBe("closestCenter");
    expect(props.sensors).toEqual([
      {
        sensor: "MouseSensor",
        options: { activationConstraint: { distance: 7 } },
      },
      {
        sensor: "TouchSensor",
        options: { activationConstraint: { distance: 4 } },
      },
    ]);
    expect(props.modifiers[0]({ transform: { x: 9, y: 4 } })).toEqual({
      x: 0,
      y: 4,
    });
    expect(props.accessibility.screenReaderInstructions.draggable).toBe(
      "Para mover una actividad, presioná Espacio, usá las flechas y confirmá con Espacio. Escape cancela.",
    );
    const say = props.accessibility.announcements;
    const active = { id: KEYS[0] };
    const over = { id: KEYS[2] };
    expect(say.onDragStart({ active })).toBe(`Moviendo ${NAMES[0]}.`);
    expect(say.onDragStart({ active: { id: "x" } })).toBe(
      "Moviendo actividad.",
    );
    expect(say.onDragOver({ over })).toBe("Destino: posición 3 de 4.");
    expect(say.onDragOver({ over: null })).toBe("Fuera de la lista.");
    expect(say.onDragEnd({ active, over })).toBe(
      `${NAMES[0]} soltada en posición 3.`,
    );
    expect(say.onDragEnd({ active, over: null })).toBe("Movimiento cancelado.");
    expect(say.onDragCancel({})).toBe("Movimiento cancelado.");
    expect(screen.one("SortableContext").props.items).toEqual(KEYS);
  });
});
