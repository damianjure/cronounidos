import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/(interno)/personas/create-actions", () => ({
  createPerson: vi.fn(),
}));
import { PersonCreateForm } from "@/components/directory/person-create-panel";

const props = {
  teams: [
    {
      id: "00000000-0000-4000-8000-0000000000b1",
      name: "Sonido",
      active: true,
    },
  ],
  roles: [],
  canContact: true,
  onDirty: () => {},
  onBusy: () => {},
  onCancel: () => {},
  onAnother: () => {},
};
const html = (extra: object) =>
  renderToStaticMarkup(
    createElement(PersonCreateForm, { ...props, canAdmin: false, ...extra }),
  );

describe("person create form access section", () => {
  it("hides access, special role, birthday and note from a non-Admin", () => {
    const out = html({});
    expect(out).not.toContain("Rol especial");
    expect(out).not.toContain("Cumpleaños");
    expect(out).not.toContain("Nota interna");
    expect(out).not.toContain('name="accessSpecial"');
  });
  it("shows the new access and no legacy profile to Admin", () => {
    const out = html({ canAdmin: true, canPrivate: true });
    expect(out).toContain("Rol especial");
    expect(out).toContain("Consulta");
    expect(out).toContain("Administrador");
    expect(out).toContain('type="date"');
    expect(out).toContain("0/280");
    expect(out).not.toMatch(/Perfil solicitado|Planificador|>Editor</);
  });
});
