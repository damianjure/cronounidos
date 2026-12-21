import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Account emails sent by Supabase Auth. They follow the approved email design
// (DESIGN.md › Correos): table layout, coloured cells with bgcolor, a graphite
// band for account and security, plum only on the primary button and links.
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

describe.each(Object.entries(templates))("%s.html", (name, t) => {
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

  it("uses the graphite band for account emails, plum for the invitation", () => {
    const band = name === "invite" ? "#71435e" : "#24232b";
    expect(t.html).toMatch(
      new RegExp(`<td[^>]*bgcolor="${band}"[^>]*>\\s*<table`),
    );
  });

  it("loads nothing from outside and needs no CSS classes", () => {
    expect(t.html).not.toMatch(/<img|<script|url\(|@import|<link|<svg/i);
    expect(t.html).not.toMatch(/class="/);
  });

  it("keeps its single-use link and shows it in full as a fallback", () => {
    if (!t.link || !t.button) return;
    expect(t.html.match(new RegExp(`${t.button}</a>`, "g"))).toHaveLength(1);
    expect(t.html.split(t.link).length - 1).toBe(2);
    expect(t.html).toContain("copiá esta dirección");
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
  });
});

describe("recovery.html", () => {
  it("says how long the link lasts, matching auth.email.otp_expiry", () => {
    const config = readFileSync("supabase/config.toml", "utf8");
    expect(config).toMatch(/otp_expiry = 3600/);
    expect(templates.recovery.html).toContain("1 hora");
  });
});
