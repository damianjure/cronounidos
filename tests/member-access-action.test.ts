import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  rpc: vi.fn(),
  // What the database says: the account's status and which teams are active.
  status: "active" as string | null,
  activeTeams: [] as string[],
  readError: null as { message: string } | null,
}));
vi.mock("@/lib/auth", () => ({ requireAdmin: m.requireAdmin }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import { saveMemberAccess } from "../src/app/(interno)/administracion/personas/actions";
const org = "00000000-0000-4000-8000-000000000001";
const user = "00000000-0000-4000-8000-000000000002";
const team = "00000000-0000-4000-8000-000000000003";
function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  f.set("orgId", org);
  f.set("userId", user);
  f.set("personId", "");
  f.set("special", "admin");
  f.set(`area:${team}`, "responsible");
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
}
const from = (table: string) => {
  const filters: Record<string, unknown> = {};
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => {
      filters[column] = value;
      return query;
    },
    in: (column: string, values: string[]) => {
      filters[column] = values;
      return query;
    },
    maybeSingle: async () => {
      expect(table).toBe("memberships");
      expect(filters).toEqual({ org_id: org, user_id: user });
      return {
        data: m.status && { status: m.status },
        error: m.readError,
      };
    },
    then: (done: (value: unknown) => void) => {
      expect(table).toBe("teams");
      expect(filters).toMatchObject({ org_id: org, active: true });
      const asked = filters.id as string[];
      done({
        data: m.activeTeams
          .filter((id) => asked.includes(id))
          .map((id) => ({ id })),
        error: m.readError,
      });
    },
  };
  return query;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.status = "active";
  m.activeTeams = [team];
  m.readError = null;
  m.requireAdmin.mockResolvedValue({ rpc: m.rpc, from });
  m.rpc.mockResolvedValue({ error: null });
});
it("sends the whole ficha to one RPC after the Admin check", async () => {
  await expect(saveMemberAccess(form())).rejects.toThrow(
    `redirect:/personas/${user}?cuenta=1&ok=ficha`,
  );
  expect(m.requireAdmin).toHaveBeenCalledWith(org);
  expect(m.rpc).toHaveBeenCalledWith("save_member_access", {
    p_org: org,
    p_user: user,
    p_person: null,
    p_special: "admin",
    p_areas: [{ team, level: "responsible" }],
    p_pastor: false,
  });
});
it("sends Pastor together with the rest of the ficha (combinable, one call)", async () => {
  const data = form();
  data.set("pastor", "on");
  await expect(saveMemberAccess(data)).rejects.toThrow("redirect:");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access",
    expect.objectContaining({ p_special: "admin", p_pastor: true }),
  );
});
it("rejects retired production before authorization or database writes", async () => {
  await expect(
    saveMemberAccess(form({ special: "production" })),
  ).rejects.toThrow(`redirect:/personas/${user}?cuenta=1&error=datos`);
  expect(m.requireAdmin).not.toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("rejects invalid input before authorizing or calling the database", async () => {
  await expect(saveMemberAccess(form({ special: "pastor" }))).rejects.toThrow(
    `redirect:/personas/${user}?cuenta=1&error=datos`,
  );
  expect(m.requireAdmin).not.toHaveBeenCalled();
});
it("falls back to the list when the account id itself is invalid", async () => {
  await expect(saveMemberAccess(form({ userId: "nope" }))).rejects.toThrow(
    "redirect:/personas?view=por-aprobar&error=datos",
  );
});
it("reports a database refusal without leaking its message", async () => {
  m.rpc.mockResolvedValue({ error: { message: "Forbidden secret detail" } });
  await expect(saveMemberAccess(form())).rejects.toThrow(
    `redirect:/personas/${user}?cuenta=1&error=ficha`,
  );
});
it("propagates a failed Admin check", async () => {
  m.requireAdmin.mockRejectedValue(new Error("Necesitás permiso de Admin."));
  await expect(saveMemberAccess(form())).rejects.toThrow("Necesitás permiso");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("con `expected` usa la versión comprobada y avisa si los cargos cambiaron (ADM-2)", async () => {
  const expected = JSON.stringify({ [team]: "collaborator" });
  await expect(saveMemberAccess(form({ expected }))).rejects.toThrow(
    "redirect:",
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "save_member_access_checked",
    expect.objectContaining({ p_expected: { [team]: "collaborator" } }),
  );
  m.rpc.mockResolvedValue({
    error: { code: "CU527", message: "Roles changed" },
  });
  await expect(saveMemberAccess(form({ expected }))).rejects.toThrow(
    `redirect:/personas/${user}?cuenta=1&error=cambio`,
  );
});
it.each([
  ["admin", "admin"],
  ["", null],
])(
  "sends the special role the form was built from (%s), so a later change is refused",
  async (sent, expectedSpecial) => {
    const expected = JSON.stringify({ [team]: "collaborator" });
    await expect(
      saveMemberAccess(form({ expected, expectedSpecial: sent })),
    ).rejects.toThrow("ok=ficha");
    expect(m.rpc).toHaveBeenCalledWith(
      "save_member_access_guarded",
      expect.objectContaining({
        p_expected: { [team]: "collaborator" },
        p_expected_special: expectedSpecial,
      }),
    );
  },
);
it("los cargos de equipos archivados que la ficha reenvía llegan intactos al guardado (ADM-1/ADM-15)", async () => {
  const archived = "00000000-0000-4000-8000-000000000009";
  await expect(
    saveMemberAccess(form({ [`area:${archived}`]: "collaborator" })),
  ).rejects.toThrow("redirect:");
  const args = m.rpc.mock.calls[0][1] as {
    p_areas: { team: string; level: string }[];
  };
  expect(args.p_areas).toEqual(
    expect.arrayContaining([
      { team, level: "responsible" },
      { team: archived, level: "collaborator" },
    ]),
  );
});

const refused = {
  message: "Elegí al menos un equipo, o un rol en «Más opciones».",
};
/** The form with only these teams and no role. */
function onlyTeams(...teams: string[]) {
  const f = form({ special: "" });
  f.delete(`area:${team}`);
  for (const id of teams) f.set(`area:${id}`, "collaborator");
  return f;
}
it("refuses to approve a new account with no team and no role, whatever the page sent", async () => {
  // A page opened before this rule sends no mark: the database decides.
  m.status = "pending";
  const empty = onlyTeams();
  expect(await saveMemberAccess(empty)).toEqual(refused);
  expect(m.rpc).not.toHaveBeenCalled();
  // One role is enough.
  empty.set("pastor", "on");
  await expect(saveMemberAccess(empty)).rejects.toThrow("ok=ficha");
});
it("a role in an archived team does not let a new account in; an active one does", async () => {
  const archived = "00000000-0000-4000-8000-000000000009";
  m.status = "pending";
  expect(await saveMemberAccess(onlyTeams(archived))).toEqual(refused);
  expect(m.rpc).not.toHaveBeenCalled();
  await expect(saveMemberAccess(onlyTeams(archived, team))).rejects.toThrow(
    "ok=ficha",
  );
});
it("an account already in can still be left with no team", async () => {
  await expect(saveMemberAccess(onlyTeams())).rejects.toThrow("ok=ficha");
  expect(m.rpc).toHaveBeenCalled();
});
it("saves nothing when the account's status cannot be read", async () => {
  m.readError = { message: "Forbidden secret detail" };
  await expect(saveMemberAccess(onlyTeams())).rejects.toThrow(
    `redirect:/personas/${user}?cuenta=1&error=ficha`,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

describe("a refused or suspended account coming back", () => {
  const coming = (...teams: string[]) => {
    const f = onlyTeams(...teams);
    f.set("readmit", "1");
    f.set("expected", "{}");
    f.set("expectedSpecial", "");
    return f;
  };
  it("is approved with its team in one call", async () => {
    m.status = "suspended";
    await expect(saveMemberAccess(coming(team))).rejects.toThrow("ok=ficha");
    expect(m.rpc.mock.calls).toEqual([
      [
        "readmit_member_access",
        expect.objectContaining({
          p_user: user,
          p_areas: [{ team, level: "collaborator" }],
          p_expected: {},
          p_expected_special: null,
        }),
      ],
    ]);
  });
  it("is refused with nothing", async () => {
    m.status = "suspended";
    expect(await saveMemberAccess(coming())).toEqual(refused);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("does not come back through a page that only saved roles", async () => {
    m.status = "suspended";
    const old = coming(team);
    old.delete("readmit");
    await expect(saveMemberAccess(old)).rejects.toThrow("redirect:");
    expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
      "save_member_access_guarded",
    ]);
  });
});
