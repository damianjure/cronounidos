import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { access, from, eq, rpc, row } = vi.hoisted(() => ({
  access: vi.fn(),
  from: vi.fn(),
  eq: vi.fn(),
  rpc: vi.fn(),
  row: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { MeetingNav } from "@/components/meeting/meeting-nav";
import { loadMeetingNav } from "@/lib/meeting-nav";

const id = "11111111-1111-4111-8111-111111111111";
const org = "22222222-2222-4222-8222-222222222222";
const otherOrg = "33333333-3333-4333-8333-333333333333";
const meeting = {
  org_id: org,
  title: "Reunión ficticia",
  date: "2026-11-22",
  status: "published",
  published_revision_id: id,
};
const ok = (data: unknown) => ({ data, error: null });

beforeEach(() => {
  vi.resetAllMocks();
  const query = { select: () => query, eq, maybeSingle: row };
  eq.mockReturnValue(query);
  from.mockReturnValue(query);
  access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: { from, rpc },
  });
  row.mockResolvedValue(ok(meeting));
  rpc.mockImplementation((name: string) =>
    Promise.resolve(ok(name === "team_note_editor_teams" ? [] : true)),
  );
});

it("mantiene los datos autorizados y busca solo en la iglesia actual", async () => {
  expect(await loadMeetingNav(id)).toEqual({
    kind: "loaded",
    data: {
      title: meeting.title,
      date: meeting.date,
      status: meeting.status,
      published: true,
      canPlan: true,
      canEdit: true,
      canShare: true,
      canStaff: true,
      teams: [],
    },
  });
  expect(eq).toHaveBeenCalledWith("id", id);
  expect(eq).toHaveBeenCalledWith("org_id", org);
});

it.each([null, { ...meeting, org_id: otherOrg }])(
  "no distingue una reunión inexistente, ajena u oculta por RLS (%j)",
  async (data) => {
    row.mockResolvedValue(ok(data));
    expect(await loadMeetingNav(id)).toEqual({ kind: "not-found" });
    expect(rpc).not.toHaveBeenCalled();
  },
);

it("no consulta la base para un id inválido", async () => {
  expect(await loadMeetingNav("no-es-un-uuid")).toEqual({ kind: "not-found" });
  expect(from).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it("el encabezado conserva sus pestañas y deja el acceso a la página", async () => {
  const props = { id, moment: "cierre" } as const;
  const html = renderToStaticMarkup(await MeetingNav(props));
  expect(html).toContain('aria-label="Momentos de la reunión"');
  expect(html).toContain(`aria-current="page" href="/cronograma/${id}/cierre"`);
  row.mockResolvedValue(ok(null));
  expect(await MeetingNav(props)).toBeNull();
  row.mockRejectedValue(new Error("fetch failed"));
  const error = renderToStaticMarkup(await MeetingNav(props));
  expect(error).toContain("<h2>No se pudo cargar</h2>");
  expect(error).toContain("Reintentar");
  expect(error).not.toContain("No tenés acceso");
  expect(error).not.toContain('aria-label="Momentos de la reunión"');
});

describe("fallas de carga", () => {
  it("el error de la consulta no se confunde con la falta de una fila", async () => {
    row.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("una lectura rechazada no se confunde con falta de permiso", async () => {
    row.mockRejectedValue(new Error("fetch failed"));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
  });

  it.each([
    "can_edit_meetings",
    "can_share_program",
    "can_staff_meeting",
    "team_note_editor_teams",
  ])(
    "un error en %s no se trata como permiso falso o lista vacía",
    async (failed) => {
      rpc.mockImplementation((name: string) =>
        Promise.resolve(
          name === failed
            ? { data: null, error: { message: "timeout" } }
            : ok(name === "team_note_editor_teams" ? [] : true),
        ),
      );
      expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    },
  );

  it("una fila inválida o datos de permisos inválidos son fallas", async () => {
    row.mockResolvedValueOnce(ok({ ...meeting, title: null }));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    rpc.mockResolvedValue(ok(null));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
  });
});
