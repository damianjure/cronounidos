import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { agendaTone } from "@/lib/agenda/model";

const base = {
  name: "",
  free: false,
  guests: [],
  teams: [] as { id: string; name: string; people: never[] }[],
};
it("groups rows by what they are", () => {
  expect(agendaTone({ ...base, name: "Café" })).toBe("rest");
  expect(agendaTone({ ...base, name: "Almuerzo" })).toBe("rest");
  expect(agendaTone({ ...base, name: "Tiempo libre", free: true })).toBe(
    "rest",
  );
  expect(agendaTone({ ...base, name: "Foro · Enviados en misión" })).toBe(
    "forum",
  );
  expect(agendaTone({ ...base, name: "Adoración y Alabanza" })).toBe("music");
  expect(
    agendaTone({
      ...base,
      name: "Apertura",
      teams: [{ id: "t", name: "Música", people: [] }],
    }),
  ).toBe("music");
  expect(
    agendaTone({
      ...base,
      name: "Bloque 3",
      guests: [{ name: "Pra. Mirta", role: "Oradora" }] as never,
    }),
  ).toBe("speaker");
  expect(agendaTone({ ...base, name: "Anuncios" })).toBeUndefined();
});
it("styles each tone with existing tokens only", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  for (const t of ["music", "speaker", "forum", "rest"])
    expect(css).toMatch(
      new RegExp(`\\.agenda-node\\[data-tone="${t}"\\] \\{ --tone: var\\(--`),
    );
  expect(css).toMatch(
    /\.agenda-node\[data-tone\] \{ border-color: var\(--tone\); color: var\(--tone\); \}/,
  );
});
