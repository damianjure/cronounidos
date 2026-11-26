import { describe, expect, it } from "vitest";
import {
  formationCandidates,
  formationMembers,
  teamFormationsRead,
  type FormationCandidate,
} from "@/lib/formations";

// Plan 6.1: una formación es un nombre y personas con su función. El formulario
// manda una fila por persona del equipo (casilla + función); acá se comprueba
// que solo entran las personas marcadas, con una función que sea suya.
const rows = [
  {
    person_id: "e2000000-0000-4000-8000-000000000400",
    name: "Ana Ficticia",
    role_id: "e2000000-0000-4000-8000-000000000210",
    role_name: "Consola",
    is_primary: true,
  },
  {
    person_id: "e2000000-0000-4000-8000-000000000400",
    name: "Ana Ficticia",
    role_id: "e2000000-0000-4000-8000-000000000211",
    role_name: "Batería",
    is_primary: false,
  },
  {
    person_id: "e2000000-0000-4000-8000-000000000401",
    name: "Beto Ficticio",
    role_id: null,
    role_name: null,
    is_primary: false,
  },
];
const candidates = formationCandidates(rows);

describe("personas del equipo para la formación", () => {
  it("junta las funciones de cada persona y deja aparte a quien no tiene", () => {
    expect(candidates).toEqual([
      {
        id: "e2000000-0000-4000-8000-000000000400",
        name: "Ana Ficticia",
        roles: [
          {
            id: "e2000000-0000-4000-8000-000000000210",
            name: "Consola",
            primary: true,
          },
          {
            id: "e2000000-0000-4000-8000-000000000211",
            name: "Batería",
            primary: false,
          },
        ],
      },
      {
        id: "e2000000-0000-4000-8000-000000000401",
        name: "Beto Ficticio",
        roles: [],
      },
    ]);
  });

  it("toma solo a las personas marcadas, con la función elegida", () => {
    const ana = candidates[0] as FormationCandidate;
    const values: Record<string, string> = {
      [`miembro-${ana.id}`]: "on",
      [`fn-${ana.id}`]: ana.roles[1].id,
    };
    expect(
      formationMembers(candidates, (name) => values[name] ?? null),
    ).toEqual([{ personId: ana.id, roleId: ana.roles[1].id }]);
  });

  it("sin elegir función usa la principal", () => {
    const ana = candidates[0] as FormationCandidate;
    expect(
      formationMembers(candidates, (name) =>
        name === `miembro-${ana.id}` ? "on" : null,
      ),
    ).toEqual([{ personId: ana.id, roleId: ana.roles[0].id }]);
  });

  it("una función que no es de la persona no entra: usa la principal", () => {
    const ana = candidates[0] as FormationCandidate;
    expect(
      formationMembers(candidates, (name) =>
        name === `miembro-${ana.id}`
          ? "on"
          : name.startsWith("fn-")
            ? "e2000000-0000-4000-8000-000000000999"
            : null,
      ),
    ).toEqual([{ personId: ana.id, roleId: ana.roles[0].id }]);
  });

  it("quien no tiene función en el equipo no puede entrar", () => {
    const beto = candidates[1] as FormationCandidate;
    expect(
      formationMembers(candidates, (name) =>
        name === `miembro-${beto.id}` ? "on" : null,
      ),
    ).toEqual([]);
  });

  it("sin nada marcado la formación queda vacía", () => {
    expect(formationMembers(candidates, () => null)).toEqual([]);
  });
});

describe("lo que devuelve la base", () => {
  it("distingue si quien mira puede guardar formaciones", () => {
    const data = teamFormationsRead.parse({
      canKeep: false,
      formations: [],
    });
    expect(data.canKeep).toBe(false);
    expect(teamFormationsRead.safeParse({ formations: [] }).success).toBe(
      false,
    );
  });
});
