import { describe, expect, it } from "vitest";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import {
  PREDEFINED_BLOCKS,
  mergeParts,
  nextStep,
  partIndicator,
  predefinedBlock,
  splitIntoParts,
  withPartsDuration,
} from "@/lib/program/parts";

const part = (title: string, status: "pending" | "running" | "finished") => ({
  id: crypto.randomUUID(),
  title,
  durationSeconds: 60,
  status,
  actualStart: null,
  actualEnd: null,
  personName: null,
  note: null,
  areaNotes: {},
});
const block = (
  status: "pending" | "running" | "finished",
  parts: ReturnType<typeof part>[],
) => ({ id: crypto.randomUUID(), name: "B", parts, status }) as never;

describe("predefined blocks", () => {
  it("lists the six blocks with their visibility", () => {
    const vis = Object.fromEntries(
      PREDEFINED_BLOCKS.map((b) => [b.name, b.visibility]),
    );
    expect(vis).toEqual({
      Bautismo: "public",
      "Santa Cena": "public",
      "Presentación de bebés": "internal",
      "Oración por matrimonios": "internal",
      Ofrenda: "internal",
      "Especial musical": "internal",
    });
  });
  it("Bautismo brings its two parts and Santa Cena stays simple", () => {
    const b = predefinedBlock("baptism", 900);
    expect(b.parts.map((p) => p.title)).toEqual([
      "Presentación de bautizados",
      "Bautismo",
    ]);
    expect(b.parts.reduce((n, p) => n + p.durationSeconds, 0)).toBe(
      b.durationSeconds,
    );
    expect(predefinedBlock("communion").parts).toEqual([]);
    expect(predefinedBlock("offering").visibility).toBe("internal");
  });
});
describe("splitting and merging", () => {
  it("splits keeping the duration and changes nothing else", () => {
    const base = {
      ...emptyBlock("Prédica"),
      durationSeconds: 1000,
      notes: "n",
      liveNote: "x",
    };
    const split = splitIntoParts(base, 3);
    expect(split.parts.map((p) => p.durationSeconds)).toEqual([334, 333, 333]);
    expect(split.notes).toBe("n");
    expect(split.liveNote).toBe("x");
    expect(splitIntoParts(split, 2)).toBe(split);
    expect(mergeParts(split).parts).toEqual([]);
    expect(mergeParts(split).durationSeconds).toBe(1000);
  });
  it("keeps the block duration equal to the sum of its parts", () => {
    const b = predefinedBlock("baptism", 900);
    b.parts[0].durationSeconds = 100;
    expect(withPartsDuration(b).durationSeconds).toBe(
      100 + b.parts[1].durationSeconds,
    );
  });
  it("the editor rejects parts that do not add up", () => {
    const b = predefinedBlock("baptism", 900);
    const snap = (parts: typeof b.parts) =>
      snapshotSchema.safeParse({
        meetingId: crypto.randomUUID(),
        version: 1,
        revisionId: null,
        publishedRevisionId: null,
        metadata: {
          title: "T",
          date: "2029-01-01",
          startLocalTime: "10:00",
          timezone: "UTC",
          meetingTypeId: null,
          seriesId: null,
        },
        blocks: [{ ...b, parts }],
      });
    expect(snap(b.parts).success).toBe(true);
    expect(snap([{ ...b.parts[0], durationSeconds: 1 }]).success).toBe(false);
  });
});
describe("part indicator", () => {
  it("reads «Parte n de m · título» without person, notes or indications", () => {
    const withNotes = {
      ...part("Bautismo", "running"),
      personName: "Ana",
      note: "secreto",
      areaNotes: { x: "y" },
    } as unknown as ReturnType<typeof part>;
    const a = block("running", [
      part("Presentación", "finished"),
      withNotes,
      part("Cierre", "pending"),
    ]);
    expect(partIndicator(a)).toBe("Parte 2 de 3 · Bautismo");
    expect(partIndicator(a)).not.toMatch(/Ana|secreto/);
  });
  it("is empty for simple blocks and shows the first part before one runs", () => {
    expect(partIndicator(block("running", []))).toBeNull();
    expect(partIndicator(undefined)).toBeNull();
    expect(
      partIndicator(
        block("running", [part("Uno", "pending"), part("Dos", "pending")]),
      ),
    ).toBe("Parte 1 de 2 · Uno");
  });
});

describe("live sequencing", () => {
  it("advances part by part and the last part moves to the next block", () => {
    const a = block("running", [
      part("1", "finished"),
      part("2", "running"),
      part("3", "pending"),
    ]);
    const b = block("pending", []);
    const snap = (blocks: never[]) => ({
      status: "running" as const,
      activeBlockId: (blocks[0] as { id: string }).id,
      blocks,
    });
    expect(nextStep(snap([a, b] as never[]))).toMatchObject({
      kind: "part",
      command: "next_part",
      label: "Siguiente parte",
      title: "3",
    });
    const last = block("running", [
      part("1", "finished"),
      part("2", "running"),
    ]);
    expect(nextStep(snap([last, b] as never[]))).toMatchObject({
      kind: "block",
      command: "next",
    });
    expect(nextStep(snap([last] as never[]))).toMatchObject({ kind: "close" });
  });
  it("a simple block goes straight to the next one and nothing runs before the start", () => {
    const a = block("running", []);
    const b = block("pending", []);
    const id = (a as unknown as { id: string }).id;
    expect(
      nextStep({
        status: "running",
        activeBlockId: id,
        blocks: [a, b] as never[],
      }),
    ).toMatchObject({ kind: "block" });
    expect(
      nextStep({
        status: "ready" as never,
        activeBlockId: null,
        blocks: [a] as never[],
      }),
    ).toEqual({ kind: "none" });
  });
});

describe("duplicating a meeting", () => {
  it("keeps the parts and drops people and notes when they are not copied", async () => {
    const { copyForPreview } = await import("@/lib/editor/model");
    const b = predefinedBlock("baptism", 900);
    b.parts[0] = {
      ...b.parts[0],
      personId: crypto.randomUUID(),
      note: "privada",
      areaNotes: { [crypto.randomUUID()]: "x" },
    };
    const source = snapshotSchema.parse({
      meetingId: crypto.randomUUID(),
      version: 1,
      revisionId: null,
      publishedRevisionId: null,
      metadata: {
        title: "T",
        date: "2029-01-01",
        startLocalTime: "10:00",
        timezone: "UTC",
        meetingTypeId: null,
        seriesId: null,
      },
      blocks: [b],
    });
    const copy = copyForPreview(source, {
      structure: true,
      responsibles: false,
      songs: false,
      announcements: false,
      notes: false,
      resources: false,
    });
    expect(copy.blocks[0].parts.map((p) => p.title)).toEqual([
      "Presentación de bautizados",
      "Bautismo",
    ]);
    expect(copy.blocks[0].parts[0]).toMatchObject({
      personId: null,
      note: "",
      areaNotes: {},
    });
    expect(copy.blocks[0].parts[0].clientKey).not.toBe(b.parts[0].clientKey);
  });
});
