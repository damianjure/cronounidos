import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: "approved" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/inicio" }));
vi.mock("@/components/use-nav-context", () => ({
  useNavContext: () => ({ context: null, access: m.access }),
}));
vi.mock("@/components/display-mode", () => ({
  useDisplayMode: () => ({ desktop: true, mobile: false }),
}));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));

import { Shell } from "@/components/shell";
import { cssValue } from "./helpers/css-rules";

function renderShell(access: string) {
  m.access = access;
  return renderToStaticMarkup(createElement(Shell, null, "Contenido"));
}

it("offers the account links and sign-out in the member topbar", () => {
  const html = renderShell("approved");
  const topbar = html.split('<header class="topbar">')[1].split("</header>")[0];
  expect(topbar).toContain("data-menu");
  expect(topbar).toContain('aria-label="Menú de cuenta"');
  expect(topbar).toContain('href="/inicio">Inicio');
  expect(topbar).toContain('href="/cuenta">Mi cuenta');
  expect(topbar).toMatch(/<form[\s\S]*type="submit"[\s\S]*Cerrar sesión/);
});

it.each(["anonymous", "pending", "loading"])(
  "does not render account actions for %s",
  (access) => {
    const html = renderShell(access);
    expect(html).not.toContain('aria-label="Menú de cuenta"');
    expect(html).not.toContain("Cerrar sesión");
  },
);

// Owner, 29/12/2026: a square box showed its corners behind the round initials.
it("draws the account button as round as the initials inside it", () => {
  expect(cssValue(".avatar", "border-radius")).toBe("var(--radius-pill)");
  expect(
    cssValue(
      ".topbar-actions > .overflow-menu > summary::before",
      "border-radius",
    ),
  ).toBe("var(--radius-pill)");
});
