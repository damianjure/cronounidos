import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
vi.mock("server-only", () => ({}));
import { validateNewPassword } from "@/lib/password-policy";
import { pwnedCount } from "@/lib/password-breach";

const ok = (password: string, extra = {}) =>
  validateNewPassword({ password, confirm: password, ...extra });

describe("validateNewPassword", () => {
  it("accepts a long phrase with spaces, accents and no symbols", () => {
    expect(ok("el camino más largo hacia la casa de mi abuela")).toBeNull();
  });
  it("accepts any characters, emoji included, and counts characters not bytes", () => {
    expect(ok("🌻🌻🌻 mi jardín de girasoles 🌻🌻🌻")).toBeNull();
    expect(ok("ñandú-azul-cielo")).toBeNull();
  });
  it("does not ask for capitals, digits or symbols", () => {
    expect(ok("solo minusculas y espacios largos")).toBeNull();
  });
  it.each([
    ["short", "corta123"],
    ["nine", "123456789"],
    ["too long", "a1".repeat(65)],
  ])("rejects %s by length", (_n, password) =>
    expect(ok(password)).toEqual({ field: "password", issue: "length" }),
  );
  it("exactly 10 and 128 characters are accepted", () => {
    expect(ok("mi-casa-azu")).toBeNull();
    expect(ok("a-b-c-d-e-".repeat(12) + "frase-12")).toBeNull();
  });
  it("flags a repetition that does not match", () => {
    expect(
      validateNewPassword({
        password: "una-frase-larga-y-propia",
        confirm: "una-frase-larga-y-propiA",
      }),
    ).toEqual({ field: "passwordConfirm", issue: "mismatch" });
  });
  it.each([
    "Password2026!",
    "contraseña123",
    "Contraseña2026",
    "qwertyuiop",
    "1234567890",
    "0000000000",
    "aaaaaaaaaaaa",
    "abababababab",
    "Admin12345678",
    "Bienvenido2026",
    "Jesus20261",
  ])("rejects the common password %s", (password) =>
    expect(ok(password)).toEqual({ field: "password", issue: "common" }),
  );
  it("does not reject a phrase that merely contains a common word", () => {
    expect(ok("la contraseña de mi abuela es un secreto")).toBeNull();
    expect(ok("mi password favorito es otro distinto")).toBeNull();
  });
  it("rejects a password that is mostly the person's name or email, ignoring case and accents", () => {
    const ctx = { email: "maria.gomez@example.invalid", name: "María Gómez" };
    for (const password of ["MariaGomez-1980", "gomez-1980", "maria.gomez2026"])
      expect(ok(password, ctx)).toEqual({
        field: "password",
        issue: "context",
      });
  });
  it("accepts a long phrase that merely contains a name", () => {
    const ctx = { email: "juana.perez@example.invalid", name: "Juana Pérez" };
    expect(ok("la casa de Juana queda cerca del río grande", ctx)).toBeNull();
    expect(ok("mi cronograma de los domingos por la mañana")).toBeNull();
    expect(ok("los Estados Unidos de la costa este ya no existen")).toBeNull();
  });
  it("ignores very short name parts so a name like «Li» does not block everything", () => {
    expect(ok("una-frase-larga-y-propia", { name: "Li Wu" })).toBeNull();
  });
});

describe("pwnedCount", () => {
  const sha = (p: string) =>
    createHash("sha1").update(p).digest("hex").toUpperCase();
  const reply = (body: string, ok = true) =>
    vi.fn(async () => new Response(body, { status: ok ? 200 : 503 }));

  it("sends only the first five characters of the hash, and asks for padding", async () => {
    const f = reply("");
    await pwnedCount("una-frase-larga-y-propia", f as unknown as typeof fetch);
    const hash = sha("una-frase-larga-y-propia");
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`,
    );
    expect(url).not.toContain(hash.slice(5));
    expect(url).not.toContain("una-frase");
    expect(init.headers).toEqual({ "Add-Padding": "true" });
    expect(init.redirect).toBe("error");
    expect(init.cache).toBe("no-store");
  });
  it("returns the count when the suffix is listed", async () => {
    const hash = sha("password");
    const body = `0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n${hash.slice(5)}:9545824\r\n`;
    expect(
      await pwnedCount("password", reply(body) as unknown as typeof fetch),
    ).toBe(9545824);
  });
  it("returns 0 when it is not listed or only appears as padding", async () => {
    const hash = sha("una-frase-larga-y-propia");
    const body = `${hash.slice(5)}:0\r\nFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:3`;
    expect(
      await pwnedCount(
        "una-frase-larga-y-propia",
        reply(body) as unknown as typeof fetch,
      ),
    ).toBe(0);
  });
  it.each([
    ["an HTTP error", reply("busy", false)],
    ["a network failure", vi.fn(async () => Promise.reject(new Error("down")))],
  ])(
    "returns null on %s, so the caller can let the password through",
    async (_n, f) => {
      expect(
        await pwnedCount("cualquier-clave-larga", f as unknown as typeof fetch),
      ).toBeNull();
    },
  );
});
