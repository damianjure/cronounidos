// S14 (26/12/2026): the selects of «Más» and «Mensaje» do not offer blocked accounts.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ message: vi.fn(), parts: vi.fn() }));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  setMessageSlidesShared: vi.fn(),
}));
vi.mock("@/components/editor/new-message", () => ({
  NewMessage: (props: unknown) => {
    m.message(props);
    return null;
  },
}));
vi.mock("@/components/editor/parts-editor", () => ({
  PartsEditor: (props: unknown) => {
    m.parts(props);
    return null;
  },
}));
vi.mock("@/components/editor/catalog-choices", () => ({
  CatalogChoices: ({ header }: { header?: unknown }) => header ?? null,
}));
vi.mock("@/components/editor/detail-advanced", () => ({
  DetailAdvanced: () => null,
}));
vi.mock("@/components/editor/paste-link", () => ({ PasteLink: () => null }));
vi.mock("@/components/editor/custom-fields", () => ({
  CustomFields: () => null,
}));
import { DetailMessageTab } from "@/components/editor/detail-message-tab";
import { DetailMoreTab } from "@/components/editor/detail-more-tab";

const people = [
  { id: "ana", name: "Ana Ficticia" },
  { id: "beto", name: "Beto Ficticio", blocked: true },
  { id: "caro", name: "Caro Ficticia", blocked: true },
];
const sub = (clientKey: string, personId: string | null) => ({
  clientKey,
  title: clientKey,
  offsetSeconds: 0,
  durationSeconds: 0,
  teamId: null,
  personId,
  notes: "",
  fieldSchema: [],
  customFields: {},
});

it("offers a blocked person only where they are already chosen", () => {
  const props = {
    active: {
      clientKey: "b",
      name: "Bienvenida",
      announcementIds: [],
      messageIds: [],
      resourceIds: [],
      subactivities: [sub("uno", "beto"), sub("dos", null)],
      parts: [{ clientKey: "p", personId: "caro" }],
    },
    catalog: {
      teams: [],
      people,
      announcements: [],
      messages: [],
      resources: [],
    },
    preacher: { canSee: true, canHide: false },
    slides: null,
    sharedSlides: new Set<string>(),
    conduct: { chosen: new Set<string>(), add: vi.fn() },
  } as never;
  const html = renderToStaticMarkup(h(DetailMoreTab, props));
  renderToStaticMarkup(h(DetailMessageTab, props));
  const selects = html
    .split("Responsable de la actividad en simultáneo")
    .slice(1)
    .map((part) => part.slice(0, part.indexOf("</select>")));
  expect(selects[0]).toContain("Beto Ficticio");
  expect(selects[0]).not.toContain("Caro Ficticia");
  expect(selects[1]).not.toContain("Beto Ficticio");
  expect(selects[1]).toContain("Ana Ficticia");
  const ids = (spy: typeof m.parts) =>
    (spy.mock.calls[0][0] as { people: { id: string }[] }).people.map(
      (p) => p.id,
    );
  expect(ids(m.message)).toEqual(["ana"]);
  // The parts editor filters each of its selects itself.
  expect(ids(m.parts)).toEqual(["ana", "beto", "caro"]);
});
