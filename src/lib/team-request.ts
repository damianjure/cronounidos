export type TeamInvitationInfo = {
  orgId: string;
  offered: string[];
  member: string[];
  requested: string[];
  teams: { id: string; name: string }[];
};

export type TeamChoiceRow = {
  id: string;
  name: string;
  state: "member" | "checked" | "unchecked";
  offered: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// What the person sees: the teams their inviter chose and the ones they already
// asked for come pre-checked; teams they already belong to are shown, not asked.
export function teamChoiceRows(info: TeamInvitationInfo): TeamChoiceRow[] {
  return info.teams.map((t) => {
    const offered = info.offered.includes(t.id);
    const state = info.member.includes(t.id)
      ? "member"
      : offered || info.requested.includes(t.id)
        ? "checked"
        : "unchecked";
    return { id: t.id, name: t.name, state, offered };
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
