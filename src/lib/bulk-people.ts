import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export const MAX_BULK_PEOPLE = 50;

export type BulkPerson = { id: string; name: string };

export type BulkRow = {
  /** Retry key of this row: two identical lines get different ones. */
  key: string;
  line: string;
  firstName: string;
  lastName: string;
  /** Needed a look when reviewed; it stays in view while being corrected. */
  attention: boolean;
  /** «Es otra»: a namesake, said on purpose. */
  other: boolean;
  /** Name last sent to the server, to not take its own save for a namesake. */
  sentName?: string;
  outcome?: "failed" | "changed" | "notAdded";
};

export type BulkProblem =
  | "Falta el nombre"
  | "Falta el apellido"
  | "Muy largo"
  | "Ya está cargado"
  | "Repetido";

export type CheckedRow = BulkRow & {
  problem: BulkProblem | null;
  /** People already in Personas with this name. */
  matches: BulkPerson[];
};

export type BulkRowResult = {
  requestId: string;
  status: "saved" | "changed" | "failed";
  personId?: string;
};

const clean = (value: string) => value.trim().replace(/\s+/g, " ");
const fold = (name: string) => clean(normalizeDirectorySearch(name));

export const fullName = (row: { firstName: string; lastName: string }) =>
  clean(`${row.firstName} ${row.lastName}`);

/** Validates the rows as they are now, after any correction. */
export function checkRows(
  rows: BulkRow[],
  existing: BulkPerson[],
): CheckedRow[] {
  const have = new Map<string, Map<string, BulkPerson>>();
  for (const person of existing) {
    const name = fold(person.name);
    have.set(
      name,
      (have.get(name) ?? new Map<string, BulkPerson>()).set(person.id, person),
    );
  }
  const seen = new Set<string>();
  return rows.map((row) => {
    const first = clean(row.firstName);
    const last = clean(row.lastName);
    const name = fold(fullName(row));
    const matches = [...(have.get(name)?.values() ?? [])];
    const problem: BulkProblem | null = !first
      ? "Falta el nombre"
      : !last
        ? "Falta el apellido"
        : first.length > 100 || last.length > 100
          ? "Muy largo"
          : row.other || row.sentName === name
            ? null
            : matches.length
              ? "Ya está cargado"
              : seen.has(name)
                ? "Repetido"
                : null;
    seen.add(name);
    return { ...row, problem, matches };
  });
}

/**
 * One person per line: the first word is the name, the rest the surname.
 * A line already in `previous` keeps its key and its corrections.
 */
export function buildRows(
  text: string,
  existing: BulkPerson[],
  previous: BulkRow[],
  newKey: () => string,
): BulkRow[] {
  const kept = [...previous];
  const rows = text
    .split("\n")
    .map(clean)
    .filter(Boolean)
    .map((line): BulkRow => {
      const at = kept.findIndex((row) => row.line === line);
      if (at >= 0) return kept.splice(at, 1)[0]!;
      const [firstName = "", ...rest] = line.split(" ");
      return {
        key: newKey(),
        line,
        firstName,
        lastName: rest.join(" "),
        attention: false,
        other: false,
      };
    });
  // Three words or more may be split wrong («María del Carmen Pérez»).
  const checked = checkRows(rows, existing);
  return rows.map((row, at) => ({
    ...row,
    attention: checked[at]!.problem !== null || row.line.split(" ").length > 2,
  }));
}

export function editRow<T extends BulkRow>(row: T, patch: Partial<BulkRow>): T {
  return { ...row, other: false, ...patch };
}

export const isReady = (row: CheckedRow) =>
  !row.problem && row.outcome !== "changed";

export const needsReview = (row: CheckedRow) =>
  row.attention || row.problem !== null || row.outcome !== undefined;

export function markSent(rows: BulkRow[], keys: string[]): BulkRow[] {
  const sent = new Set(keys);
  return rows.map((row) =>
    sent.has(row.key) ? { ...row, sentName: fold(fullName(row)) } : row,
  );
}

/** Only what the server confirmed leaves the list. */
export function applyResults(
  rows: BulkRow[],
  results: BulkRowResult[],
): BulkRow[] {
  const status = new Map(results.map((r) => [r.requestId, r.status]));
  return rows.flatMap((row) => {
    const result = status.get(row.key);
    if (result === "saved") return [];
    return [result ? { ...row, outcome: result } : row];
  });
}

export function saveSummary(saved: number, left: number) {
  return {
    title:
      saved === 0
        ? "No se cargó ninguna persona"
        : saved === 1
          ? "Se cargó 1 persona"
          : `Se cargaron ${saved} personas`,
    detail:
      left === 0
        ? ""
        : left === 1
          ? "Queda 1 por corregir."
          : `Quedan ${left} por corregir.`,
  };
}
