import { z } from "zod";
import { calendarAssignment } from "@/lib/calendar/ics";
import type { Agenda } from "@/lib/agenda/model";
// Read-only offline copy (decision 3, 26/10/2026): "lo mío", the published
// program and the repertoire of the next meetings, kept 7 days. Everything is
// strict and allow-listed so private notes, other people's names, guests,
// announcements and file links can never be persisted by accident.
export const OFFLINE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const instant = z.iso.datetime({ offset: true });
const offlineBlock = z.strictObject({
  name: z.string().max(300),
  start: z.string().max(10),
  end: z.string().max(10).optional(),
  durationSeconds: z.number().int().nonnegative(),
  free: z.boolean(),
  songs: z.array(
    z.strictObject({
      title: z.string().max(300),
      artist: z.string().max(300).optional(),
    }),
  ),
});
const offlineMeeting = z.strictObject({
  id: z.uuid(),
  title: z.string().max(300),
  date: z.string().max(10),
  blocks: z.array(offlineBlock).max(200),
});
export const offlineSnapshot = z.strictObject({
  version: z.literal(1),
  userId: z.uuid(),
  syncedAt: instant,
  mine: z.array(calendarAssignment.strict()).max(100),
  meetings: z.array(offlineMeeting).max(10),
});
export type OfflineSnapshot = z.infer<typeof offlineSnapshot>;
export type OfflineMeeting = z.infer<typeof offlineMeeting>;
// Tolerates a few minutes of clock skew; a copy synced further in the future
// than that is treated as expired.
export const OFFLINE_SKEW_MS = 5 * 60 * 1000;
export function offlineExpired(syncedAt: string, now: number) {
  const synced = Date.parse(syncedAt);
  return (
    !Number.isFinite(synced) ||
    now < synced - OFFLINE_SKEW_MS ||
    now - synced >= OFFLINE_TTL_MS
  );
}
// Only the fields the copy keeps: a full `Agenda` fits too.
type AgendaItem = Agenda["blocks"][number]["sections"][number]["items"][number];
type ProjectableItem = Partial<AgendaItem> & Pick<AgendaItem, "title">;
type Block = Agenda["blocks"][number];
type ProjectableBlock = Partial<Omit<Block, "sections">> &
  Pick<Block, "name" | "start" | "durationSeconds"> & {
    sections: { title: string; items: ProjectableItem[] }[];
  };
type ProjectableAgenda = Partial<Omit<Agenda, "blocks">> &
  Pick<Agenda, "meetingId" | "title" | "date"> & {
    blocks: ProjectableBlock[];
  };
export function projectAgenda(agenda: ProjectableAgenda): OfflineMeeting {
  return {
    id: agenda.meetingId,
    title: agenda.title,
    date: agenda.date,
    blocks: agenda.blocks
      .filter((block) => !block.header)
      .map((block) => ({
        name: block.name,
        start: block.start,
        ...(block.end ? { end: block.end } : {}),
        durationSeconds: block.durationSeconds,
        free: !!block.free,
        songs: (
          block.sections.find((s) => s.title === "Canciones")?.items ?? []
        ).map((song) => ({
          title: song.title,
          ...(song.text ? { artist: song.text } : {}),
        })),
      })),
  };
}
