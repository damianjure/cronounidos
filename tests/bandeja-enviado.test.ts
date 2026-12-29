import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/components/retry-notice", () => ({
  RetryNotice: ({ text }: { text: string }) => `retry:${text}`,
}));
import { BandejaEnviado } from "@/components/bandeja/enviado";
import { MEETING, approved, fakeClient, note } from "./bandeja-leer-fake";

const request = (n: number, over: Record<string, unknown> = {}) => ({
  id: `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  meetingId: MEETING,
  meetingTitle: "Culto dominical",
  date: "2099-01-04",
  body: `Pedido número ${n}`,
  state: "pending",
  answer: null,
  sender: "Yo",
  to: "Sonido",
  answeredBy: null,
  canAnswer: false,
  mine: true,
  alone: false,
  ...over,
});

async function render(
  rpcs: Parameters<typeof fakeClient>[1],
  query: { ok?: string; error?: string } = {},
) {
  const { client } = fakeClient({}, rpcs);
  return renderToStaticMarkup(
    await BandejaEnviado({ access: approved(client), query }),
  );
}

describe("Enviado", () => {
  it("muestra mis pedidos con su estado y mis notas", async () => {
    const html = await render({
      list_requests: {
        data: [
          request(1),
          request(2, { state: "answered", answer: "Dos", answeredBy: "Ana" }),
        ],
      },
      list_team_notes: {
        data: [note(1, { mine: true, body: "Cambió el orden del cierre" })],
      },
    });
    expect(html).toContain("Pedido número 1");
    expect(html).toContain("Sin respuesta");
    expect(html).toContain("Cambió el orden del cierre");
    expect(html).toContain(
      'href="/notas/60000000-0000-4000-8000-000000000001"',
    );
  });

  it("«Resueltos» viene abierto y el pedido resuelto no está arriba", async () => {
    const html = await render({
      list_requests: {
        data: [
          request(1),
          request(2, { state: "answered", answer: "Dos", answeredBy: "Ana" }),
        ],
      },
    });
    const [open, folded] = html.split("Resueltos");
    expect(open).not.toContain("Pedido número 2");
    expect(folded).toContain("Pedido número 2");
    expect(folded).toContain("Ana respondió");
    expect(html).toContain(
      '<details class="panel" open=""><summary>Resueltos · 1</summary>',
    );
  });

  // Owner, 29/12/2026: the request of a post closes by itself.
  it("un pedido de puesto dice por qué se cerró, sin inventar quién respondió", async () => {
    const closed = (outcome: string, answer: string) =>
      render({
        list_requests: {
          data: [request(1, { state: "answered", outcome, answer })],
        },
      });
    const covered = await closed("covered", "Puesto cubierto.");
    expect(covered).toContain("Resuelto</");
    expect(covered).toContain("Puesto cubierto.");
    expect(covered).not.toContain("respondió");
    const past = await closed("past", "La reunión ya pasó.");
    expect(past).toContain("Cerrado");
    expect(past).not.toContain("Resuelto</");
  });

  it("lo que me toca contestar no se repite acá: está en Responder", async () => {
    const html = await render({
      list_requests: {
        data: [request(1, { mine: false, canAnswer: true, sender: "Paula" })],
      },
    });
    expect(html).not.toContain("Pedido número 1");
  });

  it("«De otros equipos» solo existe si la base ya me muestra pedidos ajenos", async () => {
    const none = await render({ list_requests: { data: [request(1)] } });
    expect(none).not.toContain("De otros equipos");
    const some = await render({
      list_requests: {
        data: [
          request(1),
          request(2, { mine: false, sender: "Paula", to: "Música" }),
        ],
      },
    });
    const [open, folded] = some.split("De otros equipos");
    expect(open).not.toContain("Pedido número 2");
    expect(folded).toContain("Pedido número 2");
  });

  it("una nota mía con menciones no muestra su texto en la lista", async () => {
    const html = await render({
      list_team_notes: {
        data: [
          note(1, { mine: true, withMentions: true, body: "Solo mencionados" }),
        ],
      },
    });
    expect(html).not.toContain("Solo mencionados");
    expect(html).toContain("Con menciones");
  });

  it("las notas que no escribí o archivé no están en Enviado", async () => {
    const html = await render({
      list_team_notes: {
        data: [
          note(1, { mine: false, body: "De otra persona" }),
          note(2, { mine: true, archived: true, body: "Archivada mía" }),
        ],
      },
    });
    expect(html).not.toContain("De otra persona");
    expect(html).not.toContain("Archivada mía");
  });

  it("si falla una lectura lo dice en esa parte y muestra la otra", async () => {
    const html = await render({
      list_requests: { error: { message: "x" } },
      list_team_notes: { data: [note(1, { mine: true, body: "Mi nota" })] },
    });
    expect(html).toContain("retry:No pudimos cargar tus pedidos.");
    expect(html).toContain("Mi nota");
    expect(html).not.toContain("Nada enviado");
    const notesDown = await render({
      list_requests: { data: [request(1)] },
      list_team_notes: { error: { message: "x" } },
    });
    expect(notesDown).toContain("retry:No pudimos cargar tus notas.");
    expect(notesDown).toContain("Pedido número 1");
  });

  it("conserva los mensajes de Notas y Pedidos", async () => {
    expect(await render({}, { ok: "enviado" })).toContain("Pedido enviado.");
    expect(await render({}, { ok: "respondido" })).toContain(
      "Respuesta enviada.",
    );
    expect(await render({}, { ok: "eliminada" })).toContain("Nota eliminada.");
    expect(await render({}, { error: "respondido" })).toContain(
      "Ese pedido ya tiene una respuesta.",
    );
    expect(await render({}, { error: "destino" })).toContain(
      "Elegí al menos un equipo de destino válido.",
    );
  });

  it("sin nada enviado, lo dice", async () => {
    expect(await render({})).toContain("Nada enviado");
  });
});
