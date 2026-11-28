import { describe, expect, it } from "vitest";
import {
  accessSummary,
  levelLabel,
  levelChoiceLabel,
  areaLevels,
  selectableLevels,
  saveAccessInput,
  specialRoleLabel,
  specialRoles,
  assignableSpecialRoles,
} from "@/lib/area-roles";

const team = (id: string, name: string) => ({ id, name });
const teams = [team("m", "Música"), team("s", "Sonido")];

describe("accessSummary", () => {
  it("a plain member only sees the published program", () => {
    expect(
      accessSummary([{ permission: "read_agenda", team_id: null }], teams),
    ).toEqual({
      view: ["Programa publicado"],
      publish: false,
      conduct: false,
      until: "Sin vencimiento",
    });
  });
  it("Admin can see everything, publish and conduct", () => {
    const s = accessSummary(
      [{ permission: "administer", team_id: null }],
      teams,
    );
    expect(s).toMatchObject({ publish: true, conduct: true });
    expect(s.view).toContain("Todos los equipos");
  });
  it("plan alone drafts but does not publish; publish needs plan too", () => {
    const only = (...permissions: string[]) =>
      accessSummary(
        permissions.map((permission) => ({ permission, team_id: null })),
        teams,
      ).publish;
    expect(only("plan")).toBe(false);
    expect(only("publish")).toBe(false);
    expect(only("plan", "publish")).toBe(true);
  });
  it("Producción publishes and conducts via plan/publish/operate_live", () => {
    const s = accessSummary(
      [
        { permission: "plan", team_id: null },
        { permission: "publish", team_id: null },
        { permission: "operate_live", team_id: null },
        { permission: "read_content", team_id: null },
      ],
      teams,
    );
    expect(s).toMatchObject({ publish: true, conduct: true });
  });
  it("a Responsable sees only their area and neither publishes nor conducts", () => {
    const s = accessSummary(
      [
        { permission: "read_content", team_id: "m" },
        { permission: "assign", team_id: "m" },
      ],
      teams,
    );
    expect(s.view).toEqual(["Programa publicado", "Contenido de Música"]);
    expect(s).toMatchObject({ publish: false, conduct: false });
  });
});

describe("selectable levels", () => {
  it("offers Responsable and Integrante, never the retired Observa", () => {
    expect(selectableLevels()).toEqual(["responsible", "collaborator"]);
    expect(selectableLevels()).toEqual(["responsible", "collaborator"]);
  });
  it("refuses the retired Observa (viewer) when saving", () => {
    expect(() =>
      saveAccessInput.parse({
        orgId: "00000000-0000-4000-8000-000000000001",
        userId: "00000000-0000-4000-8000-000000000002",
        personId: "",
        special: "",
        areas: { "00000000-0000-4000-8000-000000000003": "viewer" },
      }),
    ).toThrow();
  });
});

describe("labels and input", () => {
  it("names levels and special roles in Spanish", () => {
    expect(levelLabel("responsible")).toBe("Responsable");
    expect(levelLabel("collaborator")).toBe("Integrante");
    expect(areaLevels).toEqual(["responsible", "collaborator"]);
    expect(levelChoiceLabel("collaborator")).toBe("Integrante");
    expect(levelChoiceLabel("responsible")).toBe("Responsable");
    expect(specialRoles).toEqual(["consulta", "admin"]);
    expect(assignableSpecialRoles).toEqual(["admin"]);
    expect(specialRoleLabel("admin")).toBe("Admin");
    expect(specialRoleLabel(null)).toBe("Ninguno");
  });
  const base = {
    orgId: "00000000-0000-4000-8000-000000000001",
    userId: "00000000-0000-4000-8000-000000000002",
    personId: "",
    special: "",
    areas: {
      "00000000-0000-4000-8000-000000000003": "responsible",
      "00000000-0000-4000-8000-000000000004": "",
    },
  };
  it("parses the ficha, dropping areas set to none", () => {
    const r = saveAccessInput.parse(base);
    expect(r.personId).toBeNull();
    expect(r.special).toBeNull();
    expect(r.areas).toEqual([
      { team: "00000000-0000-4000-8000-000000000003", level: "responsible" },
    ]);
  });
  it("rejects retired production in access and welcome input", async () => {
    const { welcome } = await import("@/lib/welcome");
    expect(
      saveAccessInput.safeParse({ ...base, special: "production" }).success,
    ).toBe(false);
    expect(
      welcome.safeParse({
        seen: false,
        special: "production",
        areas: [],
        next: null,
      }).success,
    ).toBe(false);
    expect(
      welcome.safeParse({
        seen: false,
        special: "admin",
        areas: [],
        next: null,
      }).success,
    ).toBe(true);
  });
  it("rejects unknown levels and special roles", () => {
    expect(
      saveAccessInput.safeParse({ ...base, special: "pastor" }).success,
    ).toBe(false);
    expect(
      saveAccessInput.safeParse({
        ...base,
        areas: { "00000000-0000-4000-8000-000000000003": "boss" },
      }).success,
    ).toBe(false);
  });
});
