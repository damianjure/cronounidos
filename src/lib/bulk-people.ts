import { z } from "zod";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export const MAX_BULK_PEOPLE = 50;

export type BulkPerson = { id: string; name: string };

export type BulkRow = {
  /** Retry key of this row: two identical lines get different ones. */
  key: string;
  line: string;
  firstName: string;
  lastName: string;
  /** Optional; empty when the line has none. */
  email: string;
  /** Needed a look when reviewed; it stays in view while being corrected. */
  attention: boolean;
  /** «Es otra»: a namesake, said on purpose. */
  other: boolean;
  /** Name last sent to the server, to not take its own save for a namesake. */
  sentName?: string;
  outcome?: "failed" | "changed" | "notAdded";
};

type BulkProblem =
  | "Falta el nombre"
  | "Falta el apellido"
  | "Muy largo"
  | "Ya está cargado"
  | "Repetido"
  | "Correo inválido"
  | "Correo repetido";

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

const validEmail = z.email().max(254);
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
  const seenEmails = new Set<string>();
  return rows.map((row) => {
    const first = clean(row.firstName);
    const last = clean(row.lastName);
    const name = fold(fullName(row));
    const email = row.email.trim().toLowerCase();
    const matches = [...(have.get(name)?.values() ?? [])];
    const problem: BulkProblem | null = !first
      ? "Falta el nombre"
      : !last
        ? "Falta el apellido"
        : first.length > 100 || last.length > 100
          ? "Muy largo"
          : !row.other && row.sentName !== name && matches.length
            ? "Ya está cargado"
            : !row.other && row.sentName !== name && seen.has(name)
              ? "Repetido"
              : email && !validEmail.safeParse(email).success
                ? "Correo inválido"
                : // An account has one email: two people cannot share it.
                  email && seenEmails.has(email)
                  ? "Correo repetido"
                  : null;
    seen.add(name);
    seenEmails.add(email);
    return { ...row, problem, matches };
  });
}

/** «Ana Ríos ana@…», with or without commas or <>: the name and the email. */
function splitLine(line: string) {
  if (!line.includes("@")) return { name: line, email: "" };
  const words = clean(line.replace(/[,;<>]/g, " ")).split(" ");
  const isEmail = (word: string) => word.includes("@");
  return {
    name: words.filter((w) => !isEmail(w)).join(" "),
    email: words.filter(isEmail).join(" "),
  };
}

/**
 * One person per line: the first word is the name, the rest the surname, and
 * an email anywhere in it is their email.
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
      const { name, email } = splitLine(line);
      const [firstName = "", ...rest] = name.split(" ");
      return {
        key: newKey(),
        line,
        firstName,
        lastName: rest.join(" "),
        email,
        attention: false,
        other: false,
      };
    });
  // Three words or more may be split wrong («María del Carmen Pérez»).
  const checked = checkRows(rows, existing);
  return rows.map((row, at) => ({
    ...row,
    attention:
      checked[at]!.problem !== null || fullName(row).split(" ").length > 2,
  }));
}

export function editRow<T extends BulkRow>(row: T, patch: Partial<BulkRow>): T {
  // «Es otra» was said about the name: correcting the email keeps it.
  const renamed = "firstName" in patch || "lastName" in patch;
  return { ...row, other: renamed ? false : row.other, ...patch };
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
