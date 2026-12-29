import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/cronograma/x",
  useSearchParams: () => new URLSearchParams(),
}));
import { MeetingEditor } from "@/components/editor/meeting-editor";
import {
  NewMessage,
  addedNotice,
  messageForm,
  submitMessage,
} from "@/components/editor/new-message";
import { demoEditor } from "@/lib/editor/demo";
import type { FormResult } from "@/lib/ux-forms";

const people = [{ id: "p1", name: "Andrés Ejemplo" }];
const both = { canSee: true, canHide: true };
const input = {
  title: "La casa sobre la roca",
  slidesUrl: "https://www.canva.com/design/x",
  preacherId: "p1",
  hidden: true,
};
const render = (preacher: { canSee: boolean; canHide: boolean }) =>
  renderToStaticMarkup(
    h(NewMessage, {
      disabled: false,
      people,
      preacher,
      onCreate: async () => ({ message: "x" }),
    }),
  );

it("creates the message and hands back what the sheet attaches", async () => {
  const save = vi
    .fn<(form: FormData) => Promise<FormResult>>()
    .mockResolvedValue({ ok: true, message: "", savedId: "m1" });
  const result = await submitMessage(input, both, undefined, save);
  expect(result).toEqual({ added: { id: "m1", name: input.title } });
  const form = save.mock.calls[0][0];
  expect(form.get("kind")).toBe("messages");
  expect(form.get("title")).toBe(input.title);
  expect(form.get("slidesUrl")).toBe(input.slidesUrl);
  expect(form.get("preacherPersonId")).toBe("p1");
  expect(form.has("id")).toBe(false);
});

it("retrying after a failed preacher reuses savedId and makes no duplicate", async () => {
  const save = vi
    .fn()
    .mockResolvedValueOnce({ message: "falló el predicador", savedId: "m1" })
    .mockResolvedValueOnce({ ok: true, message: "", savedId: "m1" });
  const first = await submitMessage(input, both, undefined, save);
  expect(first).toEqual({ message: "falló el predicador", savedId: "m1" });
  const second = await submitMessage(input, both, "m1", save);
  expect(second).toEqual({ added: { id: "m1", name: input.title } });
  expect(save.mock.calls[0][0].has("id")).toBe(false);
  expect(save.mock.calls[1][0].get("id")).toBe("m1");
});

it("shows the preacher and the hide box only with permission", () => {
  const none = render({ canSee: false, canHide: false });
  expect(none).toContain("Nuevo mensaje");
  expect(none).not.toContain("Predicador</label>");
  expect(none).not.toContain('name="preacherPersonId"');
  expect(none).not.toContain("Ocultar el nombre del predicador");
  const see = render({ canSee: true, canHide: false });
  expect(see).toContain("Predicador");
  expect(see).toContain("Andrés Ejemplo");
  expect(see).not.toContain("Ocultar el nombre del predicador");
  expect(render(both)).toContain("Ocultar el nombre del predicador");
});

it("a hidden name is neither sent nor cleared", () => {
  const form = messageForm(input, { canSee: false, canHide: false });
  expect(form.has("preacherPersonId")).toBe(false);
  expect(form.has("preacherHiddenControl")).toBe(false);
  expect(form.has("preacherHidden")).toBe(false);
  const hideOnly = messageForm(input, { canSee: false, canHide: true });
  expect(hideOnly.has("preacherPersonId")).toBe(false);
  expect(hideOnly.get("preacherHiddenControl")).toBe("1");
  const shown = messageForm(
    { ...input, hidden: false },
    { canSee: true, canHide: true },
  );
  expect(shown.get("preacherPersonId")).toBe("p1");
  expect(shown.has("preacherHidden")).toBe(false);
});

it("keeps choosing an already loaded message, listed below the new one", () => {
  const { snapshot, catalog } = demoEditor();
  // The first activity is the one open, and only «Mensaje» has that tab.
  const blocks = snapshot.blocks.filter((b) => b.name === "Mensaje");
  expect(blocks).toHaveLength(1);
  const html = renderToStaticMarkup(
    h(MeetingEditor, {
      initial: { ...snapshot, blocks },
      catalog,
      demo: true,
    }),
  ).replace(/<!-- -->/g, "");
  expect(html).toContain('aria-label="Agregar Mensaje de prueba"');
  expect(html).toContain("Elegir uno ya cargado");
  expect(html.indexOf("Nuevo mensaje")).toBeLessThan(
    html.indexOf("Elegir uno ya cargado"),
  );
});

it("reminds that the meeting still has to be saved", () => {
  expect(addedNotice("La casa")).toBe(
    "Agregamos «La casa». Guardá la reunión para conservarlo.",
  );
});
