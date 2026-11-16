import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// MC-4. Sin entorno DOM: el contrato se fija sobre el código fuente.
const src = readFileSync("src/app/(interno)/notas/page.tsx", "utf8");

it("MC-4: nunca se piden a la RPC más equipos de los que acepta, y se avisa si se recortó", () => {
  expect(src).toContain("const MAX_NOTE_TEAMS = 6;");
  expect(src).toMatch(/\.limit\(MAX_NOTE_TEAMS \+ 1\)/);
  expect(src).toMatch(/allTeamRows\.slice\(0, MAX_NOTE_TEAMS\)/);
  expect(src).toContain("teamsTruncated &&");
  // El tope coincide con el de la base (send_team_note / team_note_candidates).
  const sql = readFileSync(
    "supabase/migrations/20261118110000_team_notes_review_fixes.sql",
    "utf8",
  );
  expect(
    sql.match(/cardinality\(p?_?teams\) > (\d+)/g)?.length,
  ).toBeGreaterThan(0);
  expect(sql).toMatch(/cardinality\(teams\) > 6/);
  expect(sql).toMatch(/cardinality\(p_teams\) > 6/);
});
