import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { ParticipantFields } from "@/components/participants/participant-fields";
import { addParticipantInput } from "@/lib/program/participants";

const people = [
  { id: "10000000-0000-4000-8000-000000000001", label: "Ana Ejemplo" },
];
const groups = [{ id: "20000000-0000-4000-8000-000000000001", label: "Coro" }];
const html = renderToStaticMarkup(h(ParticipantFields, { people, groups }));
const css = readFileSync("src/app/globals.css", "utf8");

it("asks «¿Quién?» once with Persona and Grupo as one choice, Persona first", () => {
  expect(html).toContain("<legend>¿Quién?</legend>");
  expect(html.indexOf("Persona</span>")).toBeLessThan(
    html.indexOf("Grupo</span>"),
  );
  expect(html.match(/type="radio"/g)).toHaveLength(2);
  expect(html).toMatch(/value="person"[^>]*checked|checked[^>]*value="person"/);
});

it("starts in person mode: only the person select and the exception reason are sent", () => {
  expect(html).toContain('name="personId"');
  expect(html).not.toContain('name="groupId"');
  expect(html).toContain('name="unavailableReason"');
  expect(html).toContain("Agregar participante");
  expect(html).not.toContain("Agregar grupo");
  expect(html).toContain("Solo para una persona");
});

it("keeps the field names the server action reads", () => {
  const ok = addParticipantInput.safeParse({
    meetingId: "30000000-0000-4000-8000-000000000001",
    blockKey: "40000000-0000-4000-8000-000000000001",
    personId: people[0].id,
    function: "Oración",
    who: "person",
  });
  expect(ok.success).toBe(true);
  const group = addParticipantInput.safeParse({
    meetingId: "30000000-0000-4000-8000-000000000001",
    blockKey: "40000000-0000-4000-8000-000000000001",
    groupId: groups[0].id,
    who: "group",
  });
  expect(group.success).toBe(true);
  const both = addParticipantInput.safeParse({
    meetingId: "30000000-0000-4000-8000-000000000001",
    blockKey: "40000000-0000-4000-8000-000000000001",
    personId: people[0].id,
    groupId: groups[0].id,
    function: "x",
  });
  expect(both.success).toBe(false);
});

it("gives forms that carry the auth-form class the same field rhythm as nested ones", () => {
  expect(css).toMatch(
    /form\.auth-form \{\s*display: grid;\s*gap: var\(--space-4\)/,
  );
  expect(css).toMatch(/\.segmented > label \{[^}]*min-height: 44px/);
});
