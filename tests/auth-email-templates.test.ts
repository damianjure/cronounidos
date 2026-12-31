import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

// Account emails sent by Supabase Auth. They follow the approved email design
// (DESIGN.md › Correos): table layout, coloured cells with bgcolor and
// the ink band, button and links of every other mail.
const read = (name: string) =>
  readFileSync(`supabase/templates/${name}.html`, "utf8");

const templates = {
  confirmation: {
    html: read("confirmation"),
    link: "{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=signup",
    button: "Confirmar correo",
  },
  recovery: {
    html: read("recovery"),
    link: "{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery",
    button: "Elegir contraseña",
  },
  password_changed_notification: {
    html: read("password_changed_notification"),
    link: null,
    button: null,
  },
  invite: {
    html: read("invite"),
    link: "{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=invite",
    button: "Aceptar invitación",
  },
} as const;

it("the logo file is sharp at four times its size and sits on the ink of the band", async () => {
  const { data, info } = await sharp("public/icons/mail-logo.png")
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([416, 112]);
  // Gmail for Android inverts pictures drawn up to 64 px wide in dark mode.
  expect(info.width / 4).toBeGreaterThan(64);
  expect(data.subarray(0, 3).toString("hex")).toBe("1b1b1f");
});

describe.each(Object.entries(templates))("%s.html", (_name, t) => {
  it("is Spanish, has a preview line and dark-mode hints", () => {
    expect(t.html).toContain('lang="es"');
    expect(t.html).toContain("display:none");
    expect(t.html).toContain('name="color-scheme"');
  });

  it("lays out with tables and paints colours on cells, never on divs", () => {
    expect(t.html).toContain('role="presentation"');
    expect(t.html).toMatch(/<td[^>]*bgcolor="#/);
    expect(t.html).not.toMatch(/display:\s*flex/);
    expect(t.html).not.toMatch(/<div[^>]*background/);
  });

  it("uses the ink band", () => {
    expect(t.html).toMatch(/<td[^>]*bgcolor="#1b1b1f"[^>]*>\s*<table/);
  });

  it("loads only the logo, which says the name, and needs no CSS classes", () => {
    expect(t.html).not.toMatch(/<script|url\(|@import|<link|<svg/i);
    // With images blocked, the alt says «Crono US»; the text never repeats it.
    expect(t.html.match(/<img[^>]*>/g)).toEqual([
      '<img src="https://unidos.digital/crono/icons/mail-logo.png" width="104" height="28" alt="Crono US" style="display:block;border:0;">',
    ]);
    expect(t.html).not.toMatch(/>Crono US( ·|<\/strong>)/);
    expect(t.html).not.toMatch(/class="/);
  });

  it("keeps its single-use link and shows it in full as a fallback", () => {
    if (!t.link || !t.button) return;
    expect(t.html.match(new RegExp(`${t.button}</a>`, "g"))).toHaveLength(1);
    expect(t.html.split(t.link).length - 1).toBe(2);
    expect(t.html).toContain("copiá esta dirección");
  });

  it("outlines the main button, or it is lost on the dark card", () => {
    for (const [a] of t.html.matchAll(/<a [^>]*text-decoration:none[^>]*>/g))
      expect(a).toContain("border:2px solid #4c4c54;");
  });

  it("names Admin, never «un líder»", () => {
    expect(t.html).not.toMatch(/líder/i);
  });

  it("underlines every text link so it reads as an action", () => {
    for (const m of t.html.matchAll(/<a [^>]*>/g)) {
      const isButton = m[0].includes("text-decoration:none");
      if (!isButton) expect(m[0]).toContain("text-decoration:underline");
    }
  });
});

describe("password_changed_notification.html", () => {
  it("names the account and says what to do if it was not the person", () => {
    const { html } = templates.password_changed_notification;
    expect(html).toContain("{{ .Email }}");
    expect(html).toContain("¿No fuiste vos?");
    expect(html).toContain("Olvidé mi contraseña");
    expect(html).toContain("avisale a Admin");
    // The same box as every other mail.
    expect(html).toMatch(
      /<td bgcolor="#f1f1f3"[^>]*>\s*<strong[^>]*>¿No fuiste/,
    );
  });
});

describe("recovery.html", () => {
  it("says how long the link lasts, matching auth.email.otp_expiry", () => {
    const config = readFileSync("supabase/config.toml", "utf8");
    expect(config).toMatch(/otp_expiry = 3600/);
    expect(templates.recovery.html).toContain("1 hora");
  });
});
