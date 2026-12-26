import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  markAllNoticesRead: vi.fn(),
}));
vi.mock("@/app/(interno)/notas/actions", () => ({ changeNoteState: vi.fn() }));
vi.mock("@/components/calendar/add-to-calendar", () => ({
  AddToCalendar: () => "calendario",
}));
vi.mock("@/components/retry-notice", () => ({
  RetryNotice: ({ text }: { text: string }) => `retry:${text}`,
}));
import { BandejaLeer } from "@/components/bandeja/leer";
import {
  ASSIGNMENT,
  MEETING,
  approved,
  fakeClient,
  note,
  notice,
} from "./bandeja-leer-fake";

async function render(
  tables: Parameters<typeof fakeClient>[0],
  rpcs: Parameters<typeof fakeClient>[1],
  query: { ok?: string; error?: string } = {},
) {
  const { client } = fakeClient(tables, rpcs);
  return renderToStaticMarkup(
    await BandejaLeer({ access: approved(client), query }),
  );
}

describe("Leer", () => {
  it("la nota se muestra sin su texto: quién, cuándo y la reunión, con enlace a la nota", async () => {
    const html = await render(
      {},
      {
        list_team_notes: {
          data: [
            note(1, { meetingTitle: "Culto dominical" }),
            note(2, { withMentions: true, body: "Solo para los mencionados" }),
          ],
        },
      },
    );
    expect(html).not.toContain("Texto secreto de la nota");
    expect(html).not.toContain("Solo para los mencionados");
    expect(html).toContain("Lucía dejó una nota");
    expect(html).toContain("Culto dominical");
    expect(html).toContain("Con menciones");
    expect(html).toContain(
      'href="/notas/60000000-0000-4000-8000-000000000001"',
    );
  });

  it("un aviso y una nota se agrupan por día, no en listas aparte", async () => {
    const html = await render(
      { assignment_notifications: { data: [notice(1, "meeting_cancelled")] } },
      { list_team_notes: { data: [note(1)] } },
    );
    expect(html.match(/notice-day-group/g)).toHaveLength(1);
    expect(html).toContain("Lucía dejó una nota");
    expect(html).toContain("Se canceló Culto dominical");
  });

  it("el aviso de una asignación que espera respuesta no está en Leer; contestada, sí", async () => {
    const tables = (status: string) => ({
      assignment_notifications: {
        data: [notice(1, "assigned", { assignment_id: ASSIGNMENT })],
      },
      assignments: {
        data: [{ id: ASSIGNMENT, status, replaced_by_id: null }],
      },
      meetings: {
        data: [{ id: MEETING, status: "published", date: "2099-01-04" }],
      },
    });
    expect(await render(tables("pending"), {})).not.toContain("Te asignaron");
    expect(await render(tables("confirmed"), {})).toContain("Te asignaron");
  });

  it("lo leído queda en «Anteriores» y lo archivado al pie con «Sacar de archivadas»", async () => {
    const html = await render(
      {
        assignment_notifications: {
          data: [
            notice(1, "meeting_cancelled", { read_at: "2026-12-19T16:00:00Z" }),
          ],
        },
      },
      {
        list_team_notes: {
          data: [note(1, { archived: true, unread: false })],
        },
      },
    );
    expect(html).toContain("Anteriores · 1");
    expect(html).toContain("Notas archivadas · 1");
    expect(html).toContain("Sacar de archivadas");
    expect(html).not.toContain("Texto secreto de la nota");
  });

  it("«Marcar avisos leídos» aparece solo con avisos sin leer, y dice que las notas se marcan al abrirlas", async () => {
    const withNotice = await render(
      { assignment_notifications: { data: [notice(1, "meeting_cancelled")] } },
      { list_team_notes: { data: [note(1)] } },
    );
    expect(withNotice).toContain("Marcar avisos leídos");
    // A screen reader hears the same words that are on the button.
    expect(withNotice).not.toContain("Marcar todos los avisos");
    expect(withNotice).toContain("Las notas se marcan como leídas al abrirlas");
    const onlyNote = await render({}, { list_team_notes: { data: [note(1)] } });
    expect(onlyNote).not.toContain("Marcar avisos leídos");
  });

  it("si falla una lectura lo dice en esa parte y muestra el resto", async () => {
    const html = await render(
      { assignment_notifications: { error: { message: "x" } } },
      { list_team_notes: { data: [note(1)] } },
    );
    expect(html).toContain("retry:No pudimos cargar tus avisos.");
    expect(html).toContain("Lucía dejó una nota");
    expect(html).not.toContain("Nada por leer");
    const notesDown = await render(
      { assignment_notifications: { data: [notice(1, "meeting_cancelled")] } },
      { list_team_notes: { error: { message: "x" } } },
    );
    expect(notesDown).toContain("retry:No pudimos cargar las notas.");
    expect(notesDown).toContain("Se canceló Culto dominical");
  });

  it("conserva los mensajes de las dos pantallas viejas", async () => {
    expect(await render({}, {}, { ok: "leidos" })).toContain(
      "Marcaste todos los avisos como leídos.",
    );
    expect(await render({}, {}, { ok: "eliminada" })).toContain(
      "Nota eliminada.",
    );
    expect(await render({}, {}, { error: "lectura" })).toContain(
      "No se pudieron marcar los avisos como leídos.",
    );
    expect(await render({}, {}, { error: "mencion" })).toContain(
      "Solo podés mencionar a personas de los equipos elegidos.",
    );
  });

  it("sin nada, lo dice en vez de dejar la pantalla vacía", async () => {
    expect(await render({}, {})).toContain("Nada por leer");
  });
});

// Ported from tests/avisos-reuniones-cerradas.test.ts (the old /avisos page).
describe("Leer: closed meetings only inform", () => {
  const closed = (meeting: { date: string; status: string }) => ({
    assignment_notifications: {
      data: [notice(1, "assigned", { assignment_id: ASSIGNMENT })],
    },
    assignments: {
      data: [{ id: ASSIGNMENT, status: "confirmed", replaced_by_id: null }],
    },
    meetings: { data: [{ id: MEETING, ...meeting }] },
  });
  it.each([
    ["past", { date: "2020-01-05", status: "published" }],
    ["finished", { date: "2099-01-04", status: "finished" }],
  ])("a %s meeting says so and offers no answer", async (_, meeting) => {
    const html = await render(closed(meeting), {});
    expect(html).toContain("Reunión pasada");
    expect(html).not.toContain(">Responder<");
    expect(html).not.toContain("Cambiar respuesta");
  });
  it("a cancelled meeting says so", async () => {
    const html = await render(
      closed({ date: "2099-01-04", status: "cancelled" }),
      {},
    );
    expect(html).toContain("Reunión cancelada");
  });
  it("says so when the meetings cannot be read", async () => {
    const html = await render(
      {
        ...closed({ date: "2099-01-04", status: "published" }),
        meetings: { error: { message: "boom" } },
      },
      {},
    );
    expect(html).toContain(
      "retry:No pudimos comprobar qué avisos ya se contestaron.",
    );
  });
});
