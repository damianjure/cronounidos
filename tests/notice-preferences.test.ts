import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { NoticePreferences } from "../src/components/notice-preferences";
import { mailSummary, mutedFromChecked } from "../src/lib/mail-preferences";
import { sendFeedbackEmail } from "../src/lib/feedback/email";

const render = async (responsibleOf: string[], muted: string[] = []) => {
  const { prelude } = await prerender(
    createElement(NoticePreferences, {
      action: async () => {},
      muted,
      responsibleOf,
      reminderHour: 17,
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("renders the approved texts as switches", async () => {
  const html = await render([]);
  for (const text of [
    "Correos",
    "Elegí qué te llega por correo. En Avisos ves todo igual.",
    "Mis tareas",
    "Te asignaron",
    "Cambió el día o la hora",
    "Te sacaron de una tarea",
    "Se canceló una reunión",
    "Recordatorio del día anterior",
    "Resumen de los lunes",
    "Preguntas",
    "¿Podés tal día?",
    "Te piden tu opinión",
    "Te falta responder",
    "Un pedido que espera tu respuesta",
    "¿Qué días podés servir?",
    "Un programa para revisar",
    "Invitaciones",
    "Venció una invitación tuya",
    "Seguridad y cuenta",
    "Siempre llegan: contraseña, ingreso con Google, invitación.",
    "Recordatorio de tareas",
    "El día anterior a las",
  ])
    expect(html).toContain(text);
  expect(html.match(/role="switch"/g)).toHaveLength(13);
  expect(html).toMatch(/<option value="17" selected[^>]*>17:00/);
  expect(html.match(/Guardar/g)).toHaveLength(1);
});

it("shows the Responsable group only to Responsables", async () => {
  expect(await render([])).not.toContain("Alguien no puede");
  const one = await render(["Media"]);
  expect(one).toContain("Como Responsable de Media");
  expect(one).toContain("Alguien no puede");
  expect(await render(["Media", "Sonido"])).toContain(
    "Como Responsable de equipo",
  );
});

it("reflects muted kinds as unchecked", async () => {
  const html = await render([], ["removed"]);
  expect(html.match(/checked=""/g)).toHaveLength(12);
});

it("counts only the options the person sees", () => {
  expect(mailSummary([], [], 17)).toBe("Correos: 13 de 13 · Tareas 17:00");
  expect(mailSummary(["assigned"], ["Media"], 9)).toBe(
    "Correos: 14 de 15 · Tareas 09:00",
  );
  // A kind muted earlier but not shown now does not lower the count.
  expect(mailSummary(["planner_unavailable_response"], [], 17)).toBe(
    "Correos: 13 de 13 · Tareas 17:00",
  );
});

it("keeps what a person cannot see when saving", () => {
  expect(
    mutedFromChecked(
      ["assigned", "removed"],
      ["assigned"],
      ["planner_unavailable_response", "removed"],
    ),
  ).toEqual(["removed", "planner_unavailable_response"]);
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
