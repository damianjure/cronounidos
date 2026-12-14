import { describe, expect, it } from "vitest";
import {
  assignList,
  availabilityOf,
  confirmHint,
  confirmLabel,
  servedSummary,
} from "../src/lib/staffing/assign-list";

const people = ["Ana", "Bruno", "Carla", "Diego", "Gina"].map((name) => ({
  id: name,
  name,
}));
const facts = {
  asked: true,
  canSaid: new Set(["Bruno"]),
  offered: new Set(["Carla"]),
  cannot: new Set(["Diego"]),
  unsure: new Set<string>(),
  away: new Set(["Gina"]),
  otherRoles: new Map<string, string[]>(),
  lastServed: new Map<string, string>(),
};
const names = (list: ReturnType<typeof assignList>) =>
  list.map((g) => [g.title, g.people.map((p) => p.name)]);

describe("assignList", () => {
  it("orders who can, then no answer, then who cannot", () => {
    expect(names(assignList(people, facts))).toEqual([
      ["Pueden", ["Bruno", "Carla"]],
      ["Sin respuesta", ["Ana"]],
      ["No pueden", ["Diego", "Gina"]],
    ]);
  });

  it("uses one list when nobody was asked, absences last", () => {
    const list = assignList(people, {
      ...facts,
      asked: false,
      canSaid: new Set(),
      cannot: new Set(),
    });
    expect(names(list)).toEqual([
      ["Equipo", ["Carla", "Ana", "Bruno", "Diego", "Gina"]],
    ]);
  });

  it("an absence wins over «puedo» and asks for a reason", () => {
    const list = assignList(people, { ...facts, away: new Set(["Bruno"]) });
    const bruno = list.flatMap((g) => g.people).find((p) => p.id === "Bruno");
    expect(bruno?.away).toBe(true);
    expect(bruno?.detail).toBe("Cargó una ausencia");
    expect(list[0].people.map((p) => p.id)).toEqual(["Carla"]);
  });

  it("says the answer, the last time and the other post in this meeting", () => {
    const list = assignList(people, {
      ...facts,
      unsure: new Set(["Ana"]),
      otherRoles: new Map([["Carla", ["Proyección"]]]),
      lastServed: new Map([["Bruno", "2026-11-08"]]),
    });
    const detail = Object.fromEntries(
      list.flatMap((g) => g.people).map((p) => [p.id, p.detail]),
    );
    expect(detail.Bruno).toBe("Dijo que puede · Última vez: 8 nov");
    expect(detail.Carla).toBe(
      "Ofreció este día · Ya tiene Proyección en esta reunión",
    );
    expect(detail.Ana).toBe("Dijo que aún no sabe");
    expect(detail.Diego).toBe("Dijo que no puede");
  });

  it("inside each group puts who served less first, then by name", () => {
    const team = ["Zoe", "Ivo", "Bruno", "Carla", "Ana"].map((name) => ({
      id: name,
      name,
    }));
    const served = {
      ...facts,
      canSaid: new Set(["Bruno", "Carla", "Zoe"]),
      offered: new Set<string>(),
      recent: new Map([
        ["Bruno", 3],
        ["Ana", 1],
      ]),
    };
    expect(names(assignList(team, served))).toEqual([
      ["Pueden", ["Carla", "Zoe", "Bruno"]],
      ["Sin respuesta", ["Ivo", "Ana"]],
    ]);
    expect(
      names(assignList(team, { ...served, asked: false, canSaid: new Set() })),
    ).toEqual([["Equipo", ["Carla", "Ivo", "Zoe", "Ana", "Bruno"]]]);
  });

  it("says how many times each person served in the month", () => {
    const list = assignList(people, {
      ...facts,
      lastServed: new Map([["Bruno", "2026-11-08"]]),
      recent: new Map([
        ["Bruno", 2],
        ["Carla", 1],
      ]),
    });
    const detail = Object.fromEntries(
      list.flatMap((g) => g.people).map((p) => [p.id, p.detail]),
    );
    expect(detail.Bruno).toBe(
      "Dijo que puede · Última vez: 8 nov · 2 veces este mes",
    );
    expect(detail.Carla).toBe("Ofreció este día · 1 vez este mes");
    expect(detail.Ana).toBe("0 veces este mes");
    expect(detail.Gina).toBe("Cargó una ausencia");
  });

  it("counts meetings served in the 30 days before the day", () => {
    const row = (person_id: string, id: string, date: string) => ({
      person_id,
      meetings: { id, date },
    });
    const served = servedSummary(
      [
        row("Ana", "m1", "2026-11-06"),
        row("Ana", "m2", "2026-11-07"),
        row("Ana", "m3", "2026-11-29"),
        // A second post in the same meeting is not a second time.
        row("Ana", "m3", "2026-11-29"),
        row("Bruno", "m0", "2026-06-07"),
      ],
      "2026-12-07",
    );
    expect(served.lastServed.get("Ana")).toBe("2026-11-29");
    expect(served.recent.get("Ana")).toBe(2);
    expect(served.lastServed.get("Bruno")).toBe("2026-06-07");
    expect(served.recent.get("Bruno")).toBeUndefined();
  });

  it("the confirm button names the person, or says «igual» on an absence", () => {
    expect(confirmLabel({ name: "Bruno Ejemplo", away: false })).toBe(
      "Asignar a Bruno",
    );
    expect(confirmLabel({ name: "Gina Supuesta", away: true })).toBe(
      "Asignar igual",
    );
  });

  it("leaves out empty groups", () => {
    const list = assignList([{ id: "Ana", name: "Ana" }], facts);
    expect(list.map((g) => g.title)).toEqual(["Sin respuesta"]);
  });

  it("takes the group and the text from one decision", () => {
    const one = (over: Partial<typeof facts>) => {
      const [group] = assignList([{ id: "Ana", name: "Ana" }], {
        ...facts,
        canSaid: new Set(),
        offered: new Set(),
        cannot: new Set(),
        away: new Set(),
        ...over,
      });
      return [group.title, group.people[0].detail];
    };
    const ana = new Set(["Ana"]);
    expect(one({ away: ana, canSaid: ana })).toEqual([
      "No pueden",
      "Cargó una ausencia",
    ]);
    expect(one({ cannot: ana, offered: ana })).toEqual([
      "No pueden",
      "Dijo que no puede",
    ]);
    expect(one({ canSaid: ana, offered: ana })).toEqual([
      "Pueden",
      "Dijo que puede",
    ]);
    expect(one({ offered: ana })).toEqual(["Pueden", "Ofreció este día"]);
    expect(one({ unsure: ana })).toEqual([
      "Sin respuesta",
      "Dijo que aún no sabe",
    ]);
    // What the person answered weighs more than the day offered before.
    expect(one({ unsure: ana, offered: ana })).toEqual([
      "Sin respuesta",
      "Dijo que aún no sabe",
    ]);
    expect(one({})).toEqual(["Sin respuesta", ""]);
    expect(availabilityOf("Ana", facts)).toBe("none");
  });

  it("knows who is confirmed on assigning, and stays quiet otherwise", () => {
    const confirms = (over: { answersRead?: boolean; sameDay?: boolean }) =>
      Object.fromEntries(
        assignList(people, { ...facts, ...over })
          .flatMap((g) => g.people)
          .map((p) => [p.id, p.confirms]),
      );
    expect(confirms({ answersRead: true, sameDay: true })).toEqual({
      Ana: false,
      Bruno: true,
      Carla: false,
      Diego: false,
      Gina: false,
    });
    // The published day differs: the database leaves «puedo» unconfirmed.
    expect(confirms({ answersRead: true, sameDay: false }).Bruno).toBe(false);
    expect(confirms({ answersRead: true }).Bruno).toBeUndefined();
    expect(confirms({ sameDay: true }).Bruno).toBeUndefined();
    expect(confirms({ sameDay: true }).Gina).toBe(false);
    expect(confirmHint({ confirms: true })).toBe(
      "Queda confirmado: ya dijo que puede.",
    );
    expect(confirmHint({ confirms: false })).toBe("Le falta confirmar.");
    expect(confirmHint({})).toBeNull();
  });
});
