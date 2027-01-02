import { blockPresentation, searchText } from "@/lib/editor/presentation";
import { knownAs, teamTones } from "@/lib/team-tone";

/** Tone (0-7, tokens --team-N) by team name, as `toneKey` writes it. */
export type TeamToneNames = Record<string, number>;
/** `null`: no team takes it (free time, a break), drawn in grey. */
export type ActivityTone = number | null;

export const toneKey = (name: string) => searchText(knownAs(name));

/** The tones of a list of teams, to be read by name instead of by id. */
export function toneNames(teams: { id: string; name: string }[]) {
  const tones = teamTones(teams);
  return Object.fromEntries(
    teams.map((team) => [toneKey(team.name), tones.get(team.id) ?? 0]),
  ) as TeamToneNames;
}

/** What a screen without the church's teams at hand uses (demo, public page). */
export const DEFAULT_TONES = toneNames(
  [
    "Bienvenida",
    "Multimedia",
    "A&A",
    "Programa",
    "Recepción",
    "Sonido",
    "Sonido Stream",
    "Stream",
  ].map((name) => ({ id: name, name })),
);

const REST =
  /^(cafe|almuerzo|descanso|preparacion|break|libre|tiempo libre)(?!\p{L})/u;
/** A break or free time: a pause in the programme, no team's activity. */
export const isBreak = (name: string) => REST.test(searchText(name));

/**
 * The team an activity is drawn with. Its own team wins: among several, the one
 * its type speaks of (Alabanza is Música even with someone of Programa in it).
 * With nobody assigned the type decides, and the rest belongs to Programa.
 */
export function activityTone(
  activity: {
    name: string;
    free?: boolean;
    teams?: (string | null | undefined)[];
  },
  tones: TeamToneNames = DEFAULT_TONES,
): ActivityTone {
  if (activity.free || isBreak(activity.name)) return null;
  const kind = blockPresentation(activity.name).kind;
  const natural =
    kind === "music" ? "musica" : kind === "audio" ? "sonido" : "programa";
  const own = (activity.teams ?? []).flatMap((team) =>
    team ? [toneKey(team)] : [],
  );
  const key = own.includes(natural) ? natural : (own[0] ?? natural);
  return tones[key] ?? null;
}
