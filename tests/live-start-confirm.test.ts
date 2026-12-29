import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prestartSummary } from "@/lib/live/presentation";
import { LiveStartConfirm } from "@/components/live/live-start-confirm";

// The snapshot counts assignments: 13 people may owe 14 answers, so the notice
// names answers and «Personas» names people.
it("says it counts answers, not people", () => {
  expect(prestartSummary({ unavailable: 1, pending: 2 })).toBe(
    "1 «No puedo» · 2 respuestas pendientes",
  );
  expect(prestartSummary({ unavailable: 2, pending: 0 })).toBe("2 «No puedo»");
  expect(prestartSummary({ unavailable: 0, pending: 1 })).toBe(
    "1 respuesta pendiente",
  );
  expect(prestartSummary({ unavailable: 0, pending: 0 })).toBeNull();
  expect(prestartSummary(null)).toBeNull();
});

// 27/12/2026: the notice under the header already says it, so confirming does
// not repeat it.
it("asks only for the confirmation", () => {
  const html = renderToStaticMarkup(
    h(LiveStartConfirm, {
      disabled: false,
      onCancel: vi.fn(),
      onConfirm: vi.fn(),
    }),
  );
  expect(html).not.toContain("Antes de empezar");
  expect(html).toContain("Cancelar");
  expect(html).toContain("Confirmar inicio");
});
