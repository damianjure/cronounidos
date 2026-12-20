import type { LiveSnapshot } from "@/lib/live/model";

export type LiveNote = { key: string; label: string; text: string };

/** The indications this reader received for one activity: the general one, the
 *  ones of their team and those of the parts still to finish. The server
 *  already left out what they may not see. */
export function liveNotes(
  block: Pick<
    LiveSnapshot["blocks"][number],
    "liveNote" | "areaIndications" | "parts"
  >,
): LiveNote[] {
  const general = block.liveNote?.trim();
  return [
    ...(general ? [{ key: "general", label: "General", text: general }] : []),
    ...block.areaIndications.map((note, i) => ({
      key: `area-${i}`,
      label: note.team,
      text: note.body,
    })),
    ...block.parts
      .filter((part) => part.status !== "finished")
      .flatMap((part) =>
        [part.note, ...Object.values(part.areaNotes)]
          .filter((text): text is string => Boolean(text?.trim()))
          .map((text, i) => ({
            key: `${part.id}-${i}`,
            label: part.title,
            text,
          })),
      ),
  ];
}

export type TeamNotes = {
  team: string;
  notes: { key: string; part: string | null; text: string }[];
};

/** The same indications for who receives every team's: what is for everybody
 *  apart from what is for one team, gathered under its name. */
export function notesByTeam(
  block: Parameters<typeof liveNotes>[0],
  teamNames: Record<string, string>,
): { shared: LiveNote[]; teams: TeamNotes[] } {
  const teams = new Map<string, TeamNotes["notes"]>();
  const add = (team: string, part: string | null, text: string) => {
    if (!text.trim()) return;
    const notes = teams.get(team) ?? [];
    notes.push({ key: `${team}-${notes.length}`, part, text });
    teams.set(team, notes);
  };
  for (const note of block.areaIndications) add(note.team, null, note.body);
  const pending = block.parts.filter((part) => part.status !== "finished");
  for (const part of pending)
    for (const [id, text] of Object.entries(part.areaNotes))
      add(teamNames[id] ?? "Otro equipo", part.title, text);
  return {
    shared: liveNotes({
      liveNote: block.liveNote,
      areaIndications: [],
      parts: pending.map((part) => ({ ...part, areaNotes: {} })),
    }),
    teams: [...teams]
      .map(([team, notes]) => ({ team, notes }))
      .sort((a, b) => a.team.localeCompare(b.team, "es")),
  };
}
