"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import type { ParallelState } from "@/components/editor/parallel-program-form";

const input = z.object({
  parentId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export async function addParallelProgram(
  _previous: ParallelState,
  form: FormData,
): Promise<ParallelState> {
  // What was typed goes back with a failure, so nothing has to be retyped.
  const failed = {
    failed: true,
    name: String(form.get("name") ?? ""),
    start: String(form.get("start") ?? ""),
  };
  const p = input.safeParse({
    parentId: form.get("parentId"),
    name: form.get("name"),
    start: form.get("start"),
  });
  if (!p.success) return failed;
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("create_parallel_program", {
    p_parent: p.data.parentId,
    p_name: p.data.name,
    p_start: p.data.start,
  });
  if (error) return failed;
  revalidatePath("/cronograma");
  const id = (data as { meetingId?: string } | null)?.meetingId;
  return redirect(
    id
      ? `/cronograma/${id}?principal=${p.data.parentId}`
      : `/cronograma/${p.data.parentId}`,
  );
}
