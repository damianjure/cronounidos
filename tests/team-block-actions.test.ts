import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import {
  addTeamLink,
  editTeamResponsible,
  removeTeamLink,
  saveTeamFields,
  saveTeamNotes,
} from "../src/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";
const M = "11111111-1111-4111-8111-111111111111";
const T = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";
const P = "44444444-4444-4444-8444-444444444444";
const path = `/cronograma/${M}/equipos/${T}`;
function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  const all = {
    meetingId: M,
    teamId: T,
    blockId: B,
    moment: "2",
    version: "3",
    ...extra,
  };
  for (const [k, v] of Object.entries(all)) f.set(k, v);
  return f;
}
async function redirected(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (e) {
    return (e as Error).message;
  }
  return "no-redirect";
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});
const cases: [
  string,
  (f: FormData) => Promise<void>,
  Record<string, string>,
  string,
  string,
][] = [
  [
    "saveTeamNotes",
    saveTeamNotes,
    { notes: "hola" },
    "save_team_block_notes",
    "ok=1",
  ],
  [
    "saveTeamFields",
    saveTeamFields,
    { values: '{"a":"b"}' },
    "save_team_block_fields",
    "ok=campos",
  ],
  [
    "addTeamLink",
    addTeamLink,
    { title: "t", url: "https://example.com/x" },
    "add_team_block_url",
    "ok=enlace",
  ],
  [
    "removeTeamLink",
    removeTeamLink,
    { resourceId: P },
    "remove_team_block_resource",
    "ok=desvinculado",
  ],
];
for (const [name, action, extra, rpc, ok] of cases) {
  it(`${name}: éxito llama a ${rpc}, revalida y redirige`, async () => {
    expect(await redirected(() => action(form(extra)))).toBe(
      `redirect:${path}?${ok}&momento=2`,
    );
    expect(m.rpc).toHaveBeenCalledWith(
      rpc,
      expect.objectContaining({
        p_meeting: M,
        p_team: T,
        p_block: B,
        p_expected_version: 3,
      }),
    );
    expect(m.revalidate).toHaveBeenCalledWith(path);
    expect(m.revalidate).toHaveBeenCalledWith("/cronograma");
  });
  it(`${name}: conflicto y error genérico`, async () => {
    m.rpc.mockResolvedValue({
      error: { code: "CU001", message: "Version conflict" },
    });
    expect(await redirected(() => action(form(extra)))).toBe(
      `redirect:${path}?error=conflicto&momento=2`,
    );
    m.rpc.mockResolvedValue({ error: { message: "otra cosa" } });
    expect(await redirected(() => action(form(extra)))).toBe(
      `redirect:${path}?error=guardar&momento=2`,
    );
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it(`${name}: datos inválidos y acceso pendiente`, async () => {
    expect(
      await redirected(() => action(form({ ...extra, version: "x" }))),
    ).toBe("redirect:/cronograma?error=datos");
    m.access.mockResolvedValue({ state: "pending" });
    expect(await redirected(() => action(form(extra)))).toBe(
      "redirect:/pendiente",
    );
    expect(m.rpc).not.toHaveBeenCalled();
  });
}
const edit = { action: "add", personId: P };
it("editTeamResponsible: con motivo justifica y luego asigna", async () => {
  expect(
    await redirected(() =>
      editTeamResponsible(form({ ...edit, unavailableReason: "motivo" })),
    ),
  ).toBe(`redirect:${path}?ok=responsables&momento=2`);
  expect(m.rpc.mock.calls.map((c) => c[0])).toEqual([
    "justify_unavailable_assignment",
    "edit_team_block_responsible",
  ]);
});
it("editTeamResponsible: falla la justificación y no asigna", async () => {
  m.rpc.mockResolvedValueOnce({ error: { message: "x" } });
  expect(
    await redirected(() =>
      editTeamResponsible(form({ ...edit, unavailableReason: "motivo" })),
    ),
  ).toBe(`redirect:${path}?error=guardar&momento=2`);
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
it("editTeamResponsible: indisponible y motivo demasiado largo", async () => {
  m.rpc.mockResolvedValue({
    error: { code: "CU101", message: "Person unavailable" },
  });
  expect(await redirected(() => editTeamResponsible(form(edit)))).toBe(
    `redirect:${path}?error=disponibilidad&momento=2`,
  );
  m.rpc.mockResolvedValue({
    error: { code: "CU101", message: "texto reescrito" },
  });
  expect(await redirected(() => editTeamResponsible(form(edit)))).toBe(
    `redirect:${path}?error=disponibilidad&momento=2`,
  );
  expect(
    await redirected(() =>
      editTeamResponsible(
        form({ ...edit, unavailableReason: "x".repeat(5000) }),
      ),
    ),
  ).toBe(`redirect:${path}?error=motivo&momento=2`);
});

it("addTeamLink: un enlace sin https vuelve a la página del equipo con lo escrito", async () => {
  const to = await redirected(() =>
    addTeamLink(form({ title: "Guion", url: "http://example.com/x" })),
  );
  expect(to).toBe(
    `redirect:${path}?error=enlace&titulo=Guion&enlace=${encodeURIComponent("http://example.com/x")}&momento=2`,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
