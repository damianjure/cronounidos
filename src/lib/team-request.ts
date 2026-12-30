export type TeamInvitationInfo = {
  orgId: string;
  offered: string[];
  member: string[];
  requested: string[];
  /** Teams that said no to the person's own request. */
  declined?: string[];
  /** Who answers each pending request, by first name; empty is Admin. */
  waiting?: Record<string, string[]> | null;
  teams: { id: string; name: string }[];
};

export type TeamChoiceRow = {
  id: string;
  name: string;
  state: "member" | "checked" | "unchecked" | "declined";
  offered: boolean;
  /** Where the request is: who has to answer it, or that the answer was no. */
  status?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function waitingFor(who?: string[]) {
  if (!who) return "Esperando respuesta";
  return `Esperando a ${who.length ? who.join(" o ") : "Admin"}`;
}

// What the person sees: the teams their inviter chose and the ones they already
// asked for come pre-checked; teams they already belong to are shown, not asked.
// A team that said no is never pre-checked: sending the form for another team
// must not ask this one again.
export function teamChoiceRows(info: TeamInvitationInfo): TeamChoiceRow[] {
  return info.teams.map((t) => {
    const offered = info.offered.includes(t.id);
    const row = { id: t.id, name: t.name, offered };
    if (info.member.includes(t.id)) return { ...row, state: "member" };
    if (info.requested.includes(t.id))
      return {
        ...row,
        state: "checked",
        status: waitingFor(info.waiting?.[t.id]),
      };
    if (info.declined?.includes(t.id))
      return { ...row, state: "declined", status: "No por ahora" };
    return { ...row, state: offered ? "checked" : "unchecked" };
  });
}

// Only well formed, unique ids reach the database; the rest is dropped.
export function teamIdsFromForm(form: FormData): string[] {
  const ids = form
    .getAll("team")
    .filter((v): v is string => typeof v === "string" && UUID.test(v));
  return [...new Set(ids)];
}

/** The optional note (at most 500 characters; the database refuses more). */
export const NOTE_MAX = 500;
export function noteFromForm(form: FormData): string | null {
  const v = form.get("note");
  const note = typeof v === "string" ? v.trim() : "";
  return note === "" ? null : note;
}
