import { it, expect } from "vitest";
import {
  OFFLINE_TTL_MS,
  offlineSnapshot,
  offlineExpired,
  projectAgenda,
} from "@/lib/offline/model";
import type { Agenda } from "@/lib/agenda/model";

const agenda: Agenda = {
  meetingId: "10000000-0000-4000-8000-000000000001",
  title: "Reunión ficticia",
  date: "2029-10-07",
  status: "published",
  draft: false,
  hasDraft: false,
  canEdit: true,
  blocks: [
    {
      id: "b1",
      name: "Alabanza",
      start: "10:00",
      end: "10:20",
      durationSeconds: 1200,
      people: [{ id: "p1", name: "Ana Ficticia", role: "Líder" }],
      guests: [{ name: "Invitado Ficticio", role: "Testimonio" }],
      teams: [{ id: "t1", name: "Música", people: [] }],
      sections: [
        {
          title: "Notas",
          items: [
            { id: "notes", title: "x", text: "Nota privada nunca offline" },
          ],
        },
        {
          title: "Canciones",
          items: [
            {
              id: "s1",
              title: "Canción ficticia (G)",
              text: "Artista ficticio",
              links: [
                { label: "YouTube", href: "https://youtu.be/x" },
              ] as never,
            },
          ],
        },
        {
          title: "Anuncios",
          items: [{ id: "a", title: "Anuncio", text: "Texto" }],
        },
        {
          title: "Recursos",
          items: [{ id: "r", title: "Archivo", href: "/x" }],
        },
      ],
    },
    {
      id: "b2",
      name: "Libre",
      start: "10:20",
      end: "10:25",
      durationSeconds: 300,
      free: true,
      people: [],
      teams: [],
      sections: [],
    },
  ],
};

it("projects only name, times and songs: no notes, people, guests, links or resources", () => {
  const meeting = projectAgenda(agenda);
  expect(meeting).toEqual({
    id: agenda.meetingId,
    title: "Reunión ficticia",
    date: "2029-10-07",
    blocks: [
      {
        name: "Alabanza",
        start: "10:00",
        end: "10:20",
        durationSeconds: 1200,
        free: false,
        songs: [{ title: "Canción ficticia (G)", artist: "Artista ficticio" }],
      },
      {
        name: "Libre",
        start: "10:20",
        end: "10:25",
        durationSeconds: 300,
        free: true,
        songs: [],
      },
    ],
  });
  const json = JSON.stringify(meeting);
  for (const secret of [
    "Nota privada",
    "Ana Ficticia",
    "Invitado",
    "youtu",
    "Anuncio",
    "Archivo",
  ])
    expect(json).not.toContain(secret);
});

const snapshot = {
  version: 1,
  userId: "20000000-0000-4000-8000-000000000001",
  syncedAt: "2029-10-01T12:00:00.000Z",
  mine: [],
  meetings: [projectAgenda(agenda)],
};
it("schema is strict: unknown fields such as notes are rejected", () => {
  expect(offlineSnapshot.safeParse(snapshot).success).toBe(true);
  expect(offlineSnapshot.safeParse({ ...snapshot, notes: "x" }).success).toBe(
    false,
  );
  const withNotes = structuredClone(snapshot) as Record<string, unknown>;
  (withNotes.meetings as Record<string, unknown>[])[0].notes = "privada";
  expect(offlineSnapshot.safeParse(withNotes).success).toBe(false);
});
it("expires after exactly 7 days and treats a bad date as expired", () => {
  const synced = Date.parse(snapshot.syncedAt);
  expect(OFFLINE_TTL_MS).toBe(7 * 24 * 3600 * 1000);
  expect(offlineExpired(snapshot.syncedAt, synced + OFFLINE_TTL_MS - 1)).toBe(
    false,
  );
  expect(offlineExpired(snapshot.syncedAt, synced + OFFLINE_TTL_MS)).toBe(true);
  expect(offlineExpired("nope", synced)).toBe(true);
  // A clock set back a few minutes must not destroy the copy; far back does.
  expect(offlineExpired(snapshot.syncedAt, synced - 4 * 60 * 1000)).toBe(false);
  expect(offlineExpired(snapshot.syncedAt, synced - 6 * 60 * 1000)).toBe(true);
});
