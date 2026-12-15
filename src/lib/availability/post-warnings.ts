/**
 * What a consultation would find on each date: posts live in the meeting, and
 * whoever answers «puedo» for a function without a free post stays without one.
 */

/** Per date that has a meeting: functions with a free post, and all taken. */
export type DayPosts = Record<string, { free: string[]; full: string[] }>;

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
    const day = (days[meeting.date] ??= { free: [], full: [] });
    for (const row of rows) {
      if (row.meetingId !== meeting.id || row.teamId !== teamId) continue;
      // A post whose holder said no can still be given to someone else.
      (row.status === null || row.status === "unavailable"
        ? day.free
        : day.full
      ).push(row.roleName);
    }
  }
  return days;
}

export function postWarnings(
  days: DayPosts,
  dates: string[],
  roles: string[],
): string[] {
  const lines: string[] = [];
  for (const date of [...new Set(dates)].sort()) {
    const day = days[date];
    if (!day) continue;
    const label = `${date.slice(8, 10)}/${date.slice(5, 7)}`;
    for (const role of new Set(roles)) {
      if (day.free.includes(role)) continue;
      lines.push(
        day.full.includes(role)
          ? `El ${label} no queda puesto libre de ${role}. Quien pueda queda sin puesto.`
          : `El ${label} no tiene puesto de ${role}. Quien pueda queda sin puesto hasta que Coordinación lo cree.`,
      );
    }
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
