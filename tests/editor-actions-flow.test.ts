// Publishing, copying, the header actions, the activity sheet and the block
// operations of the editor, driven through what the whole screen renders.
import "./helpers/editor-mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, useState } from "react";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import type { EditorSnapshot } from "@/lib/editor/model";
import { env, mount, resetEnv, type Screen } from "./helpers/editor-harness";

const { snapshot, catalog } = demoEditor();
const NAMES = snapshot.blocks.map((b) => b.name);
const REVISION = "22222222-2222-4222-8222-222222222222";
const published = {
  ...snapshot,
  revisionId: REVISION,
  publishedRevisionId: REVISION,
};

const open = (props: Record<string, unknown> = {}) =>
  mount(h(MeetingEditor, { initial: snapshot, catalog, ...props }));
const rows = (screen: Screen) => screen.byType("SortableBlock");
const names = (screen: Screen) =>
  rows(screen).map((row) => (row.props.block as { name: string }).name);
const panel = (screen: Screen) => screen.one("DetailPanel").props;
type Block = EditorSnapshot["blocks"][number];
const active = (screen: Screen) => panel(screen).active as Block;
const click = (screen: Screen, label: string, event?: unknown) =>
  screen.fire(screen.buttons(label)[0], "onClick", event);
const menuEvent = () => ({
  currentTarget: { closest: () => ({ removeAttribute: vi.fn() }) },
});
const alerts = (screen: Screen) =>
  screen
    .all((node) => node.props.role === "alert")
    .map((node) => screen.text(node))
    .join(" ");

