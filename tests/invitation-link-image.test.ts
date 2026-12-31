// @vitest-environment node
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { afterEach, expect, it, vi } from "vitest";
import { designTokens } from "@/lib/design-tokens";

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
it.each([
  "src/app/unirse/opengraph-image.png",
  // The presentation's, in the same family.
  "public/conoce/tarjeta.png",
])("%s has the chat's size, the eight faces and the logo", async (path) => {
  const { data, info } = await sharp(path)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1200, 630]);
  const tokens = readFileSync("src/app/tokens.css", "utf8");
  const seen = new Map<string, number>();
  for (let i = 0; i < data.length; i += info.channels) {
    const hex = data.subarray(i, i + 3).toString("hex");
    seen.set(hex, (seen.get(hex) ?? 0) + 1);
  }
  // Run scripts/tarjetas-enlace.mjs again when a team color or the logo changes.
  for (let tone = 0; tone < 8; tone++) {
    const dark = [
      ...tokens.matchAll(new RegExp(`--team-${tone}: #([\\da-f]{6});`, "g")),
    ].at(-1)![1];
    expect(seen.get(dark), dark).toBeGreaterThan(9_000);
  }
  expect(seen.get(designTokens.brandNextOnInk.slice(1))).toBeGreaterThan(50);
  expect(data.subarray(0, 3).toString("hex")).toBe(
    designTokens.emphasis.bg.slice(1),
  );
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
