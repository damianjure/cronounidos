import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export const MAX_BULK_PEOPLE = 50;

export type BulkRow = {
  line: string;
  firstName: string;
  lastName: string;
  problem:
    "Falta el apellido" | "Ya está cargado" | "Repetido" | "Muy largo" | null;
};

const fold = (name: string) =>
  normalizeDirectorySearch(name).replace(/\s+/g, " ");

/** One person per line: the first word is the name, the rest the surname. */
export function parsePeopleLines(text: string, existing: string[]): BulkRow[] {
  const have = new Set(existing.map(fold));
  const seen = new Set<string>();
  return text
    .split("\n")
    .map((raw) => raw.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((line) => {
      const [firstName = "", ...rest] = line.split(" ");
      const lastName = rest.join(" ");
      const id = fold(line);
      const problem = !lastName
        ? "Falta el apellido"
        : firstName.length > 100 || lastName.length > 100
          ? "Muy largo"
          : have.has(id)
            ? "Ya está cargado"
            : seen.has(id)
              ? "Repetido"
              : null;
      seen.add(id);
      return { line, firstName, lastName, problem };
    });
}
