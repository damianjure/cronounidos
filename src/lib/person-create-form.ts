export type BirthdayParts = { day: string; month: string; year: string };
export type BirthdayFormResult =
  | {
      ok: true;
      value: { day: string; month: string; year: string | null } | null;
    }
  | { ok: false; message: string };

export const PARTIAL_BIRTHDAY_MESSAGE =
  "Completá el día y el mes del cumpleaños, o dejá la fecha vacía.";

// A birthday needs day and month; only the year may be left out. Any partial
// input is an explicit error instead of being dropped silently.
export function parseBirthdayParts(
  parts: Partial<BirthdayParts>,
): BirthdayFormResult {
  const day = (parts.day ?? "").trim();
  const month = (parts.month ?? "").trim();
  const year = (parts.year ?? "").trim();
  if (!day && !month && !year) return { ok: true, value: null };
  if (!day || !month) return { ok: false, message: PARTIAL_BIRTHDAY_MESSAGE };
  return { ok: true, value: { day, month, year: year || null } };
}

// Splits the value of a date input (yyyy-mm-dd) into the parts the server reads.
export function birthdayPartsFromDate(
  date: string,
  withoutYear: boolean,
): BirthdayParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return { day: "", month: "", year: "" };
  return {
    day: String(Number(match[3])),
    month: String(Number(match[2])),
    year: withoutYear ? "" : String(Number(match[1])),
  };
}

export type AccessLevel = "responsible" | "collaborator" | "viewer";
export type AccessSpecial = "" | "consulta" | "admin";
export const LEVEL_LABEL: Record<AccessLevel, string> = {
  responsible: "Responsable",
  collaborator: "Colabora",
  viewer: "Solo ve",
};
export const SPECIAL_LABEL: Record<Exclude<AccessSpecial, "">, string> = {
  consulta: "Consulta",
  admin: "Administrador",
};

// Only Admin may name a Responsable or a special role (S3). Anything else is
// dropped here so the form never sends it; the database still enforces it.
export function buildAccessPayload(input: {
  canAdmin: boolean;
  special: AccessSpecial;
  levels: Record<string, AccessLevel | "">;
  selectedTeamIds: string[];
}) {
  if (!input.canAdmin)
    return {
      special: "" as AccessSpecial,
      levels: [] as { teamId: string; level: AccessLevel }[],
    };
  return {
    special: input.special,
    levels: input.selectedTeamIds.flatMap((teamId) => {
      const level = input.levels[teamId];
      return level ? [{ teamId, level }] : [];
    }),
  };
}

export function describeAccess(
  payload: ReturnType<typeof buildAccessPayload>,
  teamNames: Record<string, string>,
) {
  const parts: string[] = [];
  if (payload.special) parts.push(SPECIAL_LABEL[payload.special]);
  for (const l of payload.levels)
    parts.push(
      `${LEVEL_LABEL[l.level]} en ${teamNames[l.teamId] ?? "un equipo"}`,
    );
  return parts.length ? parts.join("; ") : "Sin acceso";
}
