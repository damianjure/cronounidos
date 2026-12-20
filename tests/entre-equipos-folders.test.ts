import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { agoLabel, requestsIn } from "@/lib/entre-equipos";

const req = (over: Record<string, unknown>) =>
  ({
    id: "r",
    state: "pending",
    canAnswer: false,
    ...over,
  }) as Parameters<typeof requestsIn>[0][number];

// The note folders (bandeja, enviadas, archivadas), the old-link readers and
// the «open where there is something» default went with /notas and /pedidos:
// Leer and Enviado split notes in tests/bandeja-leer-*.test.ts.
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
