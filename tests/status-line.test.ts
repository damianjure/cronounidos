import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusLine } from "@/components/meeting/status-line";
import type { MeetingPending } from "@/lib/staffing/pending";

const base: MeetingPending = {
  headline: "Faltan 3 requeridos",
  detail: "Proyección, Cámara y Letras",
  critical: 1,
  ready: false,
  open: [],
  resolved: [],
};
const draw = (pending: MeetingPending) =>
  renderToStaticMarkup(createElement(StatusLine, { pending }));

describe("StatusLine", () => {
  it("es un botón que abre la hoja; cerrada no dibuja la hoja", () => {
    const html = draw(base);
    expect(html).toContain('class="people-summary status-line"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain("Faltan 3 requeridos");
    expect(html).toContain("1 crítico");
    expect(html).not.toContain("Qué falta");
  });

  it("con varios críticos pluraliza y sin ninguno no muestra la píldora roja", () => {
    expect(draw({ ...base, critical: 2 })).toContain("2 críticos");
    expect(draw({ ...base, critical: 0 })).not.toContain("crítico");
  });

  it("cubierto: «Lista» en verde, sin críticos", () => {
    const html = draw({
      ...base,
      headline: "Todo cubierto",
      critical: 0,
      ready: true,
    });
    expect(html).toContain("Todo cubierto");
    expect(html).toContain("Lista");
    expect(html).toContain('data-tone="ok"');
  });
});
