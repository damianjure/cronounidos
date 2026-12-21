import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/cronograma/x",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  setMessageSlidesShared: vi.fn(),
}));
import { MeetingEditor } from "@/components/editor/meeting-editor";
import {
  ShareSlides,
  changeSlidesShare,
} from "@/components/editor/share-slides";
import { demoEditor } from "@/lib/editor/demo";

// Etapa E · «Pasar las diapositivas a Multimedia» in the activity's Mensaje.
const MESSAGE = "99999999-9999-4999-8999-999999999999";
const render = (opts: {
  slidesShare?: { meetingId: string; marked: string[] } | null;
  withMessage?: boolean;
}) => {
  const { snapshot, catalog } = demoEditor();
  const block = snapshot.blocks[2];
  if (opts.withMessage ?? true) block.messageIds = [MESSAGE];
  catalog.messages = [{ id: MESSAGE, name: "La casa sobre la roca" }];
  return renderToStaticMarkup(
    h(MeetingEditor, {
      initial: snapshot,
      catalog,
      demo: true,
      initialBlock: block.clientKey,
      slidesShare: opts.slidesShare ?? null,
    }),
  ).replace(/<!-- -->/g, "");
};
const LABEL = "Pasar las diapositivas a Multimedia";

it("is offered, unticked, only to who may mark and when the activity has a message", () => {
  const html = render({ slidesShare: { meetingId: "m", marked: [] } });
  expect(html).toContain(LABEL);
  expect(html).not.toMatch(/checked=""[^>]*\/>\s*Pasar las diapositivas/);
  expect(html).toContain("Multimedia recibe solo el enlace");
  expect(render({ slidesShare: null })).not.toContain(LABEL);
  expect(
    render({
      slidesShare: { meetingId: "m", marked: [] },
      withMessage: false,
    }),
  ).not.toContain(LABEL);
});

it("an activity not saved yet says to save the meeting first and cannot be ticked", () => {
  const html = renderToStaticMarkup(
    h(ShareSlides, {
      checked: false,
      saved: false,
      onChange: async () => null,
    }),
  );
  expect(html).toContain("Guardá la reunión primero");
  expect(html).toContain("disabled");
  // The editor passes the saved keys: a saved activity is not blocked.
  const editor = render({ slidesShare: { meetingId: "m", marked: [] } });
  expect(editor).not.toContain("Guardá la reunión primero");
});

it("a saved activity shows the ticked state it already has", () => {
  const html = renderToStaticMarkup(
    h(ShareSlides, {
      checked: true,
      saved: true,
      onChange: async () => null,
    }),
  );
  expect(html).toContain('checked=""');
  expect(html).not.toContain("Guardá la reunión primero");
  expect(html).not.toContain("disabled");
});

it("a failed save goes back to the previous state and says so", async () => {
  const states: boolean[] = [];
  const message = await changeSlidesShare(
    true,
    async () => ({ ok: false, message: "No se pudo cambiar." }),
    (v) => states.push(v),
  );
  expect(states).toEqual([true, false]);
  expect(message).toBe("No se pudo cambiar.");
  const thrown: boolean[] = [];
  const text = await changeSlidesShare(
    false,
    async () => {
      throw new Error("offline");
    },
    (v) => thrown.push(v),
  );
  expect(thrown).toEqual([false, true]);
  expect(text).toMatch(/No se pudo cambiar/);
});

it("a saved change stays and reports nothing", async () => {
  const states: boolean[] = [];
  expect(
    await changeSlidesShare(
      true,
      async () => ({ ok: true }),
      (v) => states.push(v),
    ),
  ).toBeNull();
  expect(states).toEqual([true]);
});
