import { describe, expect, it } from "vitest";
import {
  accountLabel,
  directoryRoleLabel,
  matchesDirectory,
  normalizeDirectorySearch,
} from "../src/lib/directory-presentation";

describe("presentación del directorio", () => {
  it("busca sin acentos y filtra por equipo y estado sin mutar personas", () => {
    const person = { name: "Álex Ejemplo", active: true, teamIds: ["media"] };
    expect(normalizeDirectorySearch("  MÚSICA ")).toBe("musica");
    expect(
      matchesDirectory(person, {
        query: "alex",
        state: "active",
        team: "media",
      }),
    ).toBe(true);
    expect(
      matchesDirectory(person, {
        query: "alex",
        state: "inactive",
        team: "media",
      }),
    ).toBe(false);
    expect(
      matchesDirectory(person, { query: "", state: "all", team: "none" }),
    ).toBe(false);
    expect(
      matchesDirectory(
        { ...person, teamIds: [] },
        { query: "", state: "all", team: "none" },
      ),
    ).toBe(true);
    expect(person.teamIds).toEqual(["media"]);
  });
  it("distingue una persona sin cuenta de cuentas pendientes/aprobadas/suspendidas", () => {
    expect(accountLabel(null)).toBe("Acceso no consultado");
    expect(accountLabel([])).toBe("Sin cuenta vinculada");
    expect(accountLabel([{ status: "approved", approved: true }])).toBe(
      "Cuenta aprobada",
    );
    expect(accountLabel([{ status: "approved", approved: false }])).toBe(
      "Cuenta pendiente",
    );
    expect(accountLabel([{ status: "pending", approved: true }])).toBe(
      "Cuenta pendiente",
    );
    expect(accountLabel([{ status: "suspended", approved: true }])).toBe(
      "Cuenta suspendida",
    );
    expect(
      accountLabel([{ status: "suspended", approved: false, rejected: true }]),
    ).toBe("Cuenta no aprobada");
    expect(
      accountLabel([{ status: "suspended", approved: true, rejected: false }]),
    ).toBe("Cuenta suspendida");
    expect(
      accountLabel([
        { status: "approved", approved: true },
        { status: "pending", approved: false },
      ]),
    ).toBe("Varias cuentas vinculadas");
  });
});

import { readFileSync as readPage } from "node:fs";
import { expect as expectPage, it as itPage } from "vitest";
itPage(
  "ADM-5: la página del directorio busca por índice, no con un barrido por persona y por equipo",
  () => {
    const page = readPage("src/app/(interno)/personas/page.tsx", "utf8");
    expectPage(page).not.toMatch(/members\.some\(/);
    expectPage(page).not.toMatch(/contacts\.find\(/);
  },
);

import { byName } from "@/lib/directory-presentation";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";
itPage("ADM-13: orden por nombre en español y una sola zona horaria", () => {
  const list = [{ name: "Úrsula" }, { name: "Ana" }, { name: "Ángel" }];
  expectPage([...list].sort(byName("asc")).map((p) => p.name)).toEqual([
    "Ana",
    "Ángel",
    "Úrsula",
  ]);
  expectPage([...list].sort(byName("desc")).map((p) => p.name)).toEqual([
    "Úrsula",
    "Ángel",
    "Ana",
  ]);
  expectPage(ARGENTINA_ZONE).toBe("America/Argentina/Buenos_Aires");
});

describe("rol en el renglón de la persona", () => {
  it("dice «Admin» y no «Administración»; el resto queda igual", () => {
    expect(directoryRoleLabel("Administración")).toBe("Admin");
    expect(directoryRoleLabel("Responsable · Música")).toBe(
      "Responsable · Música",
    );
  });
});
