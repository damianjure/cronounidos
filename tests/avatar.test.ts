import { describe, expect, it } from "vitest";
import {
  avatarPath,
  googlePictureUrl,
  initials,
  sniffImage,
} from "@/lib/avatar";

const bytes = (...n: number[]) => new Uint8Array(n);
const webp = new Uint8Array([
  ...[..."RIFF"].map((c) => c.charCodeAt(0)),
  0,
  0,
  0,
  0,
  ...[..."WEBP"].map((c) => c.charCodeAt(0)),
]);

describe("sniffImage trusts the bytes, not the declared type", () => {
  it("recognises JPEG, PNG and WebP", () => {
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(
      sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    ).toBe("image/png");
    expect(sniffImage(webp)).toBe("image/webp");
  });
  it.each([
    ["GIF", bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61)],
    ["SVG text", new TextEncoder().encode("<svg onload=alert(1)>")],
    ["HTML", new TextEncoder().encode("<html>")],
    ["empty", bytes()],
  ])("rejects %s", (_n, data) => expect(sniffImage(data)).toBeNull());
});

describe("googlePictureUrl", () => {
  const google = (avatar: unknown) => ({
    app_metadata: { provider: "google" },
    user_metadata: { avatar_url: avatar },
  });
  it("accepts Google's image host and asks for a sharper size", () => {
    expect(
      googlePictureUrl(google("https://lh3.googleusercontent.com/a/abc=s96-c")),
    ).toBe("https://lh3.googleusercontent.com/a/abc=s256-c");
  });
  it("falls back to `picture`", () => {
    expect(
      googlePictureUrl({
        app_metadata: { provider: "google" },
        user_metadata: { picture: "https://lh3.googleusercontent.com/a/x" },
      }),
    ).toContain("lh3.googleusercontent.com");
  });
  it("an email account is never fetched, whatever it put in its metadata", () => {
    expect(
      googlePictureUrl({
        app_metadata: { provider: "email" },
        user_metadata: { avatar_url: "https://lh3.googleusercontent.com/a/x" },
      }),
    ).toBeNull();
  });
  it.each([
    "http://lh3.googleusercontent.com/a/x",
    "https://evil.example/a/x",
    "https://lh3.googleusercontent.com.evil.example/a/x",
    "https://user:pw@lh3.googleusercontent.com/a/x",
    "https://lh3.googleusercontent.com:8443/a/x",
    "http://169.254.169.254/latest/meta-data",
    "not a url",
  ])("rejects %s even for a Google account", (url) =>
    expect(googlePictureUrl(google(url))).toBeNull(),
  );
  it("no picture, no fetch", () => {
    expect(googlePictureUrl(google(undefined))).toBeNull();
    expect(googlePictureUrl({})).toBeNull();
  });
});

it("path is the owner's folder plus a fixed name", () => {
  expect(avatarPath("u1", "image/jpeg")).toBe("u1/avatar.jpg");
  expect(avatarPath("u1", "image/webp")).toBe("u1/avatar.webp");
});

it.each([
  ["", "", "Carla Domínguez (vos)", "CD"],
  ["Ana", "Pérez", "", "AP"],
  ["", "", "Beto Gómez", "BG"],
  ["", "", "Ana María Pérez", "AP"],
  ["", "", "Beto", "B"],
  ["", "", "", ""],
])("initials %s %s %s", (f, l, fb, out) =>
  expect(initials(f, l, fb)).toBe(out),
);
