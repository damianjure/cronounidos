import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  agoLabel,
  defaultRequestFolder,
  noteFolder,
  notesIn,
  requestFolder,
  requestsIn,
} from "@/lib/entre-equipos";
import type { TeamNote } from "@/lib/team-notes";

const note = (over: Partial<TeamNote>): TeamNote => ({
  id: "00000000-0000-4000-8000-000000000001",
  body: "x",
  createdAt: "2026-11-24T10:00:00Z",
  author: "Carla",
  mine: false,
  meetingId: null,
  meetingTitle: null,
  teams: ["Sonido"],
  withMentions: false,
  replyCount: 0,
  unread: false,
  archived: false,
  ...over,
});
const req = (over: Record<string, unknown>) =>
  ({
    id: "r",
    state: "pending",
    canAnswer: false,
    ...over,
  }) as Parameters<typeof requestsIn>[0][number];

describe("Notas: carpetas", () => {
  it("lee la carpeta y respeta el enlace viejo", () => {
    expect(noteFolder({})).toBe("bandeja");
    expect(noteFolder({ ver: "enviadas" })).toBe("enviadas");
    expect(noteFolder({ archivadas: "1" })).toBe("archivadas");
  });
  it("separa bandeja, enviadas y archivadas", () => {
    const all = [
      note({ id: "a" }),
      note({ id: "b", mine: true }),
      note({ id: "c", archived: true, mine: true }),
    ];
    expect(notesIn(all, "bandeja").map((n) => n.id)).toEqual(["a", "b"]);
    expect(notesIn(all, "enviadas").map((n) => n.id)).toEqual(["b"]);
    expect(notesIn(all, "archivadas").map((n) => n.id)).toEqual(["c"]);
  });
});

describe("Pedidos: carpetas", () => {
  const rows = [
    req({ id: "1", canAnswer: true }),
    req({ id: "2" }),
    req({ id: "3", state: "answered" }),
  ];
  it("clasifica", () => {
    expect(requestsIn(rows, "me-piden").map((r) => r.id)).toEqual(["1"]);
    expect(requestsIn(rows, "pedi").map((r) => r.id)).toEqual(["2"]);
    expect(requestsIn(rows, "resueltos").map((r) => r.id)).toEqual(["3"]);
  });
  it("lee la carpeta y respeta el enlace viejo", () => {
    expect(requestFolder({})).toBeNull();
    expect(requestFolder({ respondidos: "1" })).toBe("resueltos");
    expect(requestFolder({ ver: "pedi" })).toBe("pedi");
  });
  it("sin carpeta elegida, abre donde hay algo", () => {
    expect(defaultRequestFolder(rows)).toBe("me-piden");
    expect(defaultRequestFolder([rows[1]])).toBe("pedi");
    expect(defaultRequestFolder([])).toBe("me-piden");
  });
});

describe("agoLabel", () => {
  const now = Date.parse("2026-11-24T12:00:00Z");
  it("dice hace cuánto", () => {
    expect(agoLabel("2026-11-24T11:59:30Z", now)).toBe("ahora");
    expect(agoLabel("2026-11-24T11:30:00Z", now)).toBe("hace 30 min");
    expect(agoLabel("2026-11-24T10:00:00Z", now)).toBe("hace 2 h");
    expect(agoLabel("2026-11-23T08:00:00Z", now)).toBe("ayer");
    expect(agoLabel("2026-11-20T08:00:00Z", now)).toBe("hace 4 días");
    expect(agoLabel("2026-11-01T08:00:00Z", now)).toBe("");
  });
});
