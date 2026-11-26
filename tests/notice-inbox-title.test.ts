import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    user: { id: "u" },
    client: {
      from: () => ({
        select: () => ({
          order: () => ({
            limit: async () => ({ data: [], error: null }),
          }),
        }),
      }),
    },
  }),
}));
vi.mock("@/app/(interno)/avisos/actions", () => ({}));

import Notices, { metadata } from "@/app/(interno)/avisos/page";

it("shows Notificaciones at /avisos without changing the filter route", async () => {
  const html = renderToStaticMarkup(
    await Notices({ searchParams: Promise.resolve({}) }),
  );
  expect(metadata.title).toBe("Notificaciones");
  expect(html).toContain("<h1>Notificaciones</h1>");
  expect(html).toContain('href="/avisos?ver=todos"');
});

it("names Coordinación in the swap status", async () => {
  const html = renderToStaticMarkup(
    await Notices({ searchParams: Promise.resolve({ ok: "cambio" }) }),
  );
  expect(html).toContain(
    'role="status">Pedido enviado. Te avisamos cuando Coordinación lo resuelva.</p>',
  );
});
