// @vitest-environment node
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({ rpc: m.rpc }),
}));
import Image from "../src/app/reuniones/[id]/opengraph-image";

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
