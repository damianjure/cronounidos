/** One row of «Agregar persona»: who it is and what can be done with them. */
export type TeamPersonRow = {
  /** The account for «join»; the person for «invite». */
  id: string;
  name: string;
  note: string;
  action?: "join" | "invite";
};

/** Everyone the team already knows, once each, for a single search. */
export function teamPeople({
  members,
  candidates,
  roster,
  invited,
  withAccount,
  hasAccount,
}: {
  members: { userId: string; personId?: string | null; name: string }[];
  candidates: { userId: string; name: string }[];
  roster: { id: string; name: string }[];
  /** People with an invitation on its way. */
  invited: Set<string>;
  /** Not to be invited: already a member, or listed among the candidates. */
  withAccount: Set<string>;
  /** Every account known; null when it could not be read. */
  hasAccount: Set<string> | null;
}): TeamPersonRow[] {
  const inside = new Set(members.map((m) => m.personId));
  const rows: TeamPersonRow[] = [
    ...members.map((m) => ({
      id: m.userId,
      name: m.name,
      note: "Ya está en el equipo",
    })),
    ...candidates.map((c) => ({
      id: c.userId,
      name: c.name,
      note: "Tiene cuenta",
      action: "join" as const,
    })),
    ...roster
      .filter((p) => !inside.has(p.id) && !withAccount.has(p.id))
      .map((p) =>
        invited.has(p.id)
          ? { ...p, note: "Invitación pendiente" }
          : {
              ...p,
              note:
                hasAccount && !hasAccount.has(p.id)
                  ? "En el equipo, sin cuenta"
                  : "En el equipo",
              action: "invite" as const,
            },
      ),
  ];
  return rows.sort((x, y) => x.name.localeCompare(y.name, "es"));
}

const PARTICLES = new Set(["de", "del", "la", "las", "los", "y"]);

/** «lucía prueba» → Lucía · Prueba, to start the form with what was typed. */
export function splitName(text: string) {
  const [firstName = "", ...rest] = text
    .trim()
    .split(/\s+/)
    .map((word, i) =>
      i > 0 && PARTICLES.has(word)
        ? word
        : word.charAt(0).toLocaleUpperCase("es") + word.slice(1),
    );
  return { firstName, lastName: rest.join(" ") };
}
