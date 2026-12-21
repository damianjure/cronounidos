import { describe, expect, it } from "vitest";
import {
  availabilityError,
  collectDates,
  collectFunctions,
  requestForm,
  sundaysByWholeMonth,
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
  it("completa el último mes, sin cortar los domingos que faltan", () => {
    const days = sundaysByWholeMonth("2026-12-21");
    expect(days).toHaveLength(10);
    expect(days.slice(-4)).toEqual([
      "2027-02-07",
      "2027-02-14",
      "2027-02-21",
      "2027-02-28",
    ]);
    expect(days.some((d) => d.startsWith("2027-03"))).toBe(false);
  });
  it("junta las fechas marcadas y la libre, sin repetir", () => {
    const f = new FormData();
    f.append("dates", "2026-11-22");
    f.append("dates", "2026-11-15");
    f.append("extra", "2026-11-22");
    expect(collectDates(f)).toEqual(["2026-11-15", "2026-11-22"]);
  });
  it("junta la función pedida a cada persona y descarta lo que no es un id", () => {
    const person = "92000000-0000-4000-8000-000000000301";
    const role = "92000000-0000-4000-8000-000000000302";
    const f = new FormData();
    f.append(`fn-${person}`, role);
    f.append("fn-no-es-un-id", role);
    f.append(`fn-${role}`, "tampoco");
    f.append("dates", "2026-11-15");
    expect(collectFunctions(f)).toEqual({ [person]: role });
    expect(collectFunctions(new FormData())).toEqual({});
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
    expect(
      availabilityError({ code: "CU105", message: "Already assigned" }),
    ).toBe("asignada");
    expect(availabilityError({ code: "42501", message: "Forbidden" })).toBe(
      "permiso",
    );
    expect(availabilityError({ message: "boom" })).toBe("guardar");
  });
});
