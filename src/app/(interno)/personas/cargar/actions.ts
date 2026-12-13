"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { MAX_BULK_PEOPLE } from "@/lib/bulk-people";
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
      }),
    )
    .min(1)
    .max(MAX_BULK_PEOPLE),
});

export type BulkResult = { created: number; failed: string[]; message: string };

/**
 * One `create_directory_person` call per person: the same permission checks as
 * the single form, and no invitation. `requestId` makes a retry harmless.
 */
export async function createPeople(raw: unknown): Promise<BulkResult> {
  const nothing = (message: string) => ({ created: 0, failed: [], message });
  const parsed = input.safeParse(raw);
  if (!parsed.success) return nothing("Revisá la lista.");
  const a = await requireApprovedAccess();
  if (!a) return nothing("Volvé a ingresar. Tus datos siguen acá.");
  const { teamId, roleIds, people } = parsed.data;
  let created = 0;
  const failed: string[] = [];
  for (const person of people) {
    const data = personCreateInput.safeParse({
      requestId: person.requestId,
      firstName: person.firstName,
      lastName: person.lastName,
      active: true,
      email: "",
      phone: "",
      birthday: null,
      note: null,
      teams: teamId ? [{ teamId, roleIds }] : [],
      access: null,
    });
    const name = `${person.firstName} ${person.lastName}`;
    if (!data.success) {
      failed.push(name);
      continue;
    }
    const { requestId, ...payload } = data.data;
    const result = await settle(
      a.client.rpc("create_directory_person", {
        p_org: a.orgId,
        p_request: requestId,
        p_data: payload,
      }),
      { data: null, error: { code: "unavailable" } },
    );
    if (result.error) {
      console.error(
        "bulk person create failed",
        result.error.code ?? "unknown",
      );
      failed.push(name);
    } else created += 1;
  }
  if (created) {
    revalidatePath("/personas");
    revalidatePath("/inicio");
  }
  const done =
    created === 1 ? "1 persona cargada." : `${created} personas cargadas.`;
  return {
    created,
    failed,
    message: failed.length
      ? `${done} No entraron: ${failed.join(", ")}.`
      : done,
  };
}
