import { z } from "zod";

export const absenceRows = z.array(
  z.object({
    person_id: z.uuid(),
    name: z.string(),
    starts_on: z.string(),
    ends_on: z.string(),
  }),
);

export type AbsenceRow = z.infer<typeof absenceRows>[number];

export type PersonAbsences = {
  personId: string;
  name: string;
  /** ISO ranges still ahead (past days of a range are cut), sorted. */
  ranges: { from: string; to: string }[];
};

/** Rows of `team_absences` grouped by person, cutting what is already past. */
export function groupAbsences(
  rows: AbsenceRow[],
  today: string,
): PersonAbsences[] {
  const people = new Map<string, PersonAbsences>();
  for (const r of rows) {
    if (r.ends_on < today) continue;
    const entry = people.get(r.person_id) ?? {
      personId: r.person_id,
      name: r.name,
      ranges: [],
    };
    entry.ranges.push({
      from: r.starts_on < today ? today : r.starts_on,
      to: r.ends_on,
    });
    people.set(r.person_id, entry);
  }
  for (const p of people.values())
    p.ranges.sort((a, b) => a.from.localeCompare(b.from));
  return [...people.values()];
}
