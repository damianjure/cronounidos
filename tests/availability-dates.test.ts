import { describe, expect, it } from "vitest";
import {
  availabilityError,
  collectDates,
  requestForm,
  upcomingSundays,
} from "@/lib/availability/dates";
describe("fechas de disponibilidad", () => {
  it("lista los próximos domingos, hoy incluido si es domingo", () => {
    expect(upcomingSundays("2026-11-11", 3)).toEqual([
      "2026-11-15",
      "2026-11-22",
      "2026-11-29",
    ]);
    expect(upcomingSundays("2026-11-15", 2)).toEqual([
      "2026-11-15",
      "2026-11-22",
    ]);
  });
  it("junta las fechas marcadas y la libre, sin repetir", () => {
    const f = new FormData();
    f.append("dates", "2026-11-22");
    f.append("dates", "2026-11-15");
    f.append("extra", "2026-11-22");
    expect(collectDates(f)).toEqual(["2026-11-15", "2026-11-22"]);
  });
  it("exige al menos una fecha válida", () => {
    const team = "92000000-0000-4000-8000-000000000200";
    expect(requestForm.safeParse({ teamId: team, dates: [] }).success).toBe(
      false,
    );
    expect(requestForm.safeParse({ teamId: team, dates: ["x"] }).success).toBe(
      false,
    );
  });
  it("traduce los errores de la base", () => {
    expect(availabilityError("Already assigned")).toBe("asignada");
    expect(availabilityError("Forbidden")).toBe("permiso");
    expect(availabilityError("boom")).toBe("guardar");
  });
});
