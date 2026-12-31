/** A meeting where a catalog item is used, with the activity that names it. */
export type UsePlace = {
  meetingId: string;
  title: string;
  date: string;
  activity: string;
};

/** Where each item is used, oldest first; a meeting counts once per activity. */
export function placesByItem(
  links: ({ block_id: string } & Record<string, string>)[],
  key: string,
  blocks: Map<string, { meetingId: string; name: string }>,
  meetings: { id: string; title: string; date: string }[],
): Map<string, UsePlace[]> {
  const meetingOf = new Map(meetings.map((m) => [m.id, m]));
  const found = new Map<string, Map<string, UsePlace>>();
  for (const link of links) {
    const block = blocks.get(link.block_id);
    const meeting = block && meetingOf.get(block.meetingId);
    if (!meeting) continue;
    const places = found.get(link[key]) ?? new Map<string, UsePlace>();
    places.set(`${meeting.id} ${block.name}`, {
      meetingId: meeting.id,
      title: meeting.title,
      date: meeting.date,
      activity: block.name,
    });
    found.set(link[key], places);
  }
  return new Map(
    [...found].map(([id, places]) => [
      id,
      [...places.values()].sort((a, b) => a.date.localeCompare(b.date)),
    ]),
  );
}
