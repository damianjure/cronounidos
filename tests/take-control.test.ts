import { expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TakeControl } from "../src/components/live/take-control";

const render = (over: Partial<Parameters<typeof TakeControl>[0]>) =>
  renderToStaticMarkup(
    h(TakeControl, {
      online: true,
      pending: false,
      confirming: false,
      controllerName: "Ana",
      onAsk: () => {},
      onCancel: () => {},
      onConfirm: () => {},
      ...over,
    }),
  );
const button = (html: string, label: string) =>
  html.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0] ?? "";

it("offline, «Tomar el control» is disabled and the reason is visible", () => {
  const html = render({ online: false });
  expect(button(html, "Tomar el control")).toContain("disabled");
  expect(html).toContain("Sin conexión: no se puede tomar el control");
});
it("offline, the confirmation button is disabled too", () => {
  const html = render({ online: false, confirming: true });
  expect(button(html, "Sí, tomar el control")).toContain("disabled");
  expect(html).toContain("Sin conexión");
});
it("online, both buttons work and no offline reason shows", () => {
  for (const confirming of [false, true]) {
    const html = render({ confirming });
    const label = confirming ? "Sí, tomar el control" : "Tomar el control";
    expect(button(html, label)).not.toBe("");
    expect(button(html, label)).not.toContain("disabled");
    expect(html).not.toContain("Sin conexión");
  }
  expect(render({}).includes("Ana tiene el control")).toBe(true);
});

// VIVO-2: the server's refusal must show next to the button, not only in the
// banner at the top of the page (out of sight on a phone).
it("shows the server's refusal right next to the button, in both states", () => {
  for (const confirming of [false, true]) {
    const html = render({
      confirming,
      error: "Para tomar el control tenés que estar confirmado.",
    });
    expect(html).toMatch(
      /<p[^>]*role="alert"[^>]*>Para tomar el control tenés que estar confirmado\.<\/p>/,
    );
  }
  expect(render({})).not.toContain('role="alert"');
});
it("si el servidor no lo permitiría (canTake=false) no se ofrece el botón y se explica (T4-c)", () => {
  const html = render({ canTake: false });
  expect(button(html, "Tomar el control")).toBe("");
  expect(html).toContain("Ana tiene el control");
  expect(html).toContain("confirmado");
});
it("con canTake=true o sin dato el botón sigue (compatibilidad)", () => {
  for (const canTake of [true, null])
    expect(button(render({ canTake }), "Tomar el control")).not.toBe("");
});

it("tells the substitute what they are and when they may take over", () => {
  const html = render({ canTake: false, isSubstitute: true });
  expect(html).toContain(
    "Ana tiene el control: podés mirar, no avanzar. Sos suplente: si pierde la señal y confirmaste que venís, vas a poder tomarlo.",
  );
  expect(html).not.toContain("si quedás confirmado en esta reunión");
  // Everyone else reads the same as before.
  expect(render({ canTake: false })).toContain(
    "Podrás tomarlo si quedás confirmado en esta reunión o si pierde la señal.",
  );
  expect(render({ canTake: false })).not.toContain("suplente");
});

it("while it is being taken, the question stays and its button says so", () => {
  const html = render({ confirming: true, pending: true });
  expect(html).toContain("¿Tomar el control?");
  const busy = button(html, "Tomando el control…");
  expect(busy).toContain('aria-busy="true"');
  expect(busy).toContain("disabled");
  expect(html).not.toContain("Cancelar");
  expect(html).not.toContain("Sí, tomar el control");
});
