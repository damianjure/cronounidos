import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InterruptionPanel } from "@/components/live/interruption-panel";
import { interruptionView } from "@/lib/live/interruption";
import { liveInterruption } from "@/lib/live/model";
import { cssValue } from "./helpers/css-rules";

const pending = (over: Record<string, unknown> = {}) =>
  liveInterruption.parse({
    pending: true,
    requestedByName: "Ana",
    answer: null,
    secondsSinceRequest: 10,
    canConfirm: false,
    isController: false,
    ...over,
  });
const render = (interruption: ReturnType<typeof pending>, canLead = true) =>
  renderToStaticMarkup(
    h(InterruptionPanel, {
      view: interruptionView(interruption, "running", canLead),
      busy: false,
      choice: "interrupt",
      onChoice: vi.fn(),
      onAct: vi.fn(),
    }),
  );

it("R-7: the panel names the answer the controller already gave", () => {
  const html = render(pending({ canConfirm: true, answer: "finish" }));
  expect(html).toContain("Quien controla respondió");
  expect(html).toContain("<strong>Terminó</strong>");
  expect(render(pending({ canConfirm: true }))).not.toContain(
    "Quien controla respondió",
  );
});

it("R-7: the choice selector is a labelled, boxed field", () => {
  const html = render(pending({ canConfirm: true }));
  expect(html).toMatch(
    /<label class="field">Qué pasa con la actividad en curso<select/,
  );
  expect(html).toContain("Dejarla interrumpida");
  expect(html).toContain("Cancelar la solicitud");
});

it("R-7: the controller still gets both answers", () => {
  const html = render(pending({ isController: true }));
  expect(html).toContain("Terminó");
  expect(html).toContain("Se interrumpió");
});

it("R-7/R-8: the panel keeps room for the fixed bar and the menu rows share one outline", () => {
  expect(cssValue(".live-interruption", "scroll-margin-bottom")).toContain(
    "180px",
  );
  expect(
    cssValue(".live-more-content > details > summary", "border"),
  ).toContain("var(--control)");
});
