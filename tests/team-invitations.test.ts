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
  TeamInvitations,
  type InvitationRow,
  type LinkRow,
} from "@/components/team-invitations";

const T = "11111111-1111-4111-8111-111111111111";
const read = (path: string) => readFileSync(path, "utf8");

function panel(
  props: Partial<{
    teamName: string;
    roster: { id: string; name: string }[];
    invitations: InvitationRow[];
    links: LinkRow[];
    canLink: boolean;
  }> = {},
) {
  return renderToStaticMarkup(
    createElement(TeamInvitations, {
      team: T,
      teamName: "Sonido",
      roster: [],
      invitations: [],
      links: [],
      canLink: true,
      ...props,
    }),
  );
}

it("«Mostrar QR» está junto al «Enlace para Integrantes»", () => {
  const html = panel();
  expect(html).toContain("Enlace para Integrantes");
  expect(html).toContain("Mostrar QR");
  // En ese orden: primero el enlace de siempre, después el código.
  expect(html.indexOf("Enlace para Integrantes")).toBeLessThan(
    html.indexOf("Mostrar QR"),
  );
  // El botón trae su diálogo modal.
  expect(html).toMatch(/<dialog[^>]*aria-modal="true"/);
});

it("sin permiso para el enlace tampoco se ofrece el QR", () => {
  const html = panel({ canLink: false });
  expect(html).not.toContain("Enlace para Integrantes");
  expect(html).not.toContain("Mostrar QR");
});

it("el panel le dice al QR si el equipo es Coordinación", () => {
  // El nombre del equipo de Coordinación se muestra «Coordinación» en toda la
  // app; de ahí sale el área para nombrar «Coordinador de reunión». No se toca
  // la pantalla del equipo (fuera de la superficie de esta tarea).
  expect(read("src/components/team-invitations.tsx")).toMatch(
    /areaKey=\{teamName === "Coordinación" \? "program" : null\}/,
  );
});
