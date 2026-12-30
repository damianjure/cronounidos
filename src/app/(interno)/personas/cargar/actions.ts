"use server";

import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { MAX_BULK_PEOPLE, type BulkRowResult } from "@/lib/bulk-people";
import { personCreateInput } from "@/lib/person-create-input";

const input = z.object({
  teamId: z.uuid().nullable(),
  roleIds: z.array(z.uuid()).max(20),
  people: z
    .array(
      z.object({
        requestId: z.uuid(),
        firstName: z.string(),
        lastName: z.string(),
        email: z.string().optional(),
      }),
    )
    .min(1)
    .max(MAX_BULK_PEOPLE),
});

export type BulkResult = { results: BulkRowResult[]; message: string };

/**
 * One `create_directory_person` call per person: the same permission checks as
 * the single form, and no invitation. `requestId` makes a retry harmless: the
 * same data answers with the same person, and other data is refused with
 * «Retry input changed», which only happens when the first save went through.
 */
export async function createPeople(raw: unknown): Promise<BulkResult> {
  const nothing = (message: string) => ({ results: [], message });
  const parsed = input.safeParse(raw);
  if (!parsed.success) return nothing("Revisá la lista.");
  const a = await requireApprovedAccess();
  if (!a)
    return nothing("Tu sesión venció. Ingresá de nuevo. Tus datos siguen acá.");
  const { teamId, roleIds, people } = parsed.data;
  const results: BulkRowResult[] = [];
  for (const person of people) {
    const data = personCreateInput.safeParse({
      requestId: person.requestId,
      firstName: person.firstName,
      lastName: person.lastName,
      active: true,
      email: person.email ?? "",
      phone: "",
      birthday: null,
      note: null,
      teams: teamId ? [{ teamId, roleIds }] : [],
      access: null,
    });
    if (!data.success) {
      results.push({ requestId: person.requestId, status: "failed" });
      continue;
    }
    const { requestId, ...payload } = data.data;
    const result = await settle(
      a.client.rpc("create_directory_person", {
        p_org: a.orgId,
        p_request: requestId,
        p_data: payload,
      }),
      { data: null, error: { code: "unavailable", message: "" } },
    );
    if (!result.error) {
      results.push({
        requestId,
        status: "saved",
        personId: result.data as string,
      });
    } else if (isDbError(result.error, "retryInputChanged")) {
      results.push({ requestId, status: "changed" });
    } else {
      console.error(
        "bulk person create failed",
        result.error.code ?? "unknown",
      );
      results.push({ requestId, status: "failed" });
    }
  }
  if (results.some((r) => r.status !== "failed")) {
    revalidatePath("/personas");
    revalidatePath("/inicio");
  }
  return { results, message: "" };
}

/**
 * «Usar esta»: adds the existing person to the chosen team through the same
 * `add_team_members` as «Agregar integrantes» (it checks `can_edit_team_list`
 * and refuses an inactive person). `addTeamMembers` itself redirects, which
 * would lose the rows still on screen.
 */
export async function addExistingPerson(raw: unknown) {
  const no = { ok: false, already: false };
  const parsed = z
    .object({ teamId: z.uuid(), personId: z.uuid() })
    .safeParse(raw);
  if (!parsed.success) return no;
  const a = await requireApprovedAccess();
  if (!a) return no;
  const { error } = await settle(
    a.client.rpc("add_team_members", {
      p_org: a.orgId,
      p_team: parsed.data.teamId,
      p_people: [parsed.data.personId],
    }),
    { error: { code: "unavailable" } },
  );
  // 23505: the person is already in the team, which is what was asked.
  if (error && error.code !== "23505") return no;
  revalidatePath("/personas");
  revalidatePath("/cronograma");
  return { ok: true, already: Boolean(error) };
}
