import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { argentinaDate } from "@/lib/schedule-list";
import { reportRange } from "@/lib/reports";

// 22:30 in Buenos Aires (UTC-3) on 12/11/2026 is already 13/11 in UTC.
const lateEvening = new Date("2026-11-13T01:30:00Z");
// 00:30 in Buenos Aires on 13/11/2026 is 03:30 UTC of the same day.
const justAfterMidnight = new Date("2026-11-13T03:30:00Z");

describe("«hoy» is the Buenos Aires day, not the UTC day (acta L1564)", () => {
  it("argentinaDate stays on the local day on both sides of midnight", () => {
    expect(argentinaDate(lateEvening)).toBe("2026-11-12");
    expect(argentinaDate(justAfterMidnight)).toBe("2026-11-13");
  });

  it("the report range ends on the local day at 22:30", () => {
    expect(reportRange({}, lateEvening).to).toBe("2026-11-12");
    expect(reportRange({}, justAfterMidnight).to).toBe("2026-11-13");
  });

  it("the report range starts 90 local days back", () => {
    expect(reportRange({}, lateEvening).from).toBe("2026-08-14");
  });

  it("an explicit period from the query is kept untouched", () => {
    expect(
      reportRange({ desde: "2026-01-01", hasta: "2026-02-01" }, lateEvening),
    ).toEqual({ from: "2026-01-01", to: "2026-02-01" });
  });

  // These screens are server components that read Supabase; they cannot run
  // without a database, so the guard checks they take «hoy» from the shared
  // helper instead of slicing the UTC ISO string.
  const pages = [
    "src/components/respuestas/availability-view.tsx",
    "src/components/team/team-availability.tsx", // plan 6.1: pestaña de Equipo
    "src/components/requests/new-request-form.tsx",
    "src/lib/bandeja-lectura.ts",
    "src/components/material/materials-library.tsx",
    "src/components/notes/new-note-form.tsx",
    "src/app/(interno)/cronograma/[id]/editor-content.tsx",
  ];
  it.each(pages)("%s uses argentinaDate for «hoy»", (path) => {
    const source = readFileSync(path, "utf8");
    expect(source).not.toMatch(/new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
    expect(source).toMatch(/argentinaDate\(\)/);
  });
});
