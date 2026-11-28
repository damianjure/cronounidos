import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

// Plan 6.3 · «Mostrar QR» junto al «Enlace para Integrantes» (DECISIONS
// 25/11/2026). La pantalla pide al servidor qué roles puede entregar y dibuja el
// enlace de un uso como código; acá se fija lo que se ve y el cableado.
const m = vi.hoisted(() => ({
  levels: vi.fn(async () => ["collaborator"]),
  create: vi.fn(),
  close: vi.fn(),
}));
// La pantalla del canje (`/unirse`) para la segunda mitad del archivo.
const join = vi.hoisted(() => ({ access: vi.fn(), peek: vi.fn() }));
vi.mock("@/app/(interno)/mi-area/invitaciones-actions", () => ({
  loadQrLevels: m.levels,
  createQrLink: m.create,
  closeQrLink: m.close,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock("@/lib/auth", () => ({ accessContext: join.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: join.peek }),
}));
vi.mock("@/app/unirse/actions", () => ({
  joinTeam: vi.fn(),
  rememberLink: vi.fn(),
  dismissLink: vi.fn(),
}));
import { QrInvitation } from "@/components/invitaciones/qr-invitation";
import {
  QR_NOTE,
  QR_TTL_MINUTES,
  parseQrLevel,
  qrLevelLabel,
  qrLevelOptions,
} from "@/lib/qr-invitation";

const read = (path: string) => readFileSync(path, "utf8");
const team = "8d000000-0000-4000-8000-000000000001";
const render = () =>
  renderToStaticMarkup(
    createElement(QrInvitation, { team, teamName: "Sonido" }),
  );

it("el botón dice «Mostrar QR» y el diálogo se abre como modal", () => {
  const html = render();
  expect(html).toContain("Mostrar QR");
  expect(html).toMatch(/<dialog[^>]*aria-modal="true"/);
  expect(html).toContain("QR para sumar a alguien");
  // El estilo de diálogo nativo de la app: velo y ocultado cuando está cerrado
  // (con la clase de la confirmación el diálogo cerrado quedaría a la vista).
  expect(html).toMatch(/<dialog[^>]*class="team-request-dialog"/);
});

it("la nota dice el tope y que sirve para una sola persona", () => {
  expect(QR_TTL_MINUTES).toBe(10);
  expect(QR_NOTE).toMatch(/10 minutos/);
  expect(QR_NOTE).toMatch(/una sola persona/);
  expect(QR_NOTE).toMatch(/Al cerrar, el código se anula/);
  const html = render();
  expect(html).toContain("10 minutos");
});

it("el código se dibuja sobre papel: claro en los dos temas", () => {
  const src = read("src/components/invitaciones/qr-invitation.tsx");
  expect(src).toContain('fill="var(--paper)"');
  expect(src).toContain('fill="var(--paper-ink)"');
  expect(src).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

it("cerrar la pantalla anula el código que se mostró", () => {
  const src = read("src/components/invitaciones/qr-invitation.tsx");
  // El id del enlace que se generó vuelve al servidor al cerrar.
  expect(src).toMatch(
    /if \(state\.linkId\) release\.current\?\.requestSubmit\(\)/,
  );
  expect(src).toMatch(/name="linkId" value=\{state\.linkId \?\? ""\}/);
  expect(src).toMatch(/useActionState\(closeQrLink/);
  // Cada apertura (y cada cambio de rol) genera un código nuevo.
  expect(src).toMatch(
    /if \(open && level\) form\.current\?\.requestSubmit\(\)/,
  );
});

it("los roles que se pueden entregar llegan del servidor, no se escriben acá", () => {
  const src = read("src/components/invitaciones/qr-invitation.tsx");
  expect(src).toMatch(/loadQrLevels\(team\)/);
  expect(src).not.toMatch(/responsible: \[|admin/i);
});

it("solo existen Integrante y Responsable como niveles del código", () => {
  expect(parseQrLevel("collaborator")).toBe("collaborator");
  expect(parseQrLevel("responsible")).toBe("responsible");
  for (const value of ["admin", "owner", "administrator", "", null, 7])
    expect(parseQrLevel(value)).toBeNull();
});

it("cada equipo nombra sus roles como la app", () => {
  expect(qrLevelLabel("collaborator", { name: "Sonido" })).toBe(
    "Integrante de Sonido",
  );
  expect(qrLevelLabel("responsible", { name: "Sonido" })).toBe(
    "Responsable de Sonido",
  );
  expect(
    qrLevelLabel("collaborator", { name: "Programa", areaKey: "program" }),
  ).toBe("Integrante de Coordinación");
  expect(
    qrLevelLabel("responsible", { name: "Programa", areaKey: "program" }),
  ).toBe("Coordinador de reunión");
});

it("el selector respeta el orden y el conjunto que devolvió el servidor", () => {
  const team = { name: "Sonido" };
  expect(qrLevelOptions(["collaborator"], team)).toEqual([
    { value: "collaborator", label: "Integrante de Sonido" },
  ]);
  expect(qrLevelOptions(["collaborator", "responsible"], team)).toEqual([
    { value: "collaborator", label: "Integrante de Sonido" },
    { value: "responsible", label: "Responsable de Sonido" },
  ]);
  // Lo que no es un nivel no se muestra.
  expect(qrLevelOptions(["collaborator", "admin", "pastor"], team)).toEqual([
    { value: "collaborator", label: "Integrante de Sonido" },
  ]);
  expect(qrLevelOptions([], team)).toEqual([]);
});

describe("el canje dice el rol que trae el código", () => {
  const token = "b".repeat(64);

  async function page(link: Record<string, unknown>) {
    join.access.mockResolvedValue({ state: "approved" });
    join.peek.mockResolvedValue({ data: link, error: null });
    const { default: Join } = await import("@/app/unirse/page");
    return renderToStaticMarkup(
      await Join({ searchParams: Promise.resolve({ t: token }) }),
    );
  }

  it.each([
    [
      "Responsable de un equipo",
      { team: "Sonido", level: "responsible" },
      "como Responsable de Sonido",
    ],
    [
      "Coordinador de reunión",
      { team: "Programa", areaKey: "program", level: "responsible" },
      "como Coordinador de reunión",
    ],
    [
      "Integrante de Coordinación",
      { team: "Programa", areaKey: "program", level: "collaborator" },
      "como Integrante de Coordinación",
    ],
    [
      "Integrante de un equipo (el enlace de siempre)",
      { team: "Sonido", level: "collaborator" },
      "como Integrante.",
    ],
  ])("%s: %s", async (_name, link, phrase) => {
    const html = await page({ state: "pending", org: "Iglesia", ...link });
    expect(html).toContain(phrase);
    // Nada más de la pantalla cambia: el aviso de un solo uso sigue.
    expect(html).toContain("sirve una sola vez");
    // El código sigue viajando al canje, sin cambios.
    expect(html).toContain(`value="${token}"`);
  });

  it("un enlace viejo sin nivel se lee como Integrante", async () => {
    const html = await page({
      state: "pending",
      team: "Sonido",
      org: "Iglesia",
    });
    expect(html).toContain("como Integrante.");
  });

  it("un código anulado o vencido no muestra el rol ni el botón de unirse", async () => {
    const html = await page({ state: "cancelled" });
    expect(html).not.toContain("como ");
    expect(html).not.toContain("Unirme al equipo");
  });
});
