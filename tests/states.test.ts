import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { EmptyState } from "@/components/empty-state";
import { errorCopy } from "@/lib/connectivity";
import { readAppCss } from "./helpers/app-css";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/inicio",
}));
const css = readAppCss();

it("renders the empty state with title, hint and one action", () => {
  const html = renderToStaticMarkup(
    h(EmptyState, {
      title: "Todavía no hay reuniones",
      hint: "Creá la primera y armá su programa.",
      action: h("a", { href: "/cronograma/nueva" }, "Crear reunión"),
    }),
  );
  expect(html).toContain("<h2>Todavía no hay reuniones</h2>");
  expect(html).toContain("Creá la primera y armá su programa.");
  expect(html).toContain('href="/cronograma/nueva"');
});
it("omits the hint when none is given", () => {
  const html = renderToStaticMarkup(h(EmptyState, { title: "Sin avisos" }));
  expect(html).not.toMatch(/<p[ >]/);
});
it("renders the error state as an alert with a retry button and no jargon", async () => {
  const { ErrorState } = await import("@/components/error-state");
  const html = renderToStaticMarkup(
    h(ErrorState, { title: "No pudimos cargar las reuniones" }),
  );
  expect(html).toContain('role="alert"');
  expect(html).toContain("No pudimos cargar las reuniones");
  // Server render assumes a connection, so the generic copy shows; the
  // network copy is covered by tests/connectivity.test.ts.
  expect(html).toContain(errorCopy({ reachable: true, onLine: true }));
  expect(html).toContain(
    "Fue un problema nuestro. Probá de nuevo en unos segundos.",
  );
  expect(html).toContain("Reintentar");
  expect(html).not.toMatch(/error 5\d\d|exception|stack|undefined/i);
});
it("the page-level error state is the page's only h1", async () => {
  const { ErrorState } = await import("@/components/error-state");
  const page = renderToStaticMarkup(
    h(ErrorState, { title: "Falla", page: true }),
  );
  expect(page).toContain("<h1>Falla</h1>");
  const inline = renderToStaticMarkup(h(ErrorState, { title: "Falla" }));
  expect(inline).toContain("<h2>Falla</h2>");
  expect(readFileSync("src/app/(interno)/error.tsx", "utf8")).toContain(
    "ErrorState page",
  );
});
it("renders nothing for the offline banner while online (server render)", async () => {
  const { OfflineBanner } = await import("@/components/offline-banner");
  expect(renderToStaticMarkup(h(OfflineBanner))).toBe("");
});
it("keeps the internal menu on errors and shows the offline banner in the internal layout", () => {
  expect(readFileSync("src/app/(interno)/error.tsx", "utf8")).toContain(
    "ErrorState",
  );
  expect(readFileSync("src/app/(interno)/layout.tsx", "utf8")).toContain(
    "<OfflineBanner />",
  );
});
it("styles the offline banner and the busy button spinner, with reduced motion", () => {
  expect(css).toMatch(/\.offline-banner\s*\{/);
  expect(css).toMatch(/\.button\[aria-busy="true"\]::before/);
  expect(css).toMatch(
    /prefers-reduced-motion[^}]*\{[^@]*\.button\[aria-busy="true"\]::before\s*\{\s*animation:\s*none/,
  );
});
it("the Cronograma list uses the shared empty state with distinct first-use and no-result copy", () => {
  const page = readFileSync("src/app/(interno)/cronograma/page.tsx", "utf8");
  expect(page).toContain("<EmptyState");
  expect(page).toContain("Todavía no hay reuniones");
  expect(page).toContain("No hay reuniones con esos filtros");
  expect(page).toContain("Limpiar filtros");
});
it("draws its own panel only when asked, so it never nests a panel in a panel", () => {
  expect(renderToStaticMarkup(h(EmptyState, { title: "a" }))).toContain(
    'class="empty empty-state"',
  );
  expect(
    renderToStaticMarkup(h(EmptyState, { title: "a", framed: true })),
  ).toContain('class="panel empty empty-state"');
});

it("dates the offline copy: «hoy 18:40» the same day, the date otherwise", async () => {
  const { formatCopyTime } = await import("@/components/offline-banner");
  const now = new Date(2026, 10, 16, 20, 0).getTime();
  expect(formatCopyTime(new Date(2026, 10, 16, 18, 40).getTime(), now)).toBe(
    "hoy 18:40",
  );
  expect(formatCopyTime(new Date(2026, 10, 15, 9, 5).getTime(), now)).toBe(
    "15/11 09:05",
  );
});
