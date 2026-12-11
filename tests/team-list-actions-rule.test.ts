import { beforeEach, expect, it, vi } from "vitest";

// Revisión RLS del 10/12/2026: las acciones de la nómina decidían con
// «asignar» del equipo, pero la base decide con `can_edit_team_list`. Las
// acciones le preguntan a la base la misma pregunta que la base responde al
// escribir: nadie falla con un error tardío y nadie queda afuera antes de tiempo.
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  person: vi.fn(),
  member: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) => {
        const chain: Record<string, unknown> = {};
        chain.select = () => chain;
        chain.eq = () => chain;
        chain.in = () => chain;
        chain.maybeSingle = table === "people" ? m.person : m.member;
        chain.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: [{ id: uuid(2) }], error: null }).then(ok);
        return chain;
      },
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import {
  addTeamMember,
  addTeamMembers,
  removeTeamMember,
} from "../src/app/(interno)/personas/actions";

const uuid = (n: number) =>
  `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
// has_permission('assign', equipo) y can_edit_team_list pueden discrepar.
const answers = (assignOnTeam: boolean, editList: boolean) =>
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "has_permission") return { data: assignOnTeam, error: null };
    if (name === "can_edit_team_list") return { data: editList, error: null };
    return { data: { removed: true, removed_assignments: 0 }, error: null };
  });

const actions: [string, () => Promise<unknown>, string][] = [
  [
    "addTeamMember",
    () => addTeamMember(form({ teamId: uuid(1), personId: uuid(2) })),
    "add_team_members",
  ],
  [
    "addTeamMembers",
    () =>
      addTeamMembers(
        form({ teamId: uuid(1), personIds: uuid(2), confirmed: "1" }),
      ),
    "add_team_members",
  ],
  [
    "removeTeamMember",
    () =>
      removeTeamMember(form({ id: uuid(3), teamId: uuid(1), confirmed: "1" })),
    "remove_team_member",
  ],
];

beforeEach(() => {
  vi.resetAllMocks();
  m.person.mockResolvedValue({ data: { id: uuid(2) }, error: null });
  m.member.mockResolvedValue({ data: { person_id: uuid(2) }, error: null });
});

it.each(actions)(
  "%s: «asignar» del equipo sin poder editar la nómina se rechaza antes de escribir",
  async (_name, call, fn) => {
    answers(true, false);
    await expect(call()).rejects.toThrow(/REDIRECT \/personas\?error=acceso/);
    expect(m.rpc).not.toHaveBeenCalledWith(fn, expect.anything());
  },
);

it.each(actions)(
  "%s: quien puede editar la nómina (p. ej. «Manejar integrantes») llega a la base",
  async (_name, call, fn) => {
    answers(false, true);
    await expect(call()).rejects.toThrow(/REDIRECT \/personas\?/);
    expect(m.rpc).toHaveBeenCalledWith(fn, expect.anything());
  },
);
