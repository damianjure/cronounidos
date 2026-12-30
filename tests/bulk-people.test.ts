import { expect, it } from "vitest";
import {
  applyResults,
  buildRows,
  checkRows,
  editRow,
  isReady,
  markSent,
  needsReview,
  saveSummary,
  type BulkPerson,
  type BulkRow,
} from "@/lib/bulk-people";

const ids = () => {
  let next = 0;
  return () => `id-${++next}`;
};
const build = (text: string, existing: BulkPerson[] = []) =>
  buildRows(text, existing, [], ids());
const ana = { id: "p-ana", name: "Ana Ruiz" };

it("splits each line and says who needs a look", () => {
  const existing = [{ id: "p-bruno", name: "Bruno Paz" }];
  const rows = checkRows(
    build(
      "Carla Méndez\n\n  Martín\nBruno  Paz\ncarla mendez\nDiego de la Cruz",
      existing,
    ),
    existing,
  );
  expect(rows.map((r) => [r.line, r.problem])).toEqual([
    ["Carla Méndez", null],
    ["Martín", "Falta el apellido"],
    ["Bruno Paz", "Ya está cargado"],
    ["carla mendez", "Repetido"],
    ["Diego de la Cruz", null],
  ]);
  expect(rows[4]).toMatchObject({
    firstName: "Diego",
    lastName: "de la Cruz",
  });
  expect(rows.map(needsReview)).toEqual([false, true, true, true, true]);
});

it("lets a compound name through, shown to be corrected", () => {
  const [row] = build("María del Carmen Pérez");
  const [before] = checkRows([row!], []);
  expect([before!.problem, needsReview(before!), isReady(before!)]).toEqual([
    null,
    true,
    true,
  ]);
  const [after] = checkRows(
    [editRow(row!, { firstName: "María del Carmen", lastName: "Pérez" })],
    [],
  );
  expect(after).toMatchObject({
    firstName: "María del Carmen",
    lastName: "Pérez",
    problem: null,
  });
  expect(needsReview(after!)).toBe(true);
});

it("validates again while the row is edited", () => {
  const [row] = build("Pedro");
  const check = (patch: Partial<BulkRow>) =>
    checkRows([editRow(row!, patch)], [ana])[0]!.problem;
  expect(check({ lastName: "Gil" })).toBeNull();
  expect(check({ firstName: " " })).toBe("Falta el nombre");
  expect(check({ lastName: "x".repeat(101) })).toBe("Muy largo");
  expect(check({ firstName: "ana", lastName: " Ruíz " })).toBe(
    "Ya está cargado",
  );
});

it("gives two identical lines their own key and lets one be another person", () => {
  const rows = build("Ana Sosa\nAna Sosa");
  expect(rows[0]!.key).not.toBe(rows[1]!.key);
  expect(checkRows(rows, []).map((r) => r.problem)).toEqual([null, "Repetido"]);
  expect(
    checkRows([rows[0]!, { ...rows[1]!, other: true }], []).map(
      (r) => r.problem,
    ),
  ).toEqual([null, null]);
});

it("offers every existing person with that name, and «Es otra» lets it in", () => {
  const twin = { id: "p-ana-2", name: "ana ruiz" };
  const rows = build("Ana Ruiz", [ana, twin]);
  expect(checkRows(rows, [ana, twin])[0]!.matches).toEqual([ana, twin]);
  expect(checkRows(rows, [ana, ana])[0]!.matches).toEqual([ana]);
  const [other] = checkRows([{ ...rows[0]!, other: true }], [ana]);
  expect(other!.problem).toBeNull();
  // Changing the name withdraws «Es otra»: it was said about another name.
  expect(editRow(other!, { lastName: "Ruiz " }).other).toBe(false);
});

