import { z } from "zod";
import type { editorContext } from "./server";
import { fieldDefinition } from "./model";
import {
  EXAMPLE_TEMPLATE,
  exampleQuantity,
  parseActivityLines,
  templateDefinition,
} from "./template-form";

type Editor = Pick<
  Awaited<ReturnType<typeof editorContext>>,
  "client" | "orgId"
>;
type Example = { id: string; teamIds: string[] };

const needs = z.object({
  requiredPositions: z.array(z.object({ teamId: z.uuid() })).default([]),
});
const teamsOf = (definition: unknown) => {
  const read = needs.safeParse(definition);
  return read.success
    ? [...new Set(read.data.requiredPositions.map((p) => p.teamId))]
    : [];
};

/**
 * The example with this church's own types, teams and functions: only the
 * posts whose function it already has. Null when they could not be read.
 */
export async function exampleDefinition({ client, orgId }: Editor) {
  const [types, teams, roles] = await Promise.all([
    client
      .from("block_types")
      .select("id,name,field_schema_json")
      .eq("org_id", orgId),
    client
      .from("teams")
      .select("id,area_key")
      .eq("org_id", orgId)
      .eq("active", true),
    client
      .from("roles")
      .select("id,name,team_id")
      .eq("org_id", orgId)
      .eq("active", true),
  ]);
  const lines = parseActivityLines(EXAMPLE_TEMPLATE.activities);
  if (types.error || teams.error || roles.error || !lines.ok) return null;
  const areas = new Map(
    (teams.data ?? []).map((t) => [String(t.id), t.area_key as string | null]),
  );
  return templateDefinition(
    lines.activities,
    (roles.data ?? []).flatMap((role) => {
      const teamId = String(role.team_id);
      return areas.has(teamId)
        ? {
            teamId,
            roleId: String(role.id),
            quantity: exampleQuantity(areas.get(teamId)!, String(role.name)),
          }
        : [];
    }),
    (types.data ?? []).map((t) => ({
      id: String(t.id),
      name: String(t.name),
      fieldSchema: z
        .array(fieldDefinition)
        .catch([])
        .parse(t.field_schema_json),
    })),
  );
}

/**
 * The example already kept as a template: a retry takes the one its first try
 * left, so it never makes a second. Undefined when it could not be read.
 */
export async function findExample({
  client,
  orgId,
}: Editor): Promise<Example | null | undefined> {
  const { data, error } = await client
    .from("meeting_templates")
    .select("id,definition_json")
    .eq("org_id", orgId)
    .eq("name", EXAMPLE_TEMPLATE.name)
    .order("id")
    .limit(1);
  if (error) return undefined;
  const row = data?.[0];
  return row
    ? { id: String(row.id), teamIds: teamsOf(row.definition_json) }
    : null;
}

/** Keeps the example as a template; only who may keep them passes the policy. */
export async function keepExample(editor: Editor): Promise<Example | null> {
  const definition = await exampleDefinition(editor);
  if (!definition) return null;
  const id = crypto.randomUUID();
  const { error } = await editor.client.from("meeting_templates").insert({
    id,
    org_id: editor.orgId,
    name: EXAMPLE_TEMPLATE.name,
    definition_json: definition,
  });
  return error ? null : { id, teamIds: teamsOf(definition) };
}

/** Takes back the one kept for a meeting that was not made. */
export async function dropExample({ client, orgId }: Editor, id: string) {
  await client
    .from("meeting_templates")
    .delete()
    .eq("org_id", orgId)
    .eq("id", id);
}
