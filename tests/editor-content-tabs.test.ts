// Entrega 7: the content tabs of an activity, who is told and who is not, the
// fields that are only filled in, and one single notice of what is missing.
import "./helpers/editor-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, type ReactNode } from "react";
// The lists have their own tests (and need a DOM): here only what they hold.
vi.mock("@/components/editor/catalog-choices", () => ({
  CatalogChoices: (props: {
    label: string;
    value: string[];
    header?: ReactNode;
    onChange: (value: string[]) => void;
  }) =>
    h(
      "section",
      { "aria-label": props.label },
      props.header,
      props.value.length > 0 &&
        h("button", { onClick: () => props.onChange([]) }, "Vaciar"),
    ),
}));
vi.mock("@/components/editor/responsible-picker", () => ({
  ResponsiblePicker: (props: { onToggle: (id: string) => void }) =>
    h("button", { onClick: () => props.onToggle(ANA) }, "Elegir a Ana"),
  QuickPersonForm: () => null,
}));
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import type { Catalog, EditorBlock } from "@/lib/editor/model";
import { contentTabs } from "@/lib/editor/presentation";
import type { MissingItem } from "@/lib/meeting-missing";
import {
  env,
  LEAVES,
  mount,
  resetEnv,
  type Screen,
} from "./helpers/editor-harness";

// This file is about the panel: it runs too, inside the whole editor.
LEAVES.splice(LEAVES.indexOf("DetailPanel"), 1);

const ANA = "a0000000-0000-4000-8000-000000000001";
const BETO = "a0000000-0000-4000-8000-000000000002";
const MESSAGE = "a0000000-0000-4000-8000-000000000003";
const demo = demoEditor();
const base = demo.snapshot.blocks[0];
const people: Catalog["people"] = [
  { id: ANA, name: "Ana Ficticia" },
  { id: BETO, name: "Beto Ficticio", noAccount: true },
];
const catalog: Catalog = { ...demo.catalog, people };

beforeEach(() => {
  resetEnv();
  vi.stubGlobal("document", { querySelector: () => null });
});

describe("contentTabs", () => {
  const tabs = (patch: Partial<EditorBlock>, type?: string) =>
    contentTabs({ ...base, ...patch }, type).map(([tab]) => tab);
  it("follows the type, and the name when the type asks for nothing", () => {
    expect(tabs({ name: "Bienvenida" }, "Alabanza")).toEqual(["canciones"]);
    expect(tabs({ name: "Bienvenida" }, "Anuncios")).toEqual(["anuncios"]);
    expect(tabs({ name: "Prédica" })).toEqual(["mensaje"]);
    expect(tabs({ name: "Mensaje" }, "Actividad")).toEqual(["mensaje"]);
    expect(tabs({ name: "Ofrenda" }, "Ofrenda")).toEqual([]);
  });
  it("shows what is already loaded, whatever the type", () => {
    expect(tabs({ name: "Ofrenda", songIds: ["s"] })).toEqual(["canciones"]);
    expect(
      tabs({ name: "Alabanza", messageIds: ["m"], announcementIds: ["a"] }),
    ).toEqual(["canciones", "mensaje", "anuncios"]);
  });
});

/** The editor with `patch` on its first activity, on the tab `label`. */
async function open(patch: Partial<EditorBlock>, label = "Más", more = {}) {
  const screen = await mount(
    h(MeetingEditor, {
      initial: {
        ...demo.snapshot,
        blocks: [{ ...base, ...patch }, ...demo.snapshot.blocks.slice(1)],
      },
      catalog,
      ...more,
    }),
  );
  await go(screen, label);
  return screen;
}
const go = (screen: Screen, label: string) =>
  screen.fire(screen.buttons(label)[0], "onClick");
const first = (screen: Screen) =>
  screen.byType("SortableBlock")[0].props.block as EditorBlock;
const tabs = (screen: Screen) =>
  screen
    .all((n) => n.props["aria-label"] === "Secciones de la actividad")
    .flatMap((nav) => nav.children.map((label) => screen.text(label)));
/** The text of the tab on screen. */
const shown = (screen: Screen) => {
  const [tab] = screen.all(
    (n) => !!n.props["data-detail-tab"] && !n.props.hidden,
  );
  return screen.text(tab);
};

const NO_NOTICE = "No le llega aviso";
const ADD = "Sumar a quienes conducen";
const part = (personId: string) => ({
  clientKey: "b0000000-0000-4000-8000-000000000001",
  title: "Parte 1",
  personId,
  durationSeconds: 600,
  note: "",
  areaNotes: {},
});

