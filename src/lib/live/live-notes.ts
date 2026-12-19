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
