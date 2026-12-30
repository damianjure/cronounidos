// @vitest-environment node
import sharp from "sharp";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: vi.fn() }));
vi.mock("../src/app/unirse/actions", () => ({
  dismissLink: vi.fn(),
  joinAsPerson: vi.fn(),
  joinTeam: vi.fn(),
  rememberLink: vi.fn(),
}));

afterEach(() => vi.unstubAllEnvs());

// What a chat shows under an invitation link (owner, 30/12/2026).
it("draws the chat image of an invitation", async () => {
  const { default: Image } = await import("../src/app/unirse/opengraph-image");
  // An error in the drawing only shows when its bytes are read.
  const bytes = new Uint8Array(await Image().arrayBuffer());
  expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  expect(bytes.length).toBeGreaterThan(5_000);
});

it("draws the logo on ink, with its violet bar, and no tile behind", async () => {
  const { default: Image } = await import("../src/app/unirse/opengraph-image");
  const { data, info } = await sharp(Buffer.from(await Image().arrayBuffer()))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const columns = { white: new Set<number>(), violet: new Set<number>() };
  for (let i = 0; i < data.length; i += info.channels) {
    const hex = data.subarray(i, i + 3).toString("hex");
    const x = (i / info.channels) % info.width;
    if (hex === "ffffff") columns.white.add(x);
    if (hex === "b59bff") columns.violet.add(x);
  }
  // The violet bar sits in the symbol, left of the name.
  expect(columns.violet.size).toBeGreaterThan(40);
  expect(Math.max(...columns.violet)).toBeLessThan(info.width / 3);
  // Symbol and name centred together, with room at both sides.
  const left = Math.min(...columns.white);
  const right = info.width - Math.max(...columns.white);
  expect(left).toBeGreaterThan(80);
  expect(Math.abs(left - right)).toBeLessThan(6);
});

it("says it is an invitation, without the person, the team or the link", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("APP_URL", "https://app.example.com/crono");
  const { metadata } = await import("../src/app/unirse/page");
  // Next adds /crono to the image on its own.
  expect("metadataBase" in metadata && String(metadata.metadataBase)).toBe(
    "https://app.example.com/",
  );
  expect(metadata.title).toBe("Unirme a un equipo");
  // The link is the key: no other site may receive it.
  expect(metadata.referrer).toBe("no-referrer");
  expect(metadata.openGraph).toEqual({
    title: "Te invitaron a un equipo en Crono US",
    description: "Abrí el enlace para ingresar o crear tu cuenta.",
    siteName: "Crono US",
    locale: "es_AR",
    type: "website",
  });
});
