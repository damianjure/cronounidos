import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  invitationAccess,
  invitationData,
  invitationRole,
} from "@/lib/invitation-roles";

const html = readFileSync("supabase/templates/invite.html", "utf8");

describe("invitationRole", () => {
  it.each([
    ["member", "Integrante"],
    ["leader", "Responsable de Música"],
    ["editor", "Editor de programas"],
    ["planner", "Coordinador de reunión"],
    ["admin", "Admin"],
  ])("%s is called %s", (role, label) =>
    expect(invitationRole(role, "Música").label).toBe(label),
  );
  it("a leader without a team still reads well", () => {
    expect(invitationRole("leader").label).toBe("Responsable de equipo");
  });
  it("every role lists what it can do, never more than the template shows", () => {
    for (const role of ["member", "leader", "editor", "planner", "admin"]) {
      const c = invitationRole(role);
      expect(c.perms.length).toBeGreaterThan(0);
      expect(c.perms.length).toBeLessThanOrEqual(3);
    }
  });
  it("the base roles say what they cannot do", () => {
    expect(invitationRole("member").limits).toMatch(/No podés/);
    expect(invitationRole("editor").limits).toMatch(/permisos/);
  });
  it("an unknown role falls back to the base one, never to a bigger one", () => {
    expect(invitationRole("root").label).toBe("Integrante");
  });
});

describe("invitationData", () => {
  it("carries who invites, the organization, the role and its permissions", () => {
    const d = invitationData({
      displayName: "Ana Pérez",
      inviter: "Damián",
      org: "Unidos",
      role: "editor",
    });
    expect(d).toMatchObject({
      display_name: "Ana Pérez",
      invited_by: "Damián",
      org_name: "Unidos",
      role_label: "Editor de programas",
    });
    expect(d.perm_1).toBeDefined();
  });
  it("leaves out what is unknown instead of printing «undefined» or «null»", () => {
    const d = invitationData({ displayName: "Ana", role: "member" });
    expect(d).not.toHaveProperty("invited_by");
    expect(d).not.toHaveProperty("org_name");
    expect(JSON.stringify(d)).not.toMatch(/undefined|null/);
  });
  it("drops markup characters typed into a name so they cannot reach the email", () => {
    const d = invitationData({
      displayName: 'Ana <script>alert("x")</script>',
      inviter: "<b>Damián</b>",
      org: "A&B",
      role: "leader",
      team: "Mú<sica>",
    });
    for (const v of Object.values(d)) expect(v).not.toMatch(/[<>&"`]/);
    expect(d.role_label).toBe("Responsable de Música");
  });
  it("trims overly long values", () => {
    expect(
      invitationData({ displayName: "x".repeat(500), role: "member" })
        .display_name.length,
    ).toBe(100);
  });
});

describe("invite.html", () => {
  it("is Spanish, has exactly one button and the single-use link through our page", () => {
    expect(html).toContain('lang="es"');
    expect(html.match(/Aceptar invitación<\/a>/g)).toHaveLength(1);
    expect(html).toContain(
      "{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=invite",
    );
  });
  it("offers the presentation, which sends the person back to the mail", () => {
    expect(html).toMatch(
      /href="https:\/\/unidos\.digital\/crono\/conoce\?correo"[^>]*>Conocé Crono US</,
    );
  });
  it("reads every value the app sends", () => {
    for (const key of [
      "invited_by",
      "display_name",
      "org_name",
      "role_label",
      "role_summary",
      "role_limits",
      "perm_1",
      "perm_2",
      "perm_3",
    ])
      expect(html).toContain(`.Data.${key}`);
  });
  it("every value the template reads is one the app actually sends", () => {
    // The roles list different numbers of permissions; the template guards each.
    const sent = new Set(
      ["member", "leader", "editor", "planner", "admin"].flatMap((role) =>
        Object.keys(
          invitationData({
            displayName: "A",
            inviter: "B",
            org: "C",
            role,
            team: "D",
          }),
        ),
      ),
    );
    for (const m of html.matchAll(/\.Data\.([a-z_0-9]+)/g))
      expect(sent.has(m[1]), m[1]).toBe(true);
  });
  it("says both ways in, the validity and what to do if it was not expected", () => {
    expect(html).toContain("Continuar con Google");
    // The link lasts otp_expiry, not the 30 days of the invitation. A new one
    // comes from «Recuperar»: Supabase drops the password an invited person
    // chooses in «Crear cuenta» (31/12/2026, tried on Supabase Auth 2.186).
    expect(html).toContain(
      "Tu invitación vale 30 días. Si el enlace ya venció",
    );
    expect(html).toContain('href="https://unidos.digital/crono/recuperar"');
    expect(html).not.toContain("/registro");
    expect(html).toContain("Si no esperabas esta invitación");
    expect(html).toContain("{{ .Email }}");
  });
  it("never carries a password or a code, and loads only the logo from outside", () => {
    expect(html).not.toMatch(/\{\{\s*\.Token\s*\}\}/);
    expect(html).not.toMatch(/contraseña temporal/i);
    expect(html).not.toMatch(/<script|url\(|@import|<link/i);
    // The logo is the only image (owner, 30/12/2026).
    const images = html.match(/<img[^>]*>/g);
    expect(images).toHaveLength(1);
    expect(images![0]).toMatch(/src="https:\/\/[^"?]+\/icons\/mail-logo\.png"/);
  });
  it("has a preview line, a visible fallback address and no layout that needs CSS classes", () => {
    expect(html).toContain("display:none");
    expect(html).toContain("copiá esta dirección");
    expect(html).not.toMatch(/class="/);
  });
});

it("no role says «todo lo anterior»: the mail shows one role, alone", () => {
  for (const role of ["member", "leader", "editor", "planner", "admin"])
    expect(
      JSON.stringify(invitationData({ displayName: "A", role })),
    ).not.toMatch(/lo anterior/i);
});

describe("invitationAccess", () => {
  const names = { a: "Música", b: "Sonido" };
  it("names every team and the role in each, Responsable first", () => {
    const access = invitationAccess(
      null,
      [
        { team: "a", level: "collaborator" },
        { team: "b", level: "responsible" },
      ],
      names,
    );
    expect(access).toEqual({
      role: "leader",
      label: "Responsable de Sonido e Integrante de Música",
    });
    expect(invitationData({ displayName: "Ana", ...access }).role_label).toBe(
      access.label,
    );
  });
  it("says Admin for Administración and plain Integrante without teams", () => {
    expect(invitationAccess("admin", [], names).role).toBe("admin");
    expect(invitationAccess(null, [], names)).toEqual({ role: "member" });
  });
  it("names Pastor, alone or with teams", () => {
    expect(invitationAccess("consulta", [], names).label).toBe("Pastor");
    expect(
      invitationAccess(
        "consulta",
        [{ team: "b", level: "responsible" }],
        names,
      ),
    ).toEqual({ role: "leader", label: "Pastor y Responsable de Sonido" });
  });
  it("keeps the role when the team name could not be read", () => {
    expect(
      invitationAccess(null, [{ team: "b", level: "responsible" }], {}),
    ).toEqual({ role: "leader", label: "Responsable de un equipo" });
  });
});
