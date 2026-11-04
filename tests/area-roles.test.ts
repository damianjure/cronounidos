import { describe, expect, it } from "vitest";
import {
  accessSummary,
  levelLabel,
  levelChoiceLabel,
  areaLevels,
  selectableLevels,
  saveAccessInput,
  specialRoleLabel,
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
    expect(s.view).toContain("Todas las áreas");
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
  it("offers Responsable and Integrante, never the retired Solo ve", () => {
    expect(selectableLevels("")).toEqual(["responsible", "collaborator"]);
    expect(selectableLevels("collaborator")).toEqual([
      "responsible",
      "collaborator",
    ]);
  });
  it("keeps Solo ve only for who already has it, so saving never drops the role", () => {
    expect(selectableLevels("viewer")).toEqual([
      "responsible",
      "collaborator",
      "viewer",
    ]);
  });
  it("still accepts the stored value when saving", () => {
    const out = saveAccessInput.parse({
      orgId: "00000000-0000-4000-8000-000000000001",
      userId: "00000000-0000-4000-8000-000000000002",
      personId: "",
      special: "",
      areas: { "00000000-0000-4000-8000-000000000003": "viewer" },
    });
    expect(out.areas).toEqual([
      { team: "00000000-0000-4000-8000-000000000003", level: "viewer" },
    ]);
  });
});

describe("labels and input", () => {
  it("names levels and special roles in Spanish", () => {
    expect(levelLabel("responsible")).toBe("Responsable");
    // Both non-responsible levels read as one role; the stored values stay.
    expect(levelLabel("collaborator")).toBe("Integrante");
    expect(levelLabel("viewer")).toBe("Integrante");
    expect(areaLevels).toEqual(["responsible", "collaborator", "viewer"]);
    expect(levelChoiceLabel("collaborator")).toBe("Integrante");
    expect(levelChoiceLabel("responsible")).toBe("Responsable");
    // The old level keeps its own wording where it is still selected.
    expect(levelChoiceLabel("viewer")).toContain("solo ve");
    expect(specialRoleLabel("production")).toBe("Producción");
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
