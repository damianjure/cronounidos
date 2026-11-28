import { expect, it } from "vitest";
import {
  groupBlockSongs,
  lacksLeadColumn,
  responsibleNames,
  shortName,
} from "@/lib/live/songs";

const people = [
  { id: "p1", first_name: "Carla", last_name: "Díaz" },
  { id: "p2", first_name: "Tomás", last_name: "" },
];
it("shortens a name to first name and last initial", () => {
  expect(shortName("Carla", "Díaz")).toBe("Carla D.");
  expect(shortName("Tomás", "")).toBe("Tomás");
  expect(shortName(null, "X")).toBeNull();
});
it("groups songs per block in order, each with its lead voice", () => {
  const grouped = groupBlockSongs(
    [
      {
        block_id: "b",
        song_id: "s2",
        sort_order: 1,
        lead_person_id: null,
        songs: { title: "Aquí estoy" },
      },
      {
        block_id: "b",
        song_id: "s1",
        sort_order: 0,
        lead_person_id: "p1",
        songs: [{ title: "Grande es tu fidelidad" }],
      },
      {
        block_id: "c",
        song_id: "s3",
        sort_order: 0,
        lead_person_id: "p9",
        songs: null,
      },
    ],
    people,
  );
  expect(grouped.b.map((s) => [s.title, s.leadName, s.hasLead])).toEqual([
    ["Grande es tu fidelidad", "Carla D.", true],
    ["Aquí estoy", null, false],
  ]);
  // A lead the reader cannot see: assigned, but no name to show.
  expect(grouped.c[0]).toMatchObject({
    title: "Canción",
    leadName: null,
    hasLead: true,
  });
});
it("says nothing about voices when the column is not there yet", () => {
  const grouped = groupBlockSongs(
    [
      {
        block_id: "b",
        song_id: "s",
        sort_order: 0,
        songs: { title: "Tu paz" },
      },
    ],
    [],
    false,
  );
  expect(grouped.b[0].hasLead).toBeNull();
});
it("reads the rows again when the database lacks the lead column", () => {
  expect(lacksLeadColumn({ code: "42703" })).toBe(true);
  expect(
    lacksLeadColumn({
      message: "column block_songs.lead_person_id does not exist",
    }),
  ).toBe(true);
  expect(lacksLeadColumn({ code: "42501", message: "denied" })).toBe(false);
  expect(lacksLeadColumn(null)).toBe(false);
});
it("names who is in charge only by an explicit Responsable role", () => {
  expect(
    responsibleNames([
      { name: "Carla D.", role: "Responsable" },
      { name: "Tomás B.", role: "Guitarra" },
      { name: null, role: "Responsable" },
    ]),
  ).toEqual(["Carla D."]);
});
it("la fila conserva lo de siempre y suma una clave estable para la lista", () => {
  const grouped = groupBlockSongs(
    [
      {
        block_id: "b",
        song_id: "s1",
        sort_order: 0,
        lead_person_id: "p1",
        songs: { title: "Grande es tu fidelidad" },
      },
    ],
    people,
  );
  // Lo de hoy no cambia: la tarjeta del vivo sigue leyendo igual que antes.
  expect(grouped.b[0]).toMatchObject({
    songId: "s1",
    title: "Grande es tu fidelidad",
    leadName: "Carla D.",
    hasLead: true,
  });
  // Alabanza (S9) suma la clave de la lista, para que las canciones que vienen
  // de la lectura acotada (sin id de canción) usen la misma tarjeta.
  expect(grouped.b[0].key).toBe("s1");
});
