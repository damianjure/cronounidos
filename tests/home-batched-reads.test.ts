import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// CONF-10. Sin entorno DOM: se fija sobre el código fuente que las lecturas
// independientes de Inicio salen en una sola ronda y no una tras otra.
const src = readFileSync("src/lib/home-load.ts", "utf8");
// The rest of the screen: nothing there may wait for these reads either.
const others = [
  "src/app/(interno)/inicio/page.tsx",
  "src/lib/home-view.ts",
].map((path) => readFileSync(path, "utf8"));

it("CONF-10: Inicio lee en dos rondas: lo que solo pide la sesión, y lo que necesita algo de la primera", () => {
  const one = src.indexOf("CONF-10 (round 1)");
  const two = src.indexOf("CONF-10 (round 2)");
  expect(one).toBeGreaterThan(-1);
  expect(two).toBeGreaterThan(one);
  // Cada ronda es un solo Promise.all, cerrado antes de la siguiente.
  const end1 = src.indexOf("\n  ]);\n", one);
  const end2 = src.indexOf("\n  ]);\n", two);
  expect(end1).toBeGreaterThan(one);
  expect(end1).toBeLessThan(two);
  const round1 = src.slice(one, end1);
  const round2 = src.slice(two, end2);
  for (const call of ["loadNavContext(", '"my_open_tasks"'])
    expect(round1).toContain(call);
  // What needs only the session goes out even before, all at once: nothing in
  // that function waits, and round 1 only collects it.
  const start = src.indexOf("export function startHomeReads(");
  expect(start).toBeGreaterThan(-1);
  const early = src.slice(start, src.indexOf("\n}\n", start));
  expect(early).not.toMatch(/\bawait\b/);
  for (const call of [
    "loadMeetingAsks(",
    "loadInvitations(",
    '"list_requests"',
    '"first_steps_dismissals"',
    '"list_my_availability_requests"',
    '"my_assignment_calendar"',
    '"my_welcome"',
  ]) {
    expect(early).toContain(call);
    expect(src.replace(early, "")).not.toContain(call);
  }
  expect(round1).toContain("} = started;");
  for (const call of [
    '"meeting_live_state"',
    '"onboarding_counts"',
    '"meeting_summary"',
    '"area_overview"',
    '"list_area_team"',
    '"coverage_matrix"',
    "loadMissing(",
  ])
    expect(round2).toContain(call);
  // Ya no quedan esperas sueltas de esas lecturas fuera de sus rondas.
  const rest = [src.slice(0, one), src.slice(end2), ...others].join("\n");
  for (const call of [
    'await access.client.rpc("my_open_tasks"',
    'await access.client.rpc("my_invitation_offers"',
    'await access.client.rpc("meeting_summary"',
    'await access.client.rpc("coverage_matrix"',
    'await access.client.rpc("list_area_team"',
    "await loadMeetingAsks(",
    "await loadMissing(",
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

it("Inicio does not wait for the Bandeja to start its second round", () => {
  // The Bandeja takes several rounds of its own and only gives a number.
  const one = src.indexOf("CONF-10 (round 1)");
  const two = src.indexOf("CONF-10 (round 2)");
  const round1 = src.slice(
    src.indexOf("await Promise.all([", one),
    src.indexOf("\n  ]);\n", one),
  );
  const round2 = src.slice(two, src.indexOf("\n  ]);\n", two));
  expect(src).toContain("const bandejaRead = loadBandeja(");
  expect(src).not.toContain("await bandejaRead");
  expect(round1).not.toContain("andejaRead");
  expect(round1).not.toContain("loadBandeja(");
  expect(round2).toContain("\n    bandejaRead,");
});

it("whether anything was published is asked with the second round, not after it", () => {
  const two = src.indexOf("CONF-10 (round 2)");
  const round2 = src.slice(two, src.indexOf("\n  ]);\n", two));
  expect(round2).toContain("anyPublished(access.client, access.orgId)");
  // The card itself reads nothing before that answer.
  const card = readFileSync("src/lib/first-meeting-read.ts", "utf8");
  const body = card.slice(card.indexOf("function loadFirstMeeting"));
  expect(body.indexOf("published !== false")).toBeLessThan(
    body.indexOf("await "),
  );
});
