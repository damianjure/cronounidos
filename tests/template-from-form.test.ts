import { describe, expect, it } from "vitest";
import {
  EXAMPLE_TEMPLATE,
  exampleQuantity,
  parseActivityLines,
  templateDefinition,
} from "@/lib/editor/template-form";
import { blockSchema } from "@/lib/editor/model";

describe("template written in Ajustes", () => {
  it("reads one activity per line with its minutes", () => {
    expect(parseActivityLines("Bienvenida 5\n\n Alabanza  25 ")).toEqual({
      ok: true,
      activities: [
        { name: "Bienvenida", minutes: 5 },
        { name: "Alabanza", minutes: 25 },
      ],
    });
  });
  it("gives an activity without minutes five, and names a bad line", () => {
    expect(parseActivityLines("Ofrenda")).toMatchObject({
      activities: [{ name: "Ofrenda", minutes: 5 }],
    });
    expect(parseActivityLines("Prédica 2000")).toEqual({
      ok: false,
      message: "Revisá los minutos de «Prédica 2000».",
    });
  });
  it("builds valid blocks, taking a block type by name", () => {
    const type = { id: crypto.randomUUID(), name: "Alabanza", fieldSchema: [] };
    const teamId = crypto.randomUUID();
    const roleId = crypto.randomUUID();
    const result = templateDefinition(
      [{ name: "alabanza", minutes: 25 }],
      [
        { teamId, roleId, quantity: 2 },
        { teamId, roleId: crypto.randomUUID(), quantity: 0 },
      ],
      [type],
    );
    expect(blockSchema.safeParse(result.blocks[0]).success).toBe(true);
    expect(result.blocks[0]).toMatchObject({
      blockTypeId: type.id,
      durationSeconds: 1500,
    });
    expect(result.requiredPositions).toEqual([
      { teamId, roleId, priority: "required", quantity: 2 },
    ]);
  });
  it("holds the approved Sunday example", () => {
    expect(EXAMPLE_TEMPLATE.activities).toBe(
      "Bienvenida 5\nAlabanza 25\nAnuncios 5\nOfrenda 5\nPrédica 35\nOración final 5",
    );
    expect(exampleQuantity("music", "Voz")).toBe(2);
    expect(exampleQuantity("multimedia", "proyeccion")).toBe(1);
    expect(exampleQuantity("music", "Bajo")).toBe(0);
  });
});