it("keeps keys and corrections when going back to the list", () => {
  const newId = ids();
  const first = buildRows("Ana Sosa\nAna Sosa\nLuis Paz", [], [], newId);
  first[2] = editRow(first[2]!, { lastName: "Paz Gil" });
  const again = buildRows(
    "Ana Sosa\nLuis Paz\nAna Sosa\nEva Sol",
    [],
    first,
    newId,
  );
  expect(again.map((r) => r.key)).toEqual([
    first[0]!.key,
    first[2]!.key,
    first[1]!.key,
    "id-4",
  ]);
  expect(again[1]!.lastName).toBe("Paz Gil");
});

it("leaves exactly what did not get in: 17 saved, 2 to fix, 1 failed", () => {
  const lines = Array.from({ length: 18 }, (_, i) => `Persona Número${i}`);
  const rows = build([...lines, "Pedro", "Ana Ruiz"].join("\n"), [ana]);
  const send = checkRows(rows, [ana]).filter(isReady);
  expect(send).toHaveLength(18);
  const failed = send[17]!.key;
  const after = applyResults(
    markSent(
      rows,
      send.map((r) => r.key),
    ),
    send.map((r) => ({
      requestId: r.key,
      status: r.key === failed ? "failed" : "saved",
    })),
  );
  expect(after.map((r) => r.line)).toEqual([lines[17], "Pedro", "Ana Ruiz"]);
  expect(checkRows(after, [ana]).every(needsReview)).toBe(true);
  // Retrying sends only the failed one, under the same key.
  expect(
    checkRows(after, [ana])
      .filter(isReady)
      .map((r) => r.key),
  ).toEqual([failed]);
});

it("after a lost response a row does not turn into its own duplicate", () => {
  const rows = build("Eva Sol");
  const sent = markSent(rows, [rows[0]!.key]);
  const saved = [{ id: "p-eva", name: "Eva Sol" }];
  expect(checkRows(sent, saved)[0]!.problem).toBeNull();
  // With another name it is checked again.
  expect(
    checkRows(
      [editRow(sent[0]!, { firstName: "Ana", lastName: "Ruiz" })],
      [ana],
    )[0]!.problem,
  ).toBe("Ya está cargado");
});

it("a row already saved with other data stays, but is never sent again", () => {
  const rows = build("Eva Sol");
  const after = applyResults(rows, [
    { requestId: rows[0]!.key, status: "changed" },
  ]);
  const [row] = checkRows(after, []);
  expect([row!.outcome, isReady(row!), needsReview(row!)]).toEqual([
    "changed",
    false,
    true,
  ]);
});

it("says how many got in and how many are left", () => {
  expect(saveSummary(17, 3)).toEqual({
    title: "Se cargaron 17 personas",
    detail: "Quedan 3 por corregir.",
  });
  expect(saveSummary(1, 1)).toEqual({
    title: "Se cargó 1 persona",
    detail: "Queda 1 por corregir.",
  });
  expect(saveSummary(0, 2).title).toBe("No se cargó ninguna persona");
  expect(saveSummary(2, 0).detail).toBe("");
});

it("takes the email out of the line, wherever it is, and never into the name", () => {
  const rows = checkRows(
    build(
      "Ana Ríos ana.rios@ejemplo.com\nBruno Paz, <Bruno@Ejemplo.com>\nElena Vera\nFabián Mora fabian@\nCarla Sosa ana.rios@ejemplo.com",
    ),
    [],
  );
  expect(
    rows.map((r) => [r.firstName, r.lastName, r.email, r.problem]),
  ).toEqual([
    ["Ana", "Ríos", "ana.rios@ejemplo.com", null],
    ["Bruno", "Paz", "Bruno@Ejemplo.com", null],
    ["Elena", "Vera", "", null],
    ["Fabián", "Mora", "fabian@", "Correo inválido"],
    ["Carla", "Sosa", "ana.rios@ejemplo.com", "Correo repetido"],
  ]);
  // The email is not a third word of the name: nothing to check there.
  expect(rows.map(needsReview)).toEqual([false, false, false, true, true]);
  expect(
    checkRows([editRow(rows[3]!, { email: "" })], [])[0]!.problem,
  ).toBeNull();
});