describe("who is not told", () => {
  it("says it for a part and adds the person to who leads", async () => {
    const screen = await open({ parts: [part(ANA)] });
    expect(shown(screen)).toContain("No le llega aviso por esta parte.");
    await go(screen, ADD);
    expect(first(screen).responsibles).toMatchObject([
      { personId: ANA, assignmentId: null },
    ]);
    // Told now: neither the text nor the button stay.
    expect(shown(screen)).not.toContain(NO_NOTICE);
    expect(screen.buttons(ADD)).toHaveLength(0);
    expect(env.toast).toHaveBeenCalledWith(
      "Ana Ficticia quedó entre quienes conducen.",
    );
  });

  it("adds nobody when the reason for an absent person is not given", async () => {
    const day = demo.snapshot.metadata.date;
    const screen = await open({ parts: [part(ANA)] }, "Más", {
      unavailability: [{ person_id: ANA, starts_on: day, ends_on: day }],
    });
    env.askReason.mockResolvedValue(null);
    await go(screen, ADD);
    expect(env.askReason).toHaveBeenCalledOnce();
    expect(first(screen).responsibles).toEqual([]);
    expect(env.toast).not.toHaveBeenCalled();
    expect(shown(screen)).toContain(NO_NOTICE);
  });

  it("offers nothing that would not reach somebody without an account", async () => {
    const lead = {
      assignmentId: null,
      personId: BETO,
      teamId: null,
      roleId: null,
    };
    for (const responsibles of [[], [lead]]) {
      const screen = await open({ parts: [part(BETO)], responsibles });
      expect(shown(screen)).toContain("No le llega aviso: no tiene cuenta.");
      expect(screen.buttons(ADD)).toHaveLength(0);
    }
  });

  it("says it for an activity at the same time", async () => {
    const screen = await open({
      subactivities: [
        {
          clientKey: "b0000000-0000-4000-8000-000000000002",
          title: "Niños",
          teamId: null,
          personId: ANA,
          offsetSeconds: 0,
          durationSeconds: 60,
          notes: "",
          fieldSchema: [],
          customFields: {},
        },
      ],
    });
    expect(shown(screen)).toContain(
      "No le llega aviso por esta actividad en simultáneo.",
    );
    expect(screen.buttons(ADD)).toHaveLength(1);
  });

  it("says it for who preaches, without giving away a hidden name", async () => {
    const preached = (hidden: boolean) =>
      open({ messageIds: [MESSAGE] }, "Mensaje", {
        catalog: {
          ...catalog,
          messages: [
            {
              id: MESSAGE,
              name: "Mensaje ficticio",
              preacher: {
                messageId: MESSAGE,
                hidden,
                personId: ANA,
                name: "Ana Ficticia",
              },
            },
          ],
        },
      });
    const seen = await preached(false);
    expect(shown(seen)).toContain("Predicador: Ana Ficticia");
    expect(shown(seen)).toContain("No le llega aviso por predicar.");
    expect(seen.buttons(ADD)).toHaveLength(1);
    const hidden = await preached(true);
    expect(shown(hidden)).toContain("No le llega aviso por predicar.");
    expect(hidden.buttons(ADD)).toHaveLength(0);
  });

  it("says it as soon as the preacher of a new message is chosen", async () => {
    const screen = await open({ name: "Prédica" }, "Mensaje", {
      preacher: { canSee: true, canHide: true },
    });
    expect(shown(screen)).not.toContain(NO_NOTICE);
    const select = screen.all(
      (n) => n.type === "select" && screen.text(n).includes("Sin predicador"),
    )[0];
    await screen.fire(select, "onChange", { target: { value: ANA } });
    expect(shown(screen)).toContain("No le llega aviso por predicar.");
    expect(screen.buttons(ADD)).toHaveLength(1);
  });
});

describe("the tab of a content", () => {
  it("stays while the person on it empties it, and goes once they leave", async () => {
    const screen = await open(
      { name: "Ofrenda", messageIds: [MESSAGE] },
      "Mensaje",
    );
    expect(tabs(screen)).toEqual(["Datos", "Personas", "Mensaje", "Más"]);
    await go(screen, "Vaciar");
    expect(first(screen).messageIds).toEqual([]);
    expect(tabs(screen)).toContain("Mensaje");
    await go(screen, "Datos");
    expect(tabs(screen)).toEqual(["Datos", "Personas", "Más"]);
  });
  it("is not left open on an activity that does not have it", async () => {
    const screen = await open({ name: "Prédica" }, "Mensaje");
    await screen.fire(screen.byType("SortableBlock")[3], "onSelect");
    expect(tabs(screen)).toEqual(["Datos", "Personas", "Más"]);
    expect(shown(screen)).toContain("Nombre");
    // Nor when the one that had it goes and its neighbour takes its place.
    const other = await open({ name: "Prédica" }, "Mensaje");
    await other.fire(other.byType("SortableBlock")[0], "onDelete");
    expect(tabs(other)).toEqual(["Datos", "Personas", "Canciones", "Más"]);
    expect(shown(other)).toContain("Nombre");
  });
});

