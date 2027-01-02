import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

// Ficha 8: «Canciones» in Contenidos is a link only for who can open it.
vi.mock("server-only", () => ({}));
import { ContentsByMeeting } from "@/components/contents/by-meeting-view";
import { loadContentsByMeeting } from "@/lib/contents/load";

const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [NEXT, LATER, OLD] = [uid(1), uid(2), uid(3)];
const meeting = (id: string, date: string) => ({
  id,
  title: `Reunión ${date}`,
  date,
  status: "published",
  series_id: null,
});
const song = (n: number) => ({
  meeting_id: NEXT,
  title: "Reunión ficticia",
  meeting_date: "2027-01-03",
  published: true,
  song_id: uid(100 + n),
});
const rpc = vi.fn();

function client() {
  const from = (table: string) => {
    let past = false;
    const chain: Record<string, unknown> = new Proxy(
      {},
      {
        get: (_t, key) => {
          if (key === "then")
            return (ok: (v: unknown) => unknown) =>
              Promise.resolve({
                data:
                  table !== "meetings"
                    ? []
                    : past
                      ? [meeting(OLD, "2026-12-20")]
                      : [
                          meeting(NEXT, "2027-01-03"),
                          meeting(LATER, "2027-01-10"),
                        ],
                error: null,
              }).then(ok);
          return () => {
            if (key === "or") past = true;
            return chain;
          };
        },
      },
    );
    return chain;
  };
  return { from, rpc } as unknown as Parameters<
    typeof loadContentsByMeeting
  >[0];
}

/** Contenidos as drawn when the database answers `open` for the Setlists. */
async function draw(open: { data: unknown; error: unknown }) {
  rpc.mockImplementation(async (name: string) =>
    name === "repertoire_song_counts"
      ? open
      : { data: [1, 2, 3, 4, 5].map(song), error: null },
  );
  const { upcoming, past } = await loadContentsByMeeting(
    client(),
    uid(9),
    "2026-12-29",
    new Map(),
  );
  const html = renderToStaticMarkup(
    createElement(ContentsByMeeting, {
      upcoming,
      past,
      period: "proximas",
      onlyMissing: false,
    }),
  ).replaceAll("<!-- -->", "");
  const [, next, later] = html.split('<li class="panel enlaces-meeting">');
  return { next, later };
}
const row = (id: string) => ({ meeting_id: id, songs: 5, shared: false });
beforeEach(() => rpc.mockReset());

it("who can open the Setlist keeps the link", async () => {
  const { next } = await draw({ data: [row(NEXT)], error: null });
  expect(next).toContain(`href="/repertorio/${NEXT}"`);
  expect(next).toContain("tap-row-arrow");
  expect(next).toContain("Canciones (5)");
  expect(next).not.toContain("a cargo de A&amp;A");
});

it("who cannot sees how many there are and whose they are, with no way in", async () => {
  const { next, later } = await draw({ data: [], error: null });
  expect(next).toContain("Canciones: 5, a cargo de A&amp;A");
  expect(later).toContain("Canciones: 0, a cargo de A&amp;A");
  for (const card of [next, later]) {
    expect(card).not.toContain("/repertorio/");
    expect(card).not.toContain("tap-row-arrow");
  }
  // Said once.
  expect(next).not.toContain("Canciones (5)");
});

it("decides meeting by meeting, asking only for the ones it lists with a link", async () => {
  const { next, later } = await draw({ data: [row(LATER)], error: null });
  expect(next).not.toContain("/repertorio/");
  expect(later).toContain(`href="/repertorio/${LATER}"`);
  expect(rpc).toHaveBeenCalledWith("repertoire_song_counts", {
    p_meetings: [NEXT, LATER],
  });
});

it("when the access could not be read, the link stays and the page answers", async () => {
  const { next } = await draw({ data: null, error: { message: "x" } });
  expect(next).toContain(`href="/repertorio/${NEXT}"`);
});
