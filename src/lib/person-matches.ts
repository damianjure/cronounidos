import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export type PersonMatchCandidate = {
  id: string;
  name: string;
  email: string | null;
};
export type PersonMatch = {
  id: string;
  name: string;
  reason: "email" | "name";
};
const same = (a: string, b: string) =>
  normalizeDirectorySearch(a).replace(/\s+/g, " ") ===
  normalizeDirectorySearch(b).replace(/\s+/g, " ");
/**
 * People already in the directory that look like the one being created, so the
 * panel offers «Usar esta persona» before making a duplicate (E12 T3). A shared
 * surname alone is not a match; the full name or the contact email is.
 */
export function findPersonMatches(
  people: PersonMatchCandidate[],
  input: { firstName: string; lastName: string; email: string },
  /** Whoever this same form just added: not a repeated person. */
  justAdded?: string,
): PersonMatch[] {
  const email = normalizeDirectorySearch(input.email);
  const name = `${input.firstName} ${input.lastName}`.trim();
  const out: PersonMatch[] = [];
  for (const p of people) {
    if (p.id === justAdded) continue;
    if (email && p.email && normalizeDirectorySearch(p.email) === email)
      out.push({ id: p.id, name: p.name, reason: "email" });
    else if (name && same(p.name, name))
      out.push({ id: p.id, name: p.name, reason: "name" });
  }
  return out;
}
