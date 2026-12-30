import { z } from "zod";

const teamsSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    areaKey: z.string().nullable(),
    mode: z.enum(["direct", "ask"]),
    confirmer: z.string().nullable(),
    create: z.enum(["team", "directory"]).nullable(),
    invite: z.boolean(),
  }),
);
/** A team this account may add people to (list_addable_teams). */
export type AddableTeam = {
  id: string;
  name: string;
  /** «ask»: somebody else confirms before the person is added. */
  mode: "direct" | "ask";
  /** Who confirms in «ask»; null is Admin. */
  confirmer: string | null;
  /** How a new person is stored; null when this account cannot. */
  create: "team" | "directory" | null;
  /** May send an invitation, a link or a QR without asking. */
  invite: boolean;
};

/** The database decides team by team; a failed read offers none. */
export function addableTeams(data: unknown): AddableTeam[] {
  const parsed = teamsSchema.safeParse(data);
  return (parsed.success ? parsed.data : []).map(({ areaKey, ...team }) => ({
    ...team,
    name: areaKey === "program" ? "Coordinación" : team.name,
  }));
}

/**
 * The teams whose people can be invited in one go: only where this account
 * invites without asking. Coordinación is invited one by one.
 */
export function inviteManyTeams(data: unknown): AddableTeam[] {
  const parsed = teamsSchema.safeParse(data);
  const program = new Set(
    (parsed.success ? parsed.data : [])
      .filter((t) => t.areaKey === "program")
      .map((t) => t.id),
  );
  return addableTeams(data).filter(
    (t) => t.mode === "direct" && t.invite && !program.has(t.id),
  );
}

export const addPeopleSchema = z.array(
  z.object({
    person: z.uuid().nullable(),
    user: z.uuid().nullable(),
    name: z.string(),
    inTeam: z.boolean(),
    account: z.boolean(),
    role: z.boolean(),
    self: z.boolean(),
    invited: z.boolean(),
    asked: z.boolean(),
  }),
);
type Someone = z.infer<typeof addPeopleSchema>[number];

/** One row of «Agregar persona»: who it is and what can be done with them. */
export type AddRow = {
  id: string;
  person: string | null;
  user: string | null;
  name: string;
  note: string;
  account: boolean;
  inTeam: boolean;
  /**
   * `join` gives an account its place as Integrante; `add` only puts the person
   * on the team list; `invite` sends the invitation; `ask` asks for them.
   */
  action?: "join" | "add" | "invite" | "ask";
};

export function addRows(
  team: Pick<AddableTeam, "mode" | "invite">,
  people: Someone[],
): AddRow[] {
  const state = (p: Someone): Pick<AddRow, "note" | "action"> => {
    if (p.role) return { note: "Ya está en el equipo" };
    if (p.asked) return { note: "Pedido pendiente" };
    if (p.invited) return { note: "Invitación pendiente" };
    const note = p.account
      ? "Tiene cuenta"
      : p.inTeam
        ? "En el equipo, sin cuenta"
        : "Sin cuenta";
    if (team.mode === "ask")
      return p.person && !p.self ? { note, action: "ask" } : { note };
    if (p.account && p.user) return { note, action: "join" };
    if (!p.inTeam) return p.person ? { note, action: "add" } : { note };
    // On the list, with an account that this one may not join: the invitation
    // offers it the team.
    if (team.invite) return { note, action: "invite" };
    return { note: p.account ? "Ya está en el equipo" : note };
  };
  return people
    .flatMap((p) => {
      const id = p.person ?? p.user;
      if (!id) return [];
      const { person, user, name, account, inTeam } = p;
      return [{ id, person, user, name, account, inTeam, ...state(p) }];
    })
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
}

export type AddPeople = {
  rows: AddRow[];
  roles: { id: string; name: string }[];
};

/** Who answers a request, in words. */
export const confirmerOf = (team: Pick<AddableTeam, "confirmer">) =>
  team.confirmer ?? "Admin";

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
