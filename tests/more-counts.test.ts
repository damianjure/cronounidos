import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const porAprobar = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/por-aprobar", () => ({ loadPorAprobar: porAprobar }));
import { loadMoreCounts, roleLine } from "../src/lib/more-counts";

const base = { admin: false, special: null, programLevel: null, areas: [] };
const client = (data: unknown, error: unknown = null) =>
  ({ rpc: vi.fn().mockResolvedValue({ data, error }) }) as never;

it("roleLine names Admin, the team level or nothing", () => {
  expect(roleLine(null)).toBe("");
  expect(roleLine({ ...base, admin: true })).toBe("Admin");
  expect(
    roleLine({
      ...base,
      areas: [{ teamId: "t", name: "Música", level: "responsible" }],
    }),
  ).toBe("Responsable · Música");
  expect(roleLine(base)).toBe("");
  expect(roleLine({ ...base, special: "consulta" })).toBe("Pastor");
});

it("roleLine names every team, once per level", () => {
  const area = (name: string, level: "responsible" | "collaborator") => ({
    teamId: name,
    name,
    level,
  });
  const line = (areas: ReturnType<typeof area>[], special = null as never) =>
    roleLine({ ...base, special, areas });
  expect(
    line([area("Sonido", "responsible"), area("Multimedia", "responsible")]),
  ).toBe("Responsable · Multimedia, Sonido");
  expect(
    line([area("Sonido", "collaborator"), area("Multimedia", "responsible")]),
  ).toBe("Responsable · Multimedia · Integrante · Sonido");
  // Pastor who also serves: both things.
  expect(line([area("Música", "collaborator")], "consulta" as never)).toBe(
    "Pastor · Integrante · Música",
  );
  expect(
    roleLine({ ...base, admin: true, areas: [area("Música", "responsible")] }),
  ).toBe("Admin");
});

it("counts nothing when the reads fail, never throws", async () => {
  porAprobar.mockRejectedValue(new Error("boom"));
  const counts = await loadMoreCounts(
    client(null, { message: "x" }),
    "org",
    "u",
    { ...base, admin: true },
  );
  expect(counts).toEqual({});
});

it("counts accounts to approve only for Admin", async () => {
  porAprobar.mockResolvedValue({ count: 2 });
  const admin = await loadMoreCounts(client([]), "org", "u", {
    ...base,
    admin: true,
  });
  expect(admin.personas).toBe(2);
  porAprobar.mockClear();
  const other = await loadMoreCounts(client([]), "org", "u", {
    ...base,
    areas: [{ teamId: "t", name: "Música", level: "collaborator" }],
  });
  expect(other.personas).toBeUndefined();
  expect(porAprobar).not.toHaveBeenCalled();
});

// Unread notes are counted by the Bandeja now (loadUnreadCount, tested in
// bandeja-leer-lib.test.ts); «Más» no longer lists «Notas» and asks nothing of it.
it("does not read notes any more: only Admin's accounts to approve are counted", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
  const counts = await loadMoreCounts({ rpc } as never, "org", "u", {
    ...base,
    areas: [{ teamId: "t", name: "Música", level: "collaborator" }],
  });
  expect(counts).toEqual({});
  expect(rpc).not.toHaveBeenCalled();
});
