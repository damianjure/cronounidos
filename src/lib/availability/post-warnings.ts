/**
 * What a consultation would find on each date: posts live in the meeting, and
 * whoever answers «puedo» for a function without a free post stays without one.
 */

/** Per date that has a meeting: the functions that still have a free post. */
export type DayPosts = Record<string, string[]>;

export function dayPosts(
  meetings: { id: string; date: string }[],
  rows: {
    meetingId: string;
    teamId: string;
    roleName: string;
    status: string | null;
  }[],
  teamId: string,
): DayPosts {
  const days: DayPosts = {};
  for (const meeting of meetings) {
    const free = (days[meeting.date] ??= []);
    for (const row of rows) {
      if (row.meetingId !== meeting.id || row.teamId !== teamId) continue;
      // A post whose holder said no can still be given to someone else.
      if (row.status === null || row.status === "unavailable")
        free.push(row.roleName);
    }
  }
  return days;
}

/** «Voz», «Voz y Guitarra», «Voz, Guitarra y Bajo». */
const listed = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;

export function postWarnings(
  days: DayPosts,
  dates: string[],
  roles: string[],
): string[] {
  const lines: string[] = [];
  for (const date of [...new Set(dates)].sort()) {
    const free = days[date];
    if (!free) continue;
    const missing = [...new Set(roles)].filter((role) => !free.includes(role));
    if (missing.length === 0) continue;
    const label = `${date.slice(8, 10)}/${date.slice(5, 7)}`;
    lines.push(
      `El ${label} falta puesto libre de ${listed(missing)}. Quien pueda queda sin puesto.`,
    );
  }
  return lines;
}

/** Where the asked functions come from: the whole team or one formation. */
export type AskSource =
  | {
      people: {
        id: string;
        roles: { id: string; name: string; primary: boolean }[];
      }[];
    }
  | { formations: Record<string, string[]> };

export function askSelection(data: FormData, source: AskSource) {
  const dates = [...data.getAll("dates"), data.get("extra")]
    .map((value) => String(value ?? ""))
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value));
  const roles =
    "formations" in source
      ? (source.formations[String(data.get("formation") ?? "")] ?? [])
      : source.people.flatMap((person) => {
          const chosen = data.get(`fn-${person.id}`);
          const role =
            person.roles.find((r) => r.id === chosen) ??
            person.roles.find((r) => r.primary) ??
            person.roles[0];
          return role ? [role.name] : [];
        });
  return { dates, roles: [...new Set(roles)] };
}
