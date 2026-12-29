import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  context: vi.fn(),
  redirect: vi.fn(),
  insert: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.context,
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("@/app/(interno)/personas/roles/actions", () => ({
  createRoles: vi.fn(),
}));

import { createTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import { BulkRolesForm } from "@/components/directory/bulk-roles-form";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";

// Proposals approved by the owner on 13/12/2026 (tanda 6).
describe("after saving the roles", () => {
  const render = (suggested: string[], nextHref?: string) =>
    renderToStaticMarkup(
      h(BulkRolesForm, {
        teams: [{ id: "t", name: "Música", suggested }],
        nextHref,
      }),
    );
  it("offers the next step when there is nothing left to save", () => {
    const html = render([], "/personas/cargar");
    expect(html).toContain('href="/personas/cargar"');
    expect(html).toContain("Cargar personas");
    expect(html).not.toContain("Guardar 0 funciones");
  });
  it("keeps the save button while roles are chosen", () => {
    const html = render(["Voz"], "/personas/cargar");
    expect(html).toContain("Guardar 1 función");
    expect(html).not.toContain('href="/personas/cargar"');
  });
  it("keeps the save button when there is no next step", () => {
    expect(render([])).toContain("Guardar 0 funciones");
  });
});

describe("the example template in the first meeting", () => {
  const render = (
    templates: { id: string; name: string }[],
    props: { startWithExample?: boolean } = {},
  ) =>
    renderToStaticMarkup(
      h(NewMeetingForm, {
        types: [],
        series: [],
        templates,
        example: true,
        ...props,
      }),
    );
  it("is offered while there is no template", () => {
    const html = render([]);
    expect(html).toContain("Ejemplo «Culto dominical»");
    expect(html).toContain("6 actividades y sus puestos");
    expect(html).not.toContain("plantilla-nueva");
    expect(html).toContain("En blanco");
  });
  it("from Ajustes it opens asking the date and the time, and creates", () => {
    const html = render([], { startWithExample: true });
    const when = html.slice(html.indexOf("¿Cuándo?"));
    expect(html).toMatch(
      /<div class="new-step" hidden=""><h2[^>]*>¿Desde dónde/,
    );
    expect(html).toContain('<input type="hidden" name="example" value="1"/>');
    expect(when).toContain('name="date"');
    expect(when).toContain('name="startLocalTime"');
    expect(when).toMatch(/name="title"[^>]*value="Culto dominical"/);
    expect(when).toContain(">Crear borrador</button>");
    // One screen: no more questions, and a single meeting.
    expect(html).not.toContain("¿Qué equipos participan?");
    expect(html).not.toContain("Siguiente");
    expect(html).not.toContain("Repetir cada semana");
  });
  it("gives way to the church's own templates", () => {
    expect(render([{ id: "p", name: "Domingo" }])).not.toContain("Ejemplo «");
  });
});

describe("saving a template", () => {
  const form = (extra: Record<string, string>) => {
    const data = new FormData();
    data.set("name", "Culto dominical");
    data.set("activities", "Bienvenida 5");
    for (const [key, value] of Object.entries(extra)) data.set(key, value);
    return data;
  };
  beforeEach(() => {
    m.redirect.mockClear();
    m.insert.mockResolvedValue({ error: null });
    const read = { eq: () => Promise.resolve({ data: [], error: null }) };
    m.context.mockResolvedValue({
      orgId: "org",
      client: { from: () => ({ select: () => read, insert: m.insert }) },
    });
  });
  const target = async (extra: Record<string, string>) => {
    await createTemplate(form(extra));
    return m.redirect.mock.calls[0]?.[0];
  };
  it("goes back to the settings", async () => {
    expect(await target({})).toBe("/cronograma/catalogos?plantilla=1");
  });
});
