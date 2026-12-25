// Saving, rolling back, queued moves and the silent autosave of the editor,
// driven through what the whole screen renders.
import "./helpers/editor-mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { AUTOSAVE_DELAY_MS } from "@/lib/editor/autosave";
import { demoEditor } from "@/lib/editor/demo";
import {
  VERSION_CONFLICT_MESSAGE,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { env, mount, resetEnv, type Screen } from "./helpers/editor-harness";

const { snapshot, catalog } = demoEditor();
const NAMES = snapshot.blocks.map((b) => b.name);
const NEW_VERSION = "Borrador guardado. La agenda publicada no cambió.";

const open = (props: Record<string, unknown> = {}) =>
  mount(h(MeetingEditor, { initial: snapshot, catalog, ...props }));

const rows = (screen: Screen) => screen.byType("SortableBlock");
const names = (screen: Screen) =>
  rows(screen).map((row) => (row.props.block as { name: string }).name);
const move = (screen: Screen, index: number, offset: number) =>
  screen.fire(rows(screen)[index], "onMove", offset);
const titleInput = (screen: Screen) =>
  screen.all(
    (node) => node.type === "input" && node.props.maxLength === 200,
  )[0];
const retitle = (screen: Screen, value: string) =>
  screen.fire(titleInput(screen), "onChange", { target: { value } });
const alerts = (screen: Screen) =>
  screen
    .all((node) => node.props.role === "alert")
    .map((node) => screen.text(node))
    .join(" ");
const statuses = (screen: Screen) =>
  screen
    .all((node) => node.type === "p" && node.props.role === "status")
    .map((node) => screen.text(node));
const sent = (call: number) =>
  env.actions.saveMeeting.mock.calls[call][0] as EditorSnapshot;
const saved = (next: EditorSnapshot) => ({
  ok: true as const,
  snapshot: { ...next, version: next.version + 1 },
});
const accept = () =>
  env.actions.saveMeeting.mockImplementation(async (next: EditorSnapshot) =>
    saved(next),
  );
/** Saves answered by hand, in the order they were asked. */
function held() {
  const answers: ((value: unknown) => void)[] = [];
  env.actions.saveMeeting.mockImplementation(
    () => new Promise((resolve) => answers.push(resolve)),
  );
  return answers;
}
const order = (next: EditorSnapshot) => next.blocks.map((b) => b.name);

beforeEach(() => {
  resetEnv();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("a move saves the draft", () => {
  it("shows it at once, stays busy and offers to undo it", async () => {
    const answers = held();
    const screen = await open();
    await move(screen, 0, 1);
    const moved = [NAMES[1], NAMES[0], NAMES[2], NAMES[3]];
    expect(names(screen)).toEqual(moved);
    expect(rows(screen)[0].props.busy).toBe(true);
    expect(env.toast.loading).toHaveBeenCalledWith("Guardando…", {
      id: "editor-save",
    });
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(order(sent(0))).toEqual(moved);
    expect(env.actions.saveMeeting.mock.calls[0][1]).toBe(false);

    answers[0](saved(sent(0)));
    await screen.settle();
    expect(rows(screen)[0].props.busy).toBe(false);
    expect(env.toast.success).toHaveBeenCalledTimes(1);
    const [message, options] = env.toast.success.mock.calls[0];
    expect(message).toBe(NEW_VERSION);
    expect(options.id).toBe("editor-save");
    expect(options.action.label).toBe("Deshacer");

    // The toast action runs after later renders, on the newest state.
    options.action.onClick();
    await screen.settle();
    expect(order(sent(1))).toEqual(NAMES);
    expect(sent(1).version).toBe(sent(0).version + 1);
    answers[1](saved(sent(1)));
    await screen.settle();
    expect(env.toast.success.mock.calls[1][1].action).toBeUndefined();
    expect(names(screen)).toEqual(NAMES);
  });

  it("does not offer to leave with unsaved changes once it landed", async () => {
    accept();
    const screen = await open();
    await move(screen, 0, 1);
    expect(env.unsaved.mock.lastCall).toEqual([false, {}, { back: false }]);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    await screen.settle();
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
  });
});

describe("moves asked while a save is in flight", () => {
  it("are shown at once and saved, in order, on top of the result", async () => {
    const answers = held();
    const screen = await open();
    await move(screen, 0, 1);
    await move(screen, 3, -1);
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(names(screen)).toEqual([NAMES[1], NAMES[0], NAMES[3], NAMES[2]]);
    expect(statuses(screen)).toContain(
      "Movimiento en cola: se guarda al terminar el guardado actual.",
    );

    answers[0](saved(sent(0)));
    await screen.settle();
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(2);
    expect(sent(1).version).toBe(sent(0).version + 1);
    expect(order(sent(1))).toEqual([NAMES[1], NAMES[0], NAMES[3], NAMES[2]]);
    expect(statuses(screen)).toEqual([]);
    answers[1](saved(sent(1)));
    await screen.settle();
    expect(names(screen)).toEqual([NAMES[1], NAMES[0], NAMES[3], NAMES[2]]);
    expect(rows(screen)[0].props.busy).toBe(false);
  });

  it("are discarded with the rollback when that save fails", async () => {
    const answers = held();
    const screen = await open();
    await move(screen, 0, 1);
    await move(screen, 3, -1);
    answers[0]({ ok: false, message: "No se pudo." });
    await screen.settle();
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(names(screen)).toEqual(NAMES);
    expect(statuses(screen)).toEqual([]);
    expect(alerts(screen)).toContain(
      "No se pudo. Los movimientos pendientes también se descartaron.",
    );
    expect(rows(screen)[0].props.busy).toBe(false);
  });
});

describe("a failed save", () => {
  it("restores the order and says why", async () => {
    env.actions.saveMeeting.mockResolvedValue({
      ok: false,
      message: "No se pudo.",
    });
    const screen = await open();
    await move(screen, 0, 1);
    expect(names(screen)).toEqual(NAMES);
    expect(alerts(screen)).toContain("No se pudo.");
    expect(env.toast.dismiss).toHaveBeenCalledWith("editor-save");
    expect(env.toast.success).not.toHaveBeenCalled();
    expect(screen.buttons("Recargar")).toHaveLength(0);
    expect(screen.buttons("Recargar para comprobar")).toHaveLength(0);
    expect(screen.buttons("Reintentar")).toHaveLength(1);
  });

  it("on somebody else's version only offers to reload", async () => {
    env.actions.saveMeeting.mockResolvedValue({
      ok: false,
      message: VERSION_CONFLICT_MESSAGE,
    });
    const screen = await open();
    await move(screen, 0, 1);
    expect(alerts(screen)).toContain(VERSION_CONFLICT_MESSAGE);
    expect(screen.buttons("Recargar")).toHaveLength(1);
  });

  it("with no answer says it cannot tell and offers to check", async () => {
    env.actions.saveMeeting.mockRejectedValue(new TypeError("Failed to fetch"));
    env.actions.readEditorSnapshot.mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    const screen = await open();
    await move(screen, 0, 1);
    expect(alerts(screen)).toContain("Sin conexión. No sabemos si se guardó.");
    expect(screen.buttons("Recargar para comprobar")).toHaveLength(1);
  });

  it("does not send an invalid draft", async () => {
    const screen = await open();
    await retitle(screen, "");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    await screen.settle();
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
    expect(alerts(screen)).not.toBe("");
    expect(env.toast.dismiss).toHaveBeenCalledWith("editor-save");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 3);
    await screen.settle();
    expect(env.toast.dismiss).toHaveBeenCalledTimes(1);
  });
});

describe("the silent autosave", () => {
  it("saves the newest draft once, after the pause, without toasts", async () => {
    accept();
    const screen = await open();
    await retitle(screen, "Uno");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    await retitle(screen, "Dos");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await screen.settle();
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(sent(0).metadata.title).toBe("Dos");
    expect(env.toast.loading).not.toHaveBeenCalled();
    expect(env.toast.success).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 3);
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
  });

  it("does not retry by itself after a failure, and keeps what was typed", async () => {
    env.actions.saveMeeting.mockResolvedValue({
      ok: false,
      message: "No se pudo.",
    });
    const screen = await open();
    await retitle(screen, "Otro título");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    await screen.settle();
    expect(alerts(screen)).toContain("No se pudo guardar solo. No se pudo.");
    expect(titleInput(screen).props.value).toBe("Otro título");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 3);
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
  });

  it("waits while the activity sheet is open", async () => {
    accept();
    env.mobile = true;
    const screen = await open();
    await screen.fire(rows(screen)[0], "onSelect");
    expect(env.backup.args?.suspended).toBe(true);
    await retitle(screen, "Con la hoja abierta");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
    env.editGuard = undefined;
    const confirmed = vi.fn(() => false);
    vi.stubGlobal("window", { confirm: confirmed });
    await screen.fire(screen.one("EditorDetail"), "onSave");
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(env.backup.args?.suspended).toBe(false);
    vi.unstubAllGlobals();
  });

  it("waits while the publish dialog is open", async () => {
    accept();
    env.actions.loadPublishPreview.mockResolvedValue({
      ok: false,
      message: "forbidden",
    });
    env.actions.loadPublishedBlocks.mockResolvedValue(null);
    env.confirm.mockReturnValue(new Promise(() => {}));
    const screen = await open();
    await screen.fire(screen.buttons("Publicar")[0], "onClick");
    expect(env.backup.args?.suspended).toBe(true);
    await retitle(screen, "Con la ventana abierta");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });

  it("keeps waiting after retrying the comparison, and publishes that draft", async () => {
    accept();
    env.actions.loadPublishPreview.mockResolvedValue({
      ok: false,
      message: "forbidden",
    });
    env.actions.loadPublishedBlocks
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValue({ ok: true, blocks: [], date: null });
    let answer: (publish: boolean) => void = () => {};
    env.confirm
      .mockResolvedValueOnce(true)
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const screen = await open();
    await retitle(screen, "Con cambios");
    await screen.fire(screen.buttons("Publicar")[0], "onClick");
    expect(env.confirm).toHaveBeenCalledTimes(2);
    expect(env.backup.args?.suspended).toBe(true);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
    answer(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(env.actions.saveMeeting).toHaveBeenCalledTimes(1);
    expect(env.actions.saveMeeting.mock.calls[0][1]).toBe(true);
    expect(sent(0).version).toBe(snapshot.version);
    expect(env.backup.args?.suspended).toBe(false);
  });

  it("never runs in the demo", async () => {
    const screen = await open({ demo: true });
    await retitle(screen, "Demo");
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });
});

describe("what the local copy is told", () => {
  it("follows the draft and what the server has", async () => {
    const answers = held();
    const screen = await open({ userId: "person-1" });
    expect(env.backup.args).toMatchObject({
      enabled: true,
      userId: "person-1",
      initial: snapshot,
      snapshot,
      lastSaved: snapshot,
      dirty: false,
      busy: false,
      suspended: false,
      saveFailed: false,
    });
    await move(screen, 0, 1);
    expect(env.backup.args).toMatchObject({
      dirty: true,
      busy: true,
      lastSaved: snapshot,
    });
    answers[0](saved(sent(0)));
    await screen.settle();
    expect(env.backup.args).toMatchObject({ dirty: false, busy: false });
    expect(env.backup.args?.lastSaved).toEqual(env.backup.args?.snapshot);
  });

  it("restoring fills the draft and keeps a selection that exists", async () => {
    const screen = await open();
    const restored = { ...snapshot, blocks: snapshot.blocks.slice(2) };
    (env.backup.args?.onRestore as (s: EditorSnapshot) => void)(restored);
    await screen.settle();
    expect(names(screen)).toEqual(NAMES.slice(2));
    expect(rows(screen)[0].props.selected).toBe(true);
    expect(env.backup.args?.dirty).toBe(true);
  });

  it("asks before restoring over a changed draft", async () => {
    env.backup.offered = snapshot;
    env.confirm.mockResolvedValue(false);
    const screen = await open();
    await screen.fire(screen.buttons("Restaurar")[0], "onClick");
    expect(env.confirm).not.toHaveBeenCalled();
    expect(env.backup.restore).toHaveBeenCalledTimes(1);
    await retitle(screen, "Cambiado");
    await screen.fire(screen.buttons("Restaurar")[0], "onClick");
    expect(env.confirm).toHaveBeenCalledWith({
      title: "¿Restaurar la copia?",
      description: "Lo que cambiaste acá se pierde al restaurar.",
      confirmLabel: "Restaurar",
      cancelLabel: "Seguir editando",
    });
    expect(env.backup.restore).toHaveBeenCalledTimes(1);
    await screen.fire(screen.buttons("Descartar")[0], "onClick");
    expect(env.backup.discard).toHaveBeenCalledTimes(1);
  });
});

describe("the demo", () => {
  it("saves without the server and can simulate a failure", async () => {
    const screen = await open({ demo: true });
    await move(screen, 0, 1);
    expect(env.toast.success.mock.calls[0][0]).toBe(
      "Cambio simulado. No se guardaron datos reales.",
    );
    const fail = screen.all(
      (node) => node.type === "input" && node.props.type === "checkbox",
    )[0];
    await screen.fire(fail, "onChange", { target: { checked: true } });
    await move(screen, 0, 1);
    expect(names(screen)).toEqual([NAMES[1], NAMES[0], NAMES[2], NAMES[3]]);
    expect(alerts(screen)).toContain(
      "Fallo simulado: se restauró el estado anterior.",
    );
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });
});
