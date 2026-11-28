import { beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { cssValue } from "./helpers/css-rules";

const m = vi.hoisted(() => ({ editor: vi.fn() }));
// Plan 4.3: la tarjeta «Ensayo de mi equipo» vive en el mismo archivo y usa
// sus propias acciones; acá solo se prueban las del alta común.
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.editor,
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/catalogos/actions", () => ({
  applyTemplateSelected: vi.fn(),
  deleteBlockType: vi.fn(),
  deleteTemplate: vi.fn(),
  renameTemplate: vi.fn(),
  replaceTemplateDefinition: vi.fn(),
  saveBlockType: vi.fn(),
  saveTemplate: vi.fn(),
  createTemplate: vi.fn(),
  saveBlockTemplate: vi.fn(),
  deleteBlockTemplate: vi.fn(),
  saveMeetingType: vi.fn(),
  deleteMeetingType: vi.fn(),
  saveMeetingBase: vi.fn(),
  setMeetingBaseArchived: vi.fn(),
  renameSeries: vi.fn(),
  setSeriesArchived: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Catalogos from "../src/app/(interno)/cronograma/catalogos/page";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";
import { BlockPicker } from "@/components/editor/block-picker";
import { PredefinedBlockMenu } from "@/components/editor/parts-editor";

// EDIT-14: el editor se reparte entre el raíz y el panel de detalle.
const editor =
  readFileSync("src/components/editor/meeting-editor.tsx", "utf8") +
  readFileSync("src/components/editor/detail-panel.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

const table = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order", "is"]) c[k] = () => c;
  c.limit = () => Promise.resolve({ data: rows, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
const text = async (el: Promise<React.ReactElement> | React.ReactElement) => {
  const { prelude } = await prerender(await el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

// R-17 · Nueva reunión without templates explains the way to make one.
it("sin plantillas, Nueva reunión explica cómo crear una y sigue enlazando al catálogo", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, { types: [], series: [], templates: [] } as never),
  );
  expect(html).toContain("Todavía no hay plantillas.");
  expect(html).toContain("guardá una reunión");
  expect(html).toContain("Guardar como plantilla");
  expect(html).toContain('href="/cronograma/catalogos"');
  expect(html).not.toContain(">Crear una plantilla<");
});
it("con plantillas, Nueva reunión no muestra ese aviso", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [],
      series: [],
      templates: [{ id: "p", name: "Base" }],
    } as never),
  );
  expect(html).not.toContain("Todavía no hay plantillas");
});

// R-18 · The series name looks like a field.
it("el nombre de la serie se dibuja como campo con etiqueta visible", async () => {
  m.editor.mockResolvedValue({
    orgId: "org",
    client: {
      from: (name: string) =>
        table(
          name === "series"
            ? [{ id: "s1", title: "Domingos", archived_at: null }]
            : [],
        ),
      rpc: async () => ({ data: { count: 3, canRename: true }, error: null }),
    },
  });
  const html = await text(Catalogos({ searchParams: Promise.resolve({}) }));
  const form =
    html.match(
      /<form[^>]*>(?:(?!<\/form>).)*Renombrar 3 reuniones.*?<\/form>/s,
    )?.[0] ?? "";
  expect(form).toMatch(
    /<label class="field">[^<]*Nombre de la serie[^]*<input[^>]*name="name"[^>]*value="Domingos"/,
  );
  expect(form).toContain("Renombrar 3 reuniones");
  expect(html).toContain("Archivar");
});

// R-5 · One word for the concept: «actividad».
it("el selector y los botones del editor dicen «actividad», no «bloque»", () => {
  const picker = renderToStaticMarkup(
    h(BlockPicker, {
      types: [],
      onClose: () => {},
      onCreate: () => {},
    } as never),
  );
  expect(picker).toContain(">Agregar actividad</h2>");
  expect(picker).toContain("Buscar tipo de actividad");
  expect(picker).not.toContain("Agregar bloque");
  expect(picker).not.toContain("Buscar tipo de bloque");
  const source = readFileSync("src/components/editor/block-picker.tsx", "utf8");
  expect(source).toContain("Crear actividad");
  expect(source).not.toContain("Crear bloque");
  expect(editor).not.toContain("Agregar bloque");
  expect(editor).toContain("Actividad agregada al borrador");
});

// R-24 · The predefined menu label is hidden, not printed beside the buttons.
it("la etiqueta «Bloque predefinido» queda oculta de verdad", () => {
  const html = renderToStaticMarkup(
    h(PredefinedBlockMenu, { disabled: false, onAdd: () => {} }),
  );
  const cls = html.match(/<span class="([^"]+)">Bloque predefinido/)?.[1] ?? "";
  expect(cls).not.toBe("");
  expect(cssValue(`.${cls}`, "position")).toBe("absolute");
  expect(cssValue(`.${cls}`, "clip")).toBeDefined();
  // The select still carries its visible placeholder and its option list.
  expect(html).toMatch(
    /<option[^>]*value=""[^>]*>Bloque predefinido…<\/option>/,
  );
});
it("las demás etiquetas ocultas (carga) usan una clase que existe", () => {
  expect(cssValue(".sr-only", "position")).toBe("absolute");
  expect(css).toContain(".visually-hidden");
});

// R-3 · Deleting the activity open in the mobile sheet closes the sheet.
it("borrar la actividad abierta en el panel móvil cierra el panel", () => {
  const fn = editor.match(
    /function removeWithUndo\(key: string\) \{[\s\S]*?\n {2}\}\n/,
  )?.[0];
  expect(fn).toBeDefined();
  expect(fn).toMatch(/editStack\.current === key/);
  expect(fn).toMatch(/editBefore\.current = null;\s*editStack\.close\(\)/);
});

// R-4 · The «…» menu is one popover with three items alike.
it("el menú «…» agrupa sus tres ítems con el mismo estilo", () => {
  const menu = editor.match(
    /<details className="block-menu"[\s\S]*?<\/details>/,
  )?.[0];
  expect(menu).toBeDefined();
  expect(menu).toContain('className="block-menu-panel"');
  // «Eliminar» is a ghost button like «Duplicar», not a bordered icon button.
  expect(menu).not.toContain('className="icon-button"');
  expect(menu).toMatch(
    /<Button[^>]*aria-label=\{`Eliminar \$\{active\.name\}`\}/,
  );
  expect(menu).toContain("Eliminar");
  expect(cssValue(".block-menu-panel", "position")).toBe("absolute");
  expect(cssValue(".block-menu-panel", "z-index")).toBeDefined();
  expect(cssValue(".block-menu-panel", "background")).toBe("var(--panel)");
  expect(cssValue(".block-menu-panel button", "justify-content")).toBe(
    "flex-start",
  );
});

it("el menú «…» conserva Duplicar, Guardar como plantilla de bloque y el borrado con su nombre accesible", () => {
  const menu = editor.match(
    /<details className="block-menu"[\s\S]*?<\/details>/,
  )?.[0];
  expect(menu).toContain("Duplicar actividad");
  expect(menu).toContain("Guardar como plantilla de bloque");
  expect(menu).toContain("requestDelete(active.clientKey)");
  expect(menu).toContain('aria-label="Más acciones de actividad"');
});
