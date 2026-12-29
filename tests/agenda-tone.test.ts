import { expect, it } from "vitest";
import { activityTone, DEFAULT_TONES, toneNames } from "@/lib/activity-tone";

const tone = (team: string) => DEFAULT_TONES[team];

it("draws a break and free time in grey, with no team", () => {
  expect(activityTone({ name: "Café" })).toBeNull();
  expect(activityTone({ name: "Almuerzo" })).toBeNull();
  expect(activityTone({ name: "Tiempo libre", free: true })).toBeNull();
});

it("takes the colour of the team that does the activity", () => {
  expect(activityTone({ name: "Apertura", teams: ["Multimedia"] })).toBe(
    tone("multimedia"),
  );
  // Several teams: the one its type speaks of.
  expect(
    activityTone({
      name: "Adoración y Alabanza",
      teams: ["Programa", "Música"],
    }),
  ).toBe(tone("musica"));
});

it("without a team the type decides, and the rest is Programa's", () => {
  expect(activityTone({ name: "Adoración y Alabanza" })).toBe(tone("musica"));
  expect(activityTone({ name: "Prueba de sonido" })).toBe(tone("sonido"));
  expect(activityTone({ name: "Anuncios" })).toBe(tone("programa"));
});

it("finds a team by name whatever its accents and capitals", () => {
  const tones = toneNames([
    { id: "b", name: "Música" },
    { id: "a", name: "Audio" },
  ]);
  expect(activityTone({ name: "Bloque", teams: ["MUSICA"] }, tones)).toBe(1);
  // A church without a team called Programa: no colour is made up.
  expect(activityTone({ name: "Anuncios" }, tones)).toBeNull();
});
