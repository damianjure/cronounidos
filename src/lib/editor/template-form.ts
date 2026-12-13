import { emptyBlock, type Catalog } from "@/lib/editor/model";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";

export const DEFAULT_MINUTES = 5;
const MAX_ACTIVITIES = 50;

export type Activity = { name: string; minutes: number };

/** The approved starting form. Nothing is stored until someone saves it. */
export const EXAMPLE_TEMPLATE = {
  name: "Culto dominical",
  activities:
    "Bienvenida 5\nAlabanza 25\nAnuncios 5\nOfrenda 5\nPrédica 35\nOración final 5",
};

const EXAMPLE_POSITIONS: Record<string, number> = {
  "music:voz": 2,
  "music:guitarra": 1,
  "music:teclado": 1,
  "music:bateria": 1,
  "sound:consola": 1,
  "multimedia:proyeccion": 1,
  "stream:camara": 1,
};

/** How many of this role the example asks for, matched by team and name. */
export function exampleQuantity(areaKey: string | null, roleName: string) {
  return (
    EXAMPLE_POSITIONS[`${areaKey}:${normalizeDirectorySearch(roleName)}`] ?? 0
  );
}

/** «Alabanza 25» per line; a line without minutes lasts DEFAULT_MINUTES. */
export function parseActivityLines(
  text: string,
): { ok: true; activities: Activity[] } | { ok: false; message: string } {
  const activities: Activity[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim().replace(/\s+/g, " ");
    if (!line) continue;
    const match = /^(.*?)(?: (\d+))?$/.exec(line);
    const name = match?.[1] ?? line;
    const minutes = match?.[2] ? Number(match[2]) : DEFAULT_MINUTES;
    if (name.length > 200 || minutes < 1 || minutes > 1440)
      return { ok: false, message: `Revisá los minutos de «${line}».` };
    activities.push({ name, minutes });
  }
  if (activities.length > MAX_ACTIVITIES)
    return { ok: false, message: `Hasta ${MAX_ACTIVITIES} actividades.` };
  return { ok: true, activities };
}

export function totalMinutes(text: string) {
  const parsed = parseActivityLines(text);
  return parsed.ok
    ? parsed.activities.reduce((sum, a) => sum + a.minutes, 0)
    : 0;
}

/** What `create_editor_meeting` reads from `meeting_templates`. */
export function templateDefinition(
  activities: Activity[],
  positions: { teamId: string; roleId: string; quantity: number }[],
  blockTypes: Catalog["blockTypes"],
) {
  return {
    blocks: activities.map(({ name, minutes }) => {
      const type = blockTypes.find(
        (t) =>
          normalizeDirectorySearch(t.name) === normalizeDirectorySearch(name),
      );
      return { ...emptyBlock(name, type), durationSeconds: minutes * 60 };
    }),
    requiredPositions: positions
      .filter((p) => p.quantity > 0)
      .map(({ teamId, roleId, quantity }) => ({
        teamId,
        roleId,
        priority: "required" as const,
        quantity,
      })),
  };
}
