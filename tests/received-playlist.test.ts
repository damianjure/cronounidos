import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { receivedPlaylist, repertoireView } from "@/lib/music/repertoire";

const PL = "https://open.spotify.com/playlist/1234567890123456789012";
const item = {
  songId: "11111111-1111-4111-8111-111111111111",
  title: "T",
  blockKey: "22222222-2222-4222-8222-222222222222",
  position: 0,
  key: "G",
};

it("shows the saved playlist to Multimedia, Sonido and Stream", () => {
  for (const view of [
    { scope: "multimedia", playlist: PL, inPreparation: false, items: [] },
    { scope: "sound", playlist: PL, items: [] },
    { scope: "sound_stream", playlist: PL, items: [] },
  ])
    expect(receivedPlaylist(repertoireView.parse(view))).toBe(PL);
});

it("shows the shared copy's playlist to the other teams", () => {
  const view = repertoireView.parse({
    scope: "shared",
    shared: { version: 1, sharedAt: "x", playlist: PL, items: [item] },
  });
  expect(receivedPlaylist(view)).toBe(PL);
});

it("has nothing to show without a playlist", () => {
  expect(
    receivedPlaylist(
      repertoireView.parse({
        scope: "multimedia",
        inPreparation: true,
        items: [],
      }),
    ),
  ).toBeNull();
  expect(
    receivedPlaylist(repertoireView.parse({ scope: "shared", shared: null })),
  ).toBeNull();
});

it("renders the link in the read-only repertoire screen", () => {
  const page = readFileSync(
    "src/app/(interno)/repertorio/[id]/page.tsx",
    "utf8",
  );
  expect(page).toContain("receivedPlaylist(data)");
  expect(page).toContain("Abrir la playlist");
});
