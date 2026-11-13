"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

// Hour (0-23, Buenos Aires) of the «day before» task reminder; empty = 17:00.
// The database function checks the range and writes only the caller's own row.
const hour = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().int().min(0).max(23).nullable(),
);

export async function saveReminderHour(form: FormData) {
  const parsed = hour.safeParse(form.get("hour"));
  if (!parsed.success) redirect("/configuracion?error=hora");
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const { error } = await a.client.rpc("set_task_reminder_hour", {
    p_hour: parsed.data,
  });
  if (error) redirect("/configuracion?error=hora");
  revalidatePath("/configuracion");
  redirect("/configuracion?ok=hora");
}