beforeEach(() => {
  resetEnv();
  env.actions.saveMeeting.mockImplementation(
    async (next: EditorSnapshot, publish: boolean) => ({
      ok: true,
      snapshot: {
        ...next,
        version: next.version + 1,
        revisionId: publish ? REVISION : next.revisionId,
        publishedRevisionId: publish ? REVISION : next.publishedRevisionId,
      },
    }),
  );
  env.actions.loadPublishPreview.mockResolvedValue({
    ok: false,
    message: "forbidden",
  });
  env.actions.loadPublishedBlocks.mockResolvedValue({
    ok: true,
    blocks: [],
    date: null,
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("publishing", () => {
  it("sends back the songs the programme already had, untouched", async () => {
    const song = "33333333-3333-4333-8333-333333333333";
    const part = "44444444-4444-4444-8444-444444444444";
    const had = {
      songIds: [song],
      songKeys: { [song]: "D" },
      songLeads: { [song]: catalog.people[0].id },
      songParts: { [song]: part },
    };
    const initial = {
      ...snapshot,
      blocks: snapshot.blocks.map((b, i) => (i === 1 ? { ...b, ...had } : b)),
    };
    const screen = await open({ initial });
    await click(screen, "Publicar");
    const sent = env.actions.saveMeeting.mock.calls[0][0] as EditorSnapshot;
    expect(sent.blocks[1]).toMatchObject(had);
  });

  it("asks first, publishes and says what comes next", async () => {
    const onPublished = vi.fn();
    env.actions.loadPublishNotified.mockResolvedValue({
      people: 3,
      mailFrom8: false,
    });
    const screen = await open({ canShare: true, publicAgenda: false });
    expect(screen.textContent()).not.toContain("Ver enlace público");
    await click(screen, "Publicar");
    expect(env.confirm.mock.calls[0][0]).toMatchObject({
      title: "¿Publicar la reunión?",
      confirmLabel: "Publicar igual",
      cancelLabel: "Seguir editando",
    });
    expect(env.actions.saveMeeting.mock.calls[0][1]).toBe(true);
    expect(env.actions.loadPublishNotified).toHaveBeenCalledWith(
      snapshot.meetingId,
    );
    const next = screen.one("PublishedNext").props;
    expect(next).toMatchObject({
      meetingId: snapshot.meetingId,
      canShare: true,
      notified: { people: 3, mailFrom8: false },
    });
    expect(env.toast.dismiss).toHaveBeenCalledWith("editor-save");
    expect(env.toast.success).not.toHaveBeenCalled();
    expect(screen.textContent()).toContain("Ver enlace público");
    expect(onPublished).not.toHaveBeenCalled();
  });

  it("reads the page again once it is published, and keeps the notice and the draft", async () => {
    // The page around the editor: a refresh brings its data from the server.
    let answer = () => {};
    function Page() {
      const [server, setServer] = useState({
        initial: snapshot,
        line: "Todo cubierto",
      });
      env.refresh.mockImplementation(() => {
        answer = () =>
          setServer({
            initial: {
              ...snapshot,
              version: snapshot.version + 1,
              metadata: { ...snapshot.metadata, title: "Del servidor" },
            },
            line: "Faltan 2 requeridos",
          });
      });
      return h(MeetingEditor, {
        initial: server.initial,
        catalog,
        statusLine: h("p", null, server.line),
      });
    }
    env.backup.offered = snapshot;
    const screen = await mount(h(Page));
    await click(screen, "Publicar");
    expect(env.refresh).toHaveBeenCalledTimes(1);
    expect(screen.textContent()).toContain("Todo cubierto");
    answer();
    await screen.settle();
    expect(screen.textContent()).toContain("Faltan 2 requeridos");
    expect(screen.textContent()).not.toContain("Todo cubierto");
    expect(screen.byType("PublishedNext")).toHaveLength(1);
    // A copy still asks before replacing what was published here.
    env.confirm.mockResolvedValueOnce(false);
    await click(screen, "Restaurar");
    expect(env.confirm.mock.lastCall![0]).toMatchObject({
      title: "¿Restaurar la copia?",
    });

    // Written while a refresh is on its way: it is not replaced.
    const title = () =>
      screen.all(
        (node) => node.type === "input" && node.props.maxLength === 200,
      )[0];
    expect(title().props.value).toBe(snapshot.metadata.title);
    await screen.fire(title(), "onChange", {
      target: { value: "Escribiendo" },
    });
    answer();
    await screen.settle();
    expect(title().props.value).toBe("Escribiendo");
  });

  it("does not read the page again when saving or when publishing fails", async () => {
    const screen = await open();
    await screen.fire(screen.byType("SortableBlock")[0], "onMove", 1);
    expect(env.actions.saveMeeting.mock.calls[0][1]).toBe(false);
    env.actions.saveMeeting.mockResolvedValue({ ok: false, message: "No." });
    await click(screen, "Publicar");
    expect(env.actions.saveMeeting.mock.calls[1][1]).toBe(true);
    expect(env.refresh).not.toHaveBeenCalled();
  });

  it("moves practice on and says nothing when cancelled", async () => {
    const onPublished = vi.fn();
    const screen = await open({ demo: true, practice: { onPublished } });
    env.confirm.mockResolvedValueOnce(false);
    await click(screen, "Simular publicación");
    expect(onPublished).not.toHaveBeenCalled();
    await click(screen, "Simular publicación");
    expect(env.confirm.mock.calls[1][0]).toEqual({
      title: "¿Simular publicación?",
      description: "No se modifican datos reales.",
      confirmLabel: "Simular publicación",
      cancelLabel: "Seguir editando",
    });
    expect(onPublished).toHaveBeenCalledTimes(1);
    expect(env.refresh).not.toHaveBeenCalled();
    expect(env.toast.success).not.toHaveBeenCalled();
    expect(screen.byType("PublishedNext")).toEqual([]);
  });

  it("announces a simulated publication in the demo", async () => {
    const screen = await open({ demo: true });
    await click(screen, "Simular publicación");
    expect(env.toast.success.mock.calls[0][0]).toBe(
      "Cambio simulado. No se guardaron datos reales.",
    );
  });

  it("stops with the reason when the summary cannot be read", async () => {
    env.actions.loadPublishPreview.mockResolvedValue({
      ok: false,
      message: "No se pudo leer.",
    });
    const screen = await open();
    await click(screen, "Publicar");
    expect(env.confirm).not.toHaveBeenCalled();
    expect(alerts(screen)).toContain("No se pudo leer.");
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });

  it("offers to retry when the comparison cannot be read", async () => {
    env.actions.loadPublishedBlocks.mockResolvedValueOnce({ ok: false });
    env.confirm.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const screen = await open();
    await click(screen, "Publicar");
    expect(env.confirm.mock.calls[0][0]).toMatchObject({
      title: "No se pudo cargar la comparación",
    });
    expect(env.confirm.mock.calls[1][0]).toMatchObject({
      title: "¿Publicar la reunión?",
    });
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });

  it("shows what changes against the published version", async () => {
    env.actions.loadPublishedBlocks.mockResolvedValue({
      ok: true,
      date: "2026-10-11",
      blocks: [
        {
          clientKey: snapshot.blocks[0].clientKey,
          name: "Antes",
          durationSeconds: 60,
        },
      ],
    });
    env.confirm.mockResolvedValue(false);
    const screen = await open({ initial: published });
    await click(screen, "Publicar");
    const options = env.confirm.mock.calls[0][0] as {
      title: string;
      body: { type: string; props: { className: string } };
    };
    expect(options.title).toBe("¿Publicar la fecha nueva?");
    expect(options.body.props.className).toBe("publish-diff");
  });

  it("only offers it with the permission, and explains an empty list", async () => {
    const without = await open({ canPublish: false });
    expect(without.buttons("Publicar")).toHaveLength(0);
    env.mobile = true;
    const empty = await open({ initial: { ...snapshot, blocks: [] } });
    expect(empty.buttons("Publicar")[0].props["aria-describedby"]).toBe(
      "publish-reason",
    );
    expect(empty.buttons("Publicar")[0].props.disabled).toBe(true);
    expect(empty.byClass("editor-publish-reason")).toHaveLength(1);
  });
});

describe("copying the meeting", () => {
  const copy = {
    title: "Copia",
    date: "2026-10-25",
    startLocalTime: "11:00",
    options: {
      structure: true,
      responsibles: true,
    },
  };
  const duplicate = (screen: Screen) =>
    screen.one("DuplicateSheet").props.onDuplicate as (
      value: typeof copy,
    ) => Promise<string | null>;

  it("opens the sheet from the menu", async () => {
    const screen = await open({ canSaveTemplate: true });
    const ref = screen.one("DuplicateSheet").props.dialogRef as {
      current: unknown;
    };
    const showModal = vi.fn();
    ref.current = { showModal };
    await click(screen, "Duplicar reunión", menuEvent());
    expect(showModal).toHaveBeenCalledTimes(1);
    const template = screen.one("SheetDialog").props.dialogRef as {
      current: unknown;
    };
    const showTemplate = vi.fn();
    template.current = { showModal: showTemplate };
    await click(screen, "Guardar como plantilla", menuEvent());
    expect(showTemplate).toHaveBeenCalledTimes(1);
  });

  it("asks to save first, then copies and goes to the copy", async () => {
    env.actions.duplicateMeeting
      .mockResolvedValueOnce({ ok: false, message: "No se pudo." })
      .mockResolvedValue({ ok: true, meetingId: "copy-1" });
    const screen = await open();
    expect(await duplicate(screen)(copy)).toBe("No se pudo.");
    await screen.settle();
    expect(await duplicate(screen)(copy)).toBeNull();
    await screen.settle();
    const [first, second] = env.actions.duplicateMeeting.mock.calls;
    expect(first[0]).toBe(snapshot.meetingId);
    expect(first[1]).toMatchObject({ title: "Copia", date: "2026-10-25" });
    expect(second[3]).toBe(first[3]);
    expect(env.push).toHaveBeenCalledWith(
      `/cronograma/copy-1?copiada=${snapshot.meetingId}`,
    );
    await duplicate(screen)(copy);
    expect(env.actions.duplicateMeeting.mock.calls[2][3]).not.toBe(first[3]);
    await screen.fire(rows(screen)[0], "onDuration", 120);
    expect(await duplicate(screen)(copy)).toBe(
      "Guardá el borrador antes de duplicarlo.",
    );
  });

  it("waits for the save in flight", async () => {
    env.actions.saveMeeting.mockImplementation(() => new Promise(() => {}));
    const screen = await open();
    await screen.fire(rows(screen)[0], "onMove", 1);
    expect(await duplicate(screen)(copy)).toBe(
      "Esperá a que termine de guardar.",
    );
  });

  it("copies in the page in the demo", async () => {
    const screen = await open({ demo: true });
    expect(await duplicate(screen)(copy)).toBeNull();
    await screen.settle();
    expect(screen.textContent()).toContain(
      "Copia ficticia creada; confirmaciones pendientes.",
    );
    expect(screen.textContent()).toContain("Copia");
    expect(env.actions.duplicateMeeting).not.toHaveBeenCalled();
  });
});

describe("block operations", () => {
  it("adds from the quick field and the add sheet", async () => {
    const screen = await open();
    await screen.fire(screen.one("QuickAdd"), "onAdd", "Rápida", null);
    expect(names(screen)).toEqual([...NAMES, "Rápida"]);
    await screen.fire(
      screen.all(
        (n) => n.props["aria-label"] === `Agregar después de ${NAMES[0]}`,
      )[0],
      "onClick",
    );
    expect(screen.one("AddSheet").props).toMatchObject({
      open: true,
      parent: { name: NAMES[0] },
    });
    await screen.fire(screen.one("AddSheet"), "onFree");
    expect(rows(screen)).toHaveLength(6);
    expect((rows(screen)[1].props.block as Block).clientKey).toBe(
      active(screen).clientKey,
    );
    expect(env.toast).toHaveBeenCalledWith(
      "Tiempo libre agregado al borrador. Guardá para conservarlo.",
    );
    await screen.fire(screen.one("AddSheet"), "onType");
    await screen.fire(
      screen.one("BlockPicker"),
      "onCreate",
      catalog.blockTypes[0].id,
      "Elegida",
      420,
    );
    expect(names(screen)[1]).toBe("Elegida");
    expect(screen.byType("BlockPicker")).toEqual([]);
  });

  it("opens the sheet of a block added on a phone", async () => {
    env.mobile = true;
    const screen = await open();
    await screen.fire(screen.one("AddSheet"), "onHeader");
    expect(screen.one("EditorDetail").props.open).toBe(true);
  });

  it("removes with undo and asks only when there is content", async () => {
    const screen = await open();
    await screen.fire(rows(screen)[0], "onDelete");
    expect(env.confirm).not.toHaveBeenCalled();
    expect(names(screen)).toEqual(NAMES.slice(1));
    expect(active(screen).name).toBe(NAMES[1]);
    const [message, options] = env.toast.mock.calls[0];
    expect(message).toBe(`${NAMES[0]} se quitó del borrador.`);
    options.action.onClick();
    await screen.settle();
    expect(names(screen)).toEqual(NAMES);
    await screen.fire(rows(screen)[1], "onAddPart");
    env.confirm.mockResolvedValueOnce(false);
    await screen.fire(rows(screen)[1], "onDelete");
    expect(env.confirm.mock.calls[0][0]).toMatchObject({
      title: `¿Eliminar «${NAMES[1]}»?`,
      confirmLabel: "Eliminar",
    });
    expect(names(screen)).toEqual(NAMES);
  });

  it("adds parts and a parallel activity from the row", async () => {
    const screen = await open();
    await screen.fire(rows(screen)[0], "onAddPart");
    const split = (rows(screen)[0].props.block as Block).parts.length;
    expect(split).toBeGreaterThan(0);
    await screen.fire(rows(screen)[0], "onAddPart");
    expect((rows(screen)[0].props.block as Block).parts).toHaveLength(
      split + 1,
    );
    expect(rows(screen)[0].props.partsOpenToken).toBe(2);
    await screen.fire(
      screen.all(
        (n) => n.props["aria-label"] === `Agregar después de ${NAMES[0]}`,
      )[0],
      "onClick",
    );
    await screen.fire(screen.one("AddSheet"), "onParallel");
    expect((rows(screen)[0].props.block as Block).subactivities).toHaveLength(
      1,
    );
    expect(env.toast).toHaveBeenCalledWith(
      "Actividad en simultáneo agregada. Tocá la actividad para editarla.",
    );
  });

  it("opens an activity without somebody in charge from what is missing", async () => {
    const scrollIntoView = vi.fn();
    const querySelector = vi.fn(() => ({ scrollIntoView }));
    vi.stubGlobal("document", { querySelector });
    const screen = await open();
    const missing = screen
      .byClass("missing-card")
      .flatMap((card) => screen.all((n) => n.type === "button", [card]));
    expect(missing).toHaveLength(NAMES.length);
    await screen.fire(missing[0], "onClick");
    await screen.fire(missing[1], "onClick");
    expect(querySelector.mock.calls).toEqual([
      [`[data-drag-key="${snapshot.blocks[0].clientKey}"]`],
      [`[data-drag-key="${snapshot.blocks[1].clientKey}"]`],
    ]);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
    expect(panel(screen).detailTab).toBe("personas");
    expect(active(screen).name).toBe(NAMES[1]);
  });
});

describe("the activity detail", () => {
  it("edits the selected activity and its parallel ones", async () => {
    const screen = await open();
    await screen.fire(rows(screen)[2], "onSelect");
    (panel(screen).edit as (patch: object) => void)({ name: "Otra" });
    await screen.settle();
    expect(names(screen)[2]).toBe("Otra");
    expect(screen.one("EditorDetail").props.title).toBe("Otra");
    expect(String(screen.one("EditorDetail").props.subtitle)).toContain(
      "30 min",
    );
  });

  /** Opens the first activity; `back()` replays the system Back. */
  async function openSheet() {
    env.mobile = true;
    const landed: { listener?: () => void } = {};
    vi.stubGlobal("window", {
      addEventListener: (_: string, listener: () => void) =>
        (landed.listener = listener),
    });
    const screen = await open({ demo: true });
    await screen.fire(rows(screen)[0], "onSelect");
    return {
      screen,
      back: async () => {
        landed.listener = undefined;
        const allowed = env.editGuard?.();
        const replay = landed.listener as (() => void) | undefined;
        replay?.();
        await screen.settle();
        return allowed;
      },
    };
  }

  it("asks with the app's own dialog before Back discards", async () => {
    const { screen, back } = await openSheet();
    (panel(screen).edit as (patch: object) => void)({ name: "Cambiada" });
    await screen.settle();
    env.confirm.mockResolvedValue(false);
    expect(await back()).toBe(false);
    expect(env.confirm).toHaveBeenCalledWith({
      title: "¿Cerrar sin guardar?",
      description: "Lo que cambiaste se pierde.",
      confirmLabel: "Cerrar sin guardar",
      cancelLabel: "Seguir editando",
      discards: true,
    });
    expect(names(screen)[0]).toBe("Cambiada");
    env.confirm.mockResolvedValue(true);
    expect(await back()).toBe(false);
    expect(names(screen)).toEqual(NAMES);
  });

  it("Back closes at once when nothing changed", async () => {
    const { back } = await openSheet();
    expect(await back()).toBe(true);
    expect(env.confirm).not.toHaveBeenCalled();
  });

  it("moving from the sheet means «Cancelar» keeps the new order", async () => {
    const { screen, back } = await openSheet();
    (panel(screen).onMove as (key: string, offset: number) => void)(
      snapshot.blocks[0].clientKey,
      1,
    );
    await screen.settle();
    expect(await back()).toBe(true);
    expect(env.confirm).not.toHaveBeenCalled();
    expect(names(screen)[1]).toBe(NAMES[0]);
  });

  it("creates a person once even if the first try is lost", async () => {
    env.actions.quickCreatePerson
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ok: true, personId: "p-9", name: "Ana Paz" });
    const screen = await open();
    const create = () =>
      (
        panel(screen).createPerson as (
          first: string,
          last: string,
          team: string | null,
        ) => Promise<unknown>
      )("Ana", "Paz", null);
    expect(await create()).toBeNull();
    await screen.settle();
    expect(alerts(screen)).toContain(
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    );
    expect(await create()).toMatchObject({ personId: "p-9" });
    await screen.settle();
    const [first, second] = env.actions.quickCreatePerson.mock.calls;
    expect(second[0].requestId).toBe(first[0].requestId);
    expect(
      (panel(screen).catalog as typeof catalog).people.map((p) => p.name),
    ).toContain("Ana Paz");
    await create();
    expect(env.actions.quickCreatePerson.mock.calls[2][0].requestId).not.toBe(
      first[0].requestId,
    );
  });

  it("adds created links and messages to the catalog", async () => {
    env.actions.createBlockLink.mockResolvedValue({
      ok: true,
      id: "l-1",
      name: "Enlace",
      url: "https://example.invalid/a",
    });
    env.contentActions.saveCatalogItem.mockResolvedValue({
      ok: true,
      message: "",
      savedId: "m-1",
    });
    const screen = await open();
    await (panel(screen).createLink as (input: object) => Promise<unknown>)({
      url: "https://example.invalid/a",
      title: "Enlace",
      note: "",
    });
    await (
      panel(screen).createMessage as (
        input: object,
        id: undefined,
      ) => Promise<unknown>
    )(
      { title: "Nuevo", slidesUrl: "", preacherId: "", hidden: false },
      undefined,
    );
    await screen.settle();
    const next = panel(screen).catalog as typeof catalog;
    expect(next.resources.at(-1)).toMatchObject({ id: "l-1", name: "Enlace" });
    expect(next.messages.at(-1)).toEqual({ id: "m-1", name: "Nuevo" });
  });

  it("closes and clears after saving from the sheet", async () => {
    env.mobile = true;
    const screen = await open();
    await screen.fire(rows(screen)[0], "onSelect");
    await screen.fire(screen.one("EditorDetail"), "onSave");
    expect(screen.one("EditorDetail").props.open).toBe(false);
    await screen.fire(rows(screen)[0], "onSelect");
    await screen.fire(screen.one("EditorDetail"), "onClose");
    expect(screen.one("EditorDetail").props.open).toBe(false);
  });
});

describe("the rehearsal editor", () => {
  it("edits names and minutes, adds and removes, and saves", async () => {
    const screen = await open({ simple: true });
    const inputs = screen.all((n) => n.type === "input");
    const byLabel = (label: string) =>
      screen.all((n) => n.props["aria-label"] === label)[0];
    expect(inputs.length).toBeGreaterThan(8);
    await screen.fire(byLabel("Actividad 1"), "onChange", {
      target: { value: "Calentar" },
    });
    await screen.fire(byLabel("Minutos de Calentar"), "onChange", {
      target: { value: "900" },
    });
    expect(byLabel("Minutos de Calentar").props.value).toBe(600);
    await screen.fire(screen.buttons("Agregar actividad")[0], "onClick");
    await screen.fire(screen.buttons("Quitar")[1], "onClick");
    await screen.fire(screen.buttons("Guardar")[0], "onClick");
    const sent = env.actions.saveMeeting.mock.calls[0][0] as EditorSnapshot;
    expect(sent.blocks.map((b) => b.name)).toEqual([
      "Calentar",
      NAMES[2],
      NAMES[3],
      "Nueva actividad",
    ]);
    expect(sent.blocks.at(-1)).toMatchObject({
      durationSeconds: 1800,
      visibility: "internal",
    });
  });
});
