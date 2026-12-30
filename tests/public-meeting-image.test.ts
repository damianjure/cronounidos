// @vitest-environment node
import sharp from "sharp";
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({ rpc: m.rpc }),
}));
import Image from "../src/app/reuniones/[id]/opengraph-image";
import { generateMetadata } from "../src/app/reuniones/[id]/page";

afterEach(() => vi.unstubAllEnvs());

// The image is drawn while it is sent: an error in the drawing only shows when
// its bytes are read, so the test reads them.
const id = "11111111-1111-4111-8111-111111111111";
const card = (status: string, title: string | null) => ({
  status,
  church: "Iglesia Demo",
  title,
  series: null,
  address: null,
  starts_at: "2027-01-17T13:00:00Z",
  timezone: "America/Argentina/Buenos_Aires",
  updated_at: "2027-01-14T21:30:00Z",
});
const draw = async (cards: unknown[]) => {
  m.rpc.mockImplementation(async (name: string) => ({
    data: name === "public_meeting_card" ? cards : [],
    error: null,
  }));
  const response = await Image({ params: Promise.resolve({ id }) });
  return new Uint8Array(await response.arrayBuffer());
};

it.each([
  ["published", [card("published", "Reunión de domingo")]],
  ["cancelled", [card("cancelled", "Un título muy largo ".repeat(8))]],
  ["finished, without a title", [card("finished", null)]],
  ["missing", []],
])("draws the chat image of a %s meeting", async (_, cards) => {
  const bytes = await draw(cards);
  expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  expect(bytes.length).toBeGreaterThan(5_000);
});

it.each([
  [
    "small, in the bottom right corner",
    card("published", "Reunión de domingo"),
  ],
  [
    "clear of a long title",
    card("published", "Un título muy largo ".repeat(8)),
  ],
])("carries the logo %s", async (_, meeting) => {
  const { data, info } = await sharp(Buffer.from(await draw([meeting])))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) =>
    data.readUIntBE((y * info.width + x) * info.channels, 3);
  const violet: [number, number][] = [];
  const rows = new Set<number>();
  for (let y = 0; y < info.height; y++)
    for (let x = 460; x < info.width; x++) {
      if (at(x, y) === 0xb59bff) violet.push([x, y]);
      if (at(x, y) === 0xffffff) rows.add(y);
    }
  expect(violet.length).toBeGreaterThan(50);
  for (const [x, y] of violet) {
    expect(x).toBeGreaterThan(info.width * 0.7);
    expect(y).toBeGreaterThan(info.height * 0.85);
  }
  // Empty lines between the text and the logo.
  const top = Math.min(...violet.map(([, y]) => y));
  for (let y = top - 16; y < top - 2; y++) expect(rows.has(y)).toBe(false);
});

it("anchors the image at the origin: Next already adds /crono", async () => {
  // With /crono here too, the published page announced /crono/crono/… and
  // WhatsApp got no image (28/12/2026).
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("APP_URL", "https://app.example.com/crono");
  await draw([card("published", "Reunión de domingo")]);
  const metadata = await generateMetadata({
    params: Promise.resolve({ id }),
  });
  expect(String(metadata.metadataBase)).toBe("https://app.example.com/");
});
