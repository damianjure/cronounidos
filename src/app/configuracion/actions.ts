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

// The person chooses their primary function in one team (E18 T5).
const primary = z.object({
  team: z.uuid(),
  person: z.uuid(),
  role: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
});

export async function savePrimaryFunction(form: FormData) {
  const parsed = primary.safeParse({
    team: form.get("team"),
    person: form.get("person"),
    role: form.get("role"),
  });
  if (!parsed.success) redirect("/configuracion?error=funcion");
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const { error } = await a.client.rpc("set_primary_function", {
    p_team: parsed.data.team,
    p_person: parsed.data.person,
    p_role: parsed.data.role,
  });
  if (error) redirect("/configuracion?error=funcion");
  revalidatePath("/configuracion");
  redirect("/configuracion?ok=funcion");
}
