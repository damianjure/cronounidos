import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prestartSummary } from "@/lib/live/presentation";
import { LiveStartConfirm } from "@/components/live/live-start-confirm";

// F15A (auditoría UX 14/12): lo que falta responder se ve junto a «Confirmar
// inicio», y quien avisó que no viene figura como «No puede».
it("says «no puede» for who said they cannot come", () => {
  expect(prestartSummary({ unavailable: 1, pending: 2 })).toBe(
    "1 no puede · 2 sin responder",
  );
  expect(prestartSummary({ unavailable: 2, pending: 0 })).toBe("2 no pueden");
  expect(prestartSummary({ unavailable: 0, pending: 0 })).toBeNull();
  expect(prestartSummary(null)).toBeNull();
});

it("shows the pending answers next to «Confirmar inicio»", () => {
  const html = renderToStaticMarkup(
    h(LiveStartConfirm, {
      summary: "1 no puede · 2 sin responder",
      answersHref: "/respuestas",
      disabled: false,
      onCancel: vi.fn(),
      onConfirm: vi.fn(),
    }),
  );
  const note = html.indexOf("Antes de empezar: 1 no puede · 2 sin responder");
  expect(note).toBeGreaterThan(-1);
  expect(note).toBeLessThan(html.indexOf("Confirmar inicio"));
  expect(html).toContain('href="/respuestas"');
  expect(html).not.toContain("no disponible");
});

it("asks only for the confirmation when nothing is pending", () => {
  const html = renderToStaticMarkup(
    h(LiveStartConfirm, {
      summary: null,
      answersHref: "/respuestas",
      disabled: false,
      onCancel: vi.fn(),
      onConfirm: vi.fn(),
    }),
  );
  expect(html).not.toContain("Antes de empezar");
  expect(html).toContain("Confirmar inicio");
});
