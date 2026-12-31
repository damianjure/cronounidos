import { shortDayLabel, shortDayLabelYear } from "@/lib/home-emphasis";

/** «Materiales» on a computer: what the list and the chosen meeting carry. */
export type DeskRow = {
  id: string;
  title: string;
  date: string;
  /** The line the phone shows under the name, without the state. */
  detail: string;
  state: string | null;
  setlist: boolean;
};

export type DeskSong = { id: string; title: string; key: string | null };
export type DeskLink = { label: string; url: string };
export type DeskActivity = {
  blockKey: string;
  name: string;
  /** Null for an activity that only carries slides. */
  state: "new" | "prepared" | null;
  songs: string[];
  notes: { id: string; title: string; missing: boolean }[];
  links: DeskLink[];
};

export type DeskMaterials = {
  setlist:
    | "forbidden"
    | "failed"
    | {
        status: string;
        /** Null: Música has not shared it, which is not «no songs». */
        songs: DeskSong[] | null;
      };
  /** Null: this person cannot open Multimedia. */
  multimedia:
    null | "failed" | { activities: DeskActivity[]; missing: string[] };
};

const HALF_YEAR = 180 * 86_400_000;

/** The list's date: the year only where the day alone could mislead. */
export function deskDay(date: string, today: string) {
  return Math.abs(Date.parse(date) - Date.parse(today)) <= HALF_YEAR
    ? shortDayLabel(date)
    : shortDayLabelYear(date, today.slice(0, 4));
}

/** The meeting in the address if it is listed; else the next one, else the last. */
export function chosenMeeting(
  asked: string | null,
  upcoming: { id: string }[],
  past: { id: string }[],
): string | null {
  const listed = [...upcoming, ...past];
  return listed.find((m) => m.id === asked)?.id ?? listed[0]?.id ?? null;
}

/** Only an image this app stores itself is drawn: its address is already ours. */
export function previewPath(id: string, storagePath: unknown): string | null {
  return typeof storagePath === "string" &&
    /\.(png|jpe?g|webp)$/i.test(storagePath)
    ? `/recursos/${id}`
    : null;
}
