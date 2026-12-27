import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prestartSummary } from "@/lib/live/presentation";
import { LiveStartConfirm } from "@/components/live/live-start-confirm";

// F15A (auditoría UX 14/12): quien avisó que no viene figura como «No puede».
it("says «no puede» for who said they cannot come", () => {
  expect(prestartSummary({ unavailable: 1, pending: 2 })).toBe(
    "1 no puede · 2 sin responder",
  );
  expect(prestartSummary({ unavailable: 2, pending: 0 })).toBe("2 no pueden");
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
