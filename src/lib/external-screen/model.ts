import { z } from "zod";

// What public.external_screen(text) returns, and the closed list of what leaves
// for an external screen (ProDeck). `z.object` drops any other field, so nothing
// the database adds later can get out by accident. The names are a contract
// with ProDeck: change them only with a new `version`.
const instant = z.iso
  .datetime({ offset: true })
  // Whole seconds in UTC, as in the contract: 2026-12-28T13:05:00Z.
  .transform((value) => `${new Date(value).toISOString().slice(0, 19)}Z`);

const meeting = z.object({
  id: z.uuid(),
  title: z.string(),
  startsAt: instant,
  timezone: z.string(),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      startsAt: instant,
      durationSeconds: z.number().int().nonnegative(),
      songs: z.array(
        z.object({ title: z.string(), artist: z.string().nullable() }),
      ),
    }),
  ),
});
const live = z.object({
  status: z.enum(["running", "interrupted", "finished"]),
  activeBlockId: z.uuid().nullable(),
  blockStartedAt: instant.nullable(),
  startedAt: instant,
});
const opened = z.object({
  found: z.literal(true),
  serverTime: instant,
  meeting: meeting.nullable(),
  live: live.nullable(),
});
export const externalScreen = z.union([
  z.object({ found: z.literal(false) }),
  opened,
]);

export const screenPayload = ({
  serverTime,
  meeting,
  live,
}: z.infer<typeof opened>) => ({ version: 1, serverTime, meeting, live });

/** screen_key_status: since when there is a key, for the settings screen. */
export const screenKeyStatus = z.object({ createdAt: z.string().nullable() });

// A key is 64 hex chars (two dashless uuids, hashed on save).
export const screenToken = z.string().regex(/^[0-9a-f]{64}$/);
const bearer = /^Bearer +([0-9a-f]{64})$/i;
/** The key of an «Authorization: Bearer …» header, or null. */
export const screenKey = (header: string | null) =>
  header?.trim().match(bearer)?.[1] ?? null;
