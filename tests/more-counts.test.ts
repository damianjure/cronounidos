import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const porAprobar = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/por-aprobar", () => ({ loadPorAprobar: porAprobar }));
import { loadMoreCounts, roleLine } from "../src/lib/more-counts";

const note = (unread: boolean, archived = false) => ({
  id: crypto.randomUUID(),
  body: "Hola",
  createdAt: "2026-11-20T10:00:00Z",
  author: "Ana",
  mine: false,
  meetingId: null,
  meetingTitle: null,
  teams: [],
  withMentions: false,
  replyCount: 0,
  unread,
  archived,
});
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

it("counts unread notes and skips the archived ones", async () => {
  const counts = await loadMoreCounts(
    client([note(true), note(true, true), note(false)]),
    "org",
    "u",
    {
      ...base,
      areas: [{ teamId: "t", name: "Música", level: "collaborator" }],
    },
  );
  expect(counts.notas).toBe(1);
});
