import type { EditorBlock } from "@/lib/editor/model";
import { emptyBlock } from "@/lib/editor/model";
import type { LiveSnapshot } from "@/lib/live/model";

// Predefined blocks (U6). No fixed duration: the planner sets it, or the sum
// of the parts does. Bautismo comes split in two parts; Santa Cena is simple.
export const PREDEFINED_BLOCKS = [
  {
    key: "baptism",
    name: "Bautismo",
    visibility: "public",
    parts: ["Presentación de bautizados", "Bautismo"],
  },
  { key: "communion", name: "Santa Cena", visibility: "public", parts: [] },
  {
    key: "babies",
    name: "Presentación de bebés",
    visibility: "internal",
    parts: [],
  },
  {
    key: "marriages",
    name: "Oración por matrimonios",
    visibility: "internal",
    parts: [],
  },
  { key: "offering", name: "Ofrenda", visibility: "internal", parts: [] },
  {
    key: "special-music",
    name: "Especial musical",
    visibility: "internal",
    parts: [],
  },
] as const;

export function predefinedBlock(key: string, duration = 600): EditorBlock {
  const def = PREDEFINED_BLOCKS.find((b) => b.key === key);
  if (!def) throw new Error("Actividad predefinida desconocida");
  const block = {
    ...emptyBlock(def.name),
    visibility: def.visibility,
    durationSeconds: duration,
  } as EditorBlock;
  if (!def.parts.length) return block;
  const each = Math.floor(duration / def.parts.length);
  return {
    ...block,
    durationSeconds: each * def.parts.length,
    parts: def.parts.map((title) => ({
      clientKey: crypto.randomUUID(),
      title,
      personId: null,
      durationSeconds: each,
      note: "",
      areaNotes: {},
    })),
  };
}

// «Dividir en partes»: the block keeps its duration, split in equal parts
// (the remainder goes to the first). Nothing else on the block changes.
export function splitIntoParts(block: EditorBlock, count = 2): EditorBlock {
  if (block.parts.length || count < 2) return block;
  const each = Math.floor(block.durationSeconds / count);
  return {
    ...block,
    parts: Array.from({ length: count }, (_, i) => ({
      clientKey: crypto.randomUUID(),
      title: `Parte ${i + 1}`,
      personId: null,
      durationSeconds:
        each + (i === 0 ? block.durationSeconds - each * count : 0),
      note: "",
      areaNotes: {},
    })),
  };
}

// Back to a simple block: the duration stays the sum of the parts.
export function mergeParts(block: EditorBlock): EditorBlock {
  return { ...block, parts: [] };
}

// Keeps the block duration equal to the sum of its parts after an edit.
export function withPartsDuration(block: EditorBlock): EditorBlock {
  if (!block.parts.length) return block;
  return {
    ...block,
    durationSeconds: block.parts.reduce((n, p) => n + p.durationSeconds, 0),
  };
}

type LiveBlock = LiveSnapshot["blocks"][number];

// What «Siguiente» does next in the live console: the next part of the active
// block, or the next block once the last part is running (or none exist).
export function nextStep(
  snapshot: Pick<LiveSnapshot, "status" | "activeBlockId" | "blocks">,
) {
  const active = snapshot.blocks.find((b) => b.id === snapshot.activeBlockId);
  if (snapshot.status !== "running" || !active)
    return { kind: "none" as const };
  const upcoming = active.parts.find((p) => p.status === "pending");
  if (upcoming)
    return {
      kind: "part" as const,
      command: "next_part" as const,
      label: "Siguiente parte",
      title: upcoming.title,
    };
  const following = snapshot.blocks.find((b) => b.status === "pending");
  return following
    ? {
        kind: "block" as const,
        command: "next" as const,
        label: "Siguiente",
        title: following.name,
      }
    : {
        kind: "close" as const,
        command: "close" as const,
        label: "Cerrar reunión",
        title: null,
      };
}

export function runningPart(block: LiveBlock | undefined) {
  return block?.parts.find((p) => p.status === "running") ?? null;
}

// «Parte 2 de 3 · título»: shared by the console and the stage view, so it
// never carries the person, notes or indications.
export function partIndicator(block: LiveBlock | undefined) {
  if (!block || block.parts.length === 0) return null;
  const running = runningPart(block);
  const index = running ? block.parts.indexOf(running) : 0;
  return `Parte ${index + 1} de ${block.parts.length} · ${block.parts[index].title}`;
}
