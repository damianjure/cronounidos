import { expect, it } from "vitest";
import { areaTeamSchema } from "@/lib/area-prep";

// Defecto del cierre V2 (D3): para un equipo sin `area_key` (equipo propio
// creado por Administración) la base devuelve `isProgramTeam: null`. El esquema
// lo rechazaba y /mi-area/equipo fallaba con «No se pudo cargar el equipo del área».
it("acepta isProgramTeam nulo y lo trata como falso", () => {
  const parsed = areaTeamSchema.safeParse({
    members: [],
    candidates: [],
    isProgramTeam: null,
    canManageMembers: true,
    canNameResponsible: true,
  });
  expect(parsed.success).toBe(true);
  if (parsed.success) expect(parsed.data.isProgramTeam).toBe(false);
});
it("sigue aceptando verdadero y la ausencia del campo", () => {
  const base = { members: [], candidates: [] };
  expect(
    areaTeamSchema.parse({ ...base, isProgramTeam: true }).isProgramTeam,
  ).toBe(true);
  expect(areaTeamSchema.parse(base).isProgramTeam).toBe(false);
});
