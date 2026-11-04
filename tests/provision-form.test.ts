import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/(interno)/administracion/inline-actions", () => ({
  provisionAccountInline: vi.fn(),
  sendDirectoryRequest: vi.fn(),
  approveDirectoryRequest: vi.fn(),
}));
import { ProvisionAccountForm } from "../src/components/directory/access-forms";

it("the account form only invites by email: no method choice, no temporary password", () => {
  const html = renderToStaticMarkup(createElement(ProvisionAccountForm));
  const names = [...html.matchAll(/<(?:input|select)[^>]*name="([^"]+)"/g)].map(
    (m) => m[1],
  );
  expect(names).toEqual(["displayName", "email"]);
  expect(html).not.toContain("Contraseña temporal");
  expect(html).not.toContain("Crear con contraseña");
  expect(html).not.toContain('name="password"');
  expect(html).toContain("Revisar invitación");
});
