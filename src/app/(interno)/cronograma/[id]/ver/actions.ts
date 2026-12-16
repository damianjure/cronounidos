"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { originQuery } from "@/lib/back-to";

// V2 · etapa 7: «Me encargo» sobre las tareas del equipo en la vista de consulta.
const form = z.object({ meetingId: z.uuid(), taskId: z.uuid() });
function errorCode(error: DbErrorLike) {
  if (isDbError(error, "alreadyTaken")) return "tomada";
  if (isDbError(error, "meetingClosed")) return "cerrada";
  if (isDbError(error, "forbidden")) return "permiso";
  return "guardar";
}
async function run(
  data: FormData,
  rpc: "claim_area_task" | "release_area_task" | "set_area_task_done",
  ok: string,
) {
  const parsed = form.safeParse({
    meetingId: data.get("meetingId"),
    taskId: data.get("taskId"),
  });
  if (!parsed.success) return redirect("/cronograma");
  const base = `/cronograma/${parsed.data.meetingId}/ver`;
  const origin = originQuery(String(data.get("volver") ?? ""));
  // Replaces the entry: «atrás» still returns where the meeting was opened from.
  const back = (code: string) =>
    redirect(
      `${base}${origin ? `${origin}&` : "?"}tarea=${code}`,
      RedirectType.replace,
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const args =
    rpc === "set_area_task_done"
      ? { p_task: parsed.data.taskId, p_done: true }
      : { p_task: parsed.data.taskId };
  const { error } = await access.client.rpc(rpc, args);
  revalidatePath(base);
  if (error) return back(errorCode(error));
  return back(ok);
}
export async function claimTask(data: FormData) {
  return run(data, "claim_area_task", "tomada-ok");
}
export async function releaseTask(data: FormData) {
  return run(data, "release_area_task", "soltada");
}
export async function finishTask(data: FormData) {
  return run(data, "set_area_task_done", "hecha");
}
