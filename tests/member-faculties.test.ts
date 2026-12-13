import { describe, expect, it } from "vitest";
import {
  facultiesFor,
  facultyChanges,
  facultyLabel,
  facultyHelp,
  facultyEventLine,
  facultyHistorySchema,
} from "../src/lib/member-faculties";

describe("member faculties (S4)", () => {
  it("names the individual faculties; the live control only in Programa, the roster one only outside it", () => {
    expect(facultiesFor(false).map((f) => f.key)).toEqual([
      "assign",
      "confirm",
      "edit_roles",
      "manage_members",
    ]);
    expect(facultiesFor(true).map((f) => f.key)).toEqual([
      "assign",
      "confirm",
      "edit_roles",
      "operate_live",
    ]);
    expect(facultyLabel("confirm")).toBe("Confirmar por otros");
    expect(facultyLabel("manage_members")).toBe(
      "Manejar integrantes del equipo",
    );
  });

  it("turns the checked boxes into one on/off per faculty of that team", () => {
    expect(facultyChanges(["assign", "edit_roles"], false)).toEqual([
      { faculty: "assign", enabled: true },
      { faculty: "confirm", enabled: false },
      { faculty: "edit_roles", enabled: true },
      { faculty: "manage_members", enabled: false },
    ]);
  });

  it("ignores a live control forged outside Programa, a roster faculty forged in it, and unknown values", () => {
    expect(facultyChanges(["operate_live", "admin"], false)).toEqual([
      { faculty: "assign", enabled: false },
      { faculty: "confirm", enabled: false },
      { faculty: "edit_roles", enabled: false },
      { faculty: "manage_members", enabled: false },
    ]);
    expect(
      facultyChanges(["manage_members"], true).some(
        (c) => c.faculty === "manage_members",
      ),
    ).toBe(false);
    expect(
      facultyChanges(["operate_live"], true).find(
        (c) => c.faculty === "operate_live",
      )?.enabled,
    ).toBe(true);
  });
});

describe("historial de facultades (E17 T2)", () => {
  it("explica qué permite cada facultad antes de activarla", () => {
    for (const f of facultiesFor(true))
      expect(facultyHelp(f.key).length).toBeGreaterThan(20);
    expect(facultyHelp("assign")).toMatch(/puestos/i);
    expect(facultyHelp("assign")).toMatch(/disponibilidad/i);
    expect(facultyHelp("assign")).toMatch(
      /le llega el aviso cuando alguien del equipo no puede/i,
    );
    expect(facultyHelp("manage_members")).toMatch(/acceso/i);
    expect(facultyHelp("operate_live")).toMatch(/vivo/i);
  });

  it("cuenta cada evento con facultad, autor y fecha", () => {
    const ev = facultyHistorySchema.parse([
      {
        userId: "00000000-0000-4000-8000-000000000001",
        userName: "Ana",
        faculty: "assign",
        action: "enabled",
        actorId: "00000000-0000-4000-8000-000000000002",
        actorName: "Beto",
        at: "2026-11-13T15:00:00Z",
      },
      {
        userId: "00000000-0000-4000-8000-000000000001",
        userName: "Ana",
        faculty: "confirm",
        action: "disabled",
        actorId: null,
        actorName: null,
        at: "2026-11-13T15:00:00Z",
      },
    ]);
    expect(facultyEventLine(ev[0])).toBe(
      "Ana: se activó «Asignar puestos» · Beto · 13/11/2026",
    );
    expect(facultyEventLine(ev[1])).toBe(
      "Ana: se desactivó «Confirmar por otros» · sin autor registrado · 13/11/2026",
    );
  });
});