describe("the activity's own fields", () => {
  const sala = { key: "sala", label: "Sala", type: "text" as const };
  it("are filled in, never defined, from the activity", async () => {
    const screen = await open({
      fieldSchema: [sala],
      customFields: { sala: "Anexo" },
    });
    expect(shown(screen)).toContain("Sala");
    expect(shown(screen)).not.toContain("Agregar campo");
    const input = screen.all((n) => n.props.value === "Anexo")[0];
    await screen.fire(input, "onChange", { target: { value: "Patio" } });
    // What is saved keeps the definition and carries the new value.
    await go(screen, "Publicar");
    const [saved] = env.actions.saveMeeting.mock.calls[0];
    expect(saved.blocks[0]).toMatchObject({
      fieldSchema: [sala],
      customFields: { sala: "Patio" },
    });
  });
  it("without fields there is no «Opciones avanzadas»", async () => {
    const screen = await open({});
    expect(shown(screen)).not.toContain("Opciones avanzadas");
    expect(shown(screen)).not.toContain("Campos de esta actividad");
  });
});

describe("one notice of what is missing", () => {
  const item = (key: string): MissingItem => ({
    key,
    title: `Puesto ${key} sin asignar`,
    detail: "Música",
    critical: false,
    href: "/cronograma",
  });
  const draw = (missing: MissingItem[] | null, led = 0) =>
    mount(
      h(MeetingEditor, {
        initial: {
          ...demo.snapshot,
          blocks: demo.snapshot.blocks.map((b, i) =>
            i < led ? { ...b, guests: [{ name: "Invitada", role: "" }] } : b,
          ),
        },
        catalog,
        missing,
        statusLine: h("p", null, "Todo cubierto"),
      }),
    );
  const said = (screen: Screen) =>
    screen.textContent().match(/Faltan? \d+ \S+/g) ?? [];

  it("counts posts, tasks and activities without a responsible together", async () => {
    const screen = await draw([item("a"), item("b")], 1);
    expect([...new Set(said(screen))]).toEqual(["Faltan 5 cosas"]);
    expect(screen.byClass("missing-card")).toHaveLength(1);
    expect(screen.textContent()).toContain("Mensaje sin responsable");
    // «Todo cubierto» is about the posts: it cannot sit next to it.
    expect(screen.textContent()).not.toContain("Todo cubierto");
  });
  it("leaves the status line alone when nothing is missing", async () => {
    const screen = await draw([], demo.snapshot.blocks.length);
    expect(screen.byClass("missing-card")).toHaveLength(0);
    expect(screen.textContent()).toContain("Todo cubierto");
  });
  it("counts live: naming who leads takes its row out", async () => {
    const screen = await draw([], 3);
    expect(said(screen)).toEqual(["Falta 1 cosa"]);
    const row = screen
      .byClass("missing-card")
      .flatMap((card) => screen.all((n) => n.type === "button", [card]))[0];
    await screen.fire(row, "onClick");
    expect(shown(screen)).toContain("Responsables (0)");
    await go(screen, "Elegir a Ana");
    expect(screen.byClass("missing-card")).toHaveLength(0);
  });
  it("without the posts it only speaks of the activities", async () => {
    expect(said(await draw(null, 2))[0]).toBe("Faltan 2 responsables");
  });
});

describe("the minutes of a new activity", () => {
  it("are the ones its type had last time, or five", async () => {
    const type = (id: string, name: string, lastSeconds?: number) => ({
      id: `c0000000-0000-4000-8000-00000000000${id}`,
      name,
      fieldSchema: [],
      lastSeconds,
    });
    const alabanza = type("1", "Alabanza", 1500);
    const screen = await mount(
      h(MeetingEditor, {
        initial: demo.snapshot,
        catalog: {
          ...catalog,
          blockTypes: [alabanza, type("2", "Ofrenda")],
        },
      }),
    );
    const add = async (name: string, by: object | null) => {
      await screen.fire(screen.one("QuickAdd"), "onAdd", name, by);
      return (screen.byType("SortableBlock").at(-1)!.props.block as EditorBlock)
        .durationSeconds;
    };
    expect(await add("Alabanza", alabanza)).toBe(1500);
    expect(await add("Ofrenda", type("2", "Ofrenda"))).toBe(300);
    expect(await add("Otra", null)).toBe(300);
    expect(env.actions.saveMeeting).not.toHaveBeenCalled();
  });
});
