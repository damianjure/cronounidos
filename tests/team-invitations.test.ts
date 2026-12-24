import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

// Plan 6.3 · «Mostrar QR» vive junto al «Enlace para Integrantes» (DECISIONS
// 25/11/2026). Este archivo fija el montaje en el panel del equipo: el botón
// aparece con el enlace, no sin permiso, y el QR sabe si el equipo es
// Coordinación para nombrar bien sus roles.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: vi.fn() },
  }),
}));
vi.mock("@/app/(interno)/personas/invitaciones-actions", () => ({
  inviteProgramAccess: vi.fn(),
}));
vi.mock("@/app/(interno)/administracion/inline-actions", () => ({
  sendDirectoryRequest: vi.fn(),
  approveDirectoryRequest: vi.fn(),
  cancelDirectoryInvitation: vi.fn(),
  renewDirectoryInvitation: vi.fn(),
}));
import {
  InvitationList,
  InviteLink,
  type InvitationRow,
  type LinkRow,
} from "@/components/team-invitations";

import { InvitePersonForm } from "@/components/team/invite-person-form";

const T = "11111111-1111-4111-8111-111111111111";
const read = (path: string) => readFileSync(path, "utf8");

const list = (invitations: InvitationRow[], links: LinkRow[]) =>
  renderToStaticMarkup(createElement(InvitationList, { invitations, links }));

it("«Mostrar QR» está junto al enlace", () => {
  const html = renderToStaticMarkup(
    createElement(InviteLink, { team: T, teamName: "Sonido" }),
  );
  expect(html.indexOf("Crear enlace")).toBeGreaterThan(-1);
  // En ese orden: primero el enlace de siempre, después el código.
  expect(html.indexOf("Crear enlace")).toBeLessThan(html.indexOf("Mostrar QR"));
  // El botón trae su diálogo modal.
  expect(html).toMatch(/<dialog[^>]*aria-modal="true"/);
});

it("sin invitaciones ni enlaces no dibuja el bloque", () => {
  expect(list([], [])).toBe("");
});

it("lista juntas las invitaciones y los enlaces", () => {
  const html = list(
    [],
    [
      {
        id: "l",
        state: "pending",
        createdAt: "01/12/2026",
        until: "31/12/2026",
        reference: "Prueba",
      },
    ],
  );
  expect(html).toContain("Invitaciones");
  expect(html).toContain("Enlace creado el 01/12/2026");
  expect(html).toContain("Cancelar enlace");
});

it("el panel le dice al QR si el equipo es Coordinación", () => {
  // El nombre del equipo de Coordinación se muestra «Coordinación» en toda la
  // app; de ahí sale el área para nombrar «Coordinador de reunión».
  expect(read("src/components/team-invitations.tsx")).toMatch(
    /areaKey=\{teamName === "Coordinación" \? "program" : null\}/,
  );
});

it("an invitation that never left can be cancelled, not only retried", () => {
  const row = (status: string): InvitationRow => ({
    id: "r",
    name: "Ana Ficticia",
    email: "ana@example.invalid",
    state: "draft",
    status,
    until: null,
  });
  const failed = list([row("needs_review")], []);
  expect(failed).toContain("Reintentar envío");
  expect(failed).toContain("Cancelar invitación");
  expect(list([row("draft")], [])).toContain("Cancelar invitación");
  expect(list([row("sending")], [])).not.toContain("Cancelar invitación");
});

it("invites someone of the team only as Integrante, and says so", () => {
  const html = renderToStaticMarkup(
    createElement(InvitePersonForm, { team: T, person: "p" }),
  );
  expect(html).toContain('name="person" value="p"');
  expect(html).toContain(`name="access" value="collaborator:${T}"`);
  expect(html).toContain("Entra como Integrante.");
  expect(html).not.toContain("<select");
});
