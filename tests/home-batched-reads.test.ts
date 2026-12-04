import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// CONF-10. Sin entorno DOM: se fija sobre el código fuente que las lecturas
// independientes de Inicio salen en una sola ronda y no una tras otra.
const src = readFileSync("src/app/(interno)/inicio/page.tsx", "utf8");

it("CONF-10: las lecturas independientes de Inicio van en un solo Promise.all", () => {
  const start = src.indexOf("CONF-10");
  const end = src.indexOf("]);", start);
  const batch = src.slice(start, end);
  for (const call of [
    "loadNavContext(",
    '"meeting_live_state"',
    '"onboarding_counts"',
    '"meeting_summary"',
    '"my_open_tasks"',
    "loadInvitations(",
  ])
    expect(batch).toContain(call);
  // Ya no quedan esperas sueltas de esas lecturas fuera del lote.
  const rest = src.slice(0, start) + src.slice(end);
  for (const call of [
    'await access.client.rpc("my_open_tasks"',
    'await access.client.rpc("my_invitation_offers"',
    'await access.client.rpc("meeting_summary"',
  ])
    expect(rest).not.toContain(call);
  // The three invitation reads stay in one round inside the shared loader.
  const loader = readFileSync("src/lib/my-invitations.ts", "utf8");
  const reads = loader.slice(
    loader.indexOf("Promise.all(["),
    loader.indexOf("]);"),
  );
  for (const call of [
    '"my_rehearsal_invitations"',
    '"my_invitation_offers"',
    '"team_responsible_proposals"',
  ])
    expect(reads).toContain(call);
});
