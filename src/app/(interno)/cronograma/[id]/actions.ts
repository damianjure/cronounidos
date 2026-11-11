"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

const input = z.object({
  parentId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export async function addParallelProgram(form: FormData) {
  const p = input.safeParse({
    parentId: form.get("parentId"),
    name: form.get("name"),
    start: form.get("start"),
  });
  const back = z.uuid().safeParse(form.get("parentId"));
  if (!p.success)
    return redirect(
      back.success ? `/cronograma/${back.data}?paralelo=datos` : "/cronograma",
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("create_parallel_program", {
    p_parent: p.data.parentId,
    p_name: p.data.name,
    p_start: p.data.start,
  });
  if (error) return redirect(`/cronograma/${p.data.parentId}?paralelo=error`);
  const id = (data as { meetingId?: string } | null)?.meetingId;
  return redirect(id ? `/cronograma/${id}` : `/cronograma/${p.data.parentId}`);
}
