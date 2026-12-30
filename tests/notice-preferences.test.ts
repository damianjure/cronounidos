import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { NoticePreferences } from "../src/components/notice-preferences";
import { mailSummary, mutedFromChecked } from "../src/lib/mail-preferences";
import { sendFeedbackEmail } from "../src/lib/feedback/email";

const render = async (muted: string[] = []) => {
  const { prelude } = await prerender(
    createElement(NoticePreferences, {
      action: async () => {},
      muted,
      reminderHour: 17,
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("renders the three approved switches, the same for everybody", async () => {
  const html = await render();
  let at = -1;
  for (const text of [
    "Correos",
    "Elegí qué te llega por correo. En la Bandeja ves todo igual.",
    "Lo que me toca",
    "Asignaciones, cambios y el recordatorio del día anterior.",
    "Pedidos y respuestas",
    "Lo que espera tu respuesta y lo que te contestan.",
    "Resúmenes",
    "Tu semana, los lunes.",
    "Seguridad y cuenta",
    "Siempre llegan: contraseña, ingreso con Google, invitación.",
    "Recordatorio de tareas",
    "El día anterior a las",
  ]) {
    const next = html.indexOf(text, at + 1);
    expect(next, text).toBeGreaterThan(at);
    at = next;
  }
  expect(html.match(/role="switch"/g)).toHaveLength(3);
  expect(html).not.toContain("Como Responsable");
  expect(html).toMatch(/<option value="17" selected[^>]*>17:00/);
  expect(html.match(/Guardar/g)).toHaveLength(1);
});

it("each switch is named by its title and described by its detail", async () => {
  const html = await render();
  for (const key of ["topic_mine", "topic_asks", "topic_summary"]) {
    const input = html.match(
      new RegExp(`<input[^>]*role="switch"[^>]*value="${key}"[^>]*>`),
    )![0];
    expect(input).toContain(`aria-labelledby="${key}-name"`);
    expect(input).toContain(`aria-describedby="${key}-detail"`);
    expect(html).toContain(`id="${key}-name"`);
    expect(html).toContain(`id="${key}-detail"`);
  }
});

it("reflects a switch turned off as unchecked", async () => {
  const html = await render(["topic_asks"]);
  expect(html.match(/checked=""/g)).toHaveLength(2);
});

it("counts the switches that are on", () => {
  expect(mailSummary([], 17)).toBe("Correos: 3 de 3 · Tareas 17:00");
  expect(mailSummary(["topic_mine"], 9)).toBe("Correos: 2 de 3 · Tareas 09:00");
  // A single kind muted from outside the screen is not a switch turned off.
  expect(mailSummary(["assigned"], 17)).toBe("Correos: 3 de 3 · Tareas 17:00");
});

it("stores the switches left off", () => {
  const all = ["topic_mine", "topic_asks", "topic_summary"];
  expect(mutedFromChecked(all, ["topic_mine"])).toEqual([
    "topic_asks",
    "topic_summary",
  ]);
  expect(mutedFromChecked(all, all)).toEqual([]);
  expect(mutedFromChecked(all, [])).toEqual(all);
});

it("refuses a form that does not bring the three switches", () => {
  // The list by kind, still open in a tab from before: saving it must not
  // turn everything off.
  expect(mutedFromChecked(["assigned", "removed"], ["assigned"])).toBeNull();
  expect(mutedFromChecked(["topic_mine"], [])).toBeNull();
  expect(mutedFromChecked([], [])).toBeNull();
});

it("the feedback mail ends with the link to choose notices", async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ messageId: "x" }, { status: 201 }),
  );
  await sendFeedbackEmail(
    {
      requestId: "90000000-0000-4000-8000-000000000001",
      leaseToken: "90000000-0000-4000-8000-000000000002",
      recipient: "a@example.invalid",
      sender: "c@example.invalid",
      origin: "https://crono.example.invalid",
    },
    "fictitious-api-key-only",
    fetcher as unknown as typeof fetch,
  );
  const body = JSON.parse(
    (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as string,
  );
  expect(body.textContent).toMatch(
    /Elegir qué avisos recibir: https:\/\/crono\.example\.invalid\/cuenta\?abrir=notificaciones$/,
  );
});

it("sign-in keeps the deep link", async () => {
  const { signInUrl } = await import("../src/lib/session-expired");
  expect(signInUrl("/cuenta?abrir=notificaciones", false)).toBe(
    `/ingresar?volver=${encodeURIComponent("/cuenta?abrir=notificaciones")}`,
  );
});
