"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { mutedFromChecked } from "@/lib/mail-preferences";

// Hour (0-23, Buenos Aires) of the «day before» task reminder; empty = 17:00.
// The database function checks the range and writes only the caller's own row.
const hour = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().int().min(0).max(23).nullable(),
);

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
  if (!parsed.success) redirect("/cuenta?error=funcion");
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const { error } = await a.client.rpc("set_primary_function", {
    p_team: parsed.data.team,
    p_person: parsed.data.person,
    p_role: parsed.data.role,
  });
  if (error) redirect("/cuenta?error=funcion");
  revalidatePath("/cuenta");
  redirect("/cuenta?ok=funcion");
}

// Notificaciones: the email choices and the reminder hour, saved together. A
// rejection answers with a message so the panel keeps what was chosen.
export async function saveNoticePreferences(form: FormData) {
  const parsed = hour.safeParse(form.get("hour"));
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const failed = { message: "No se pudo guardar. Probá de nuevo." };
  if (!parsed.success) return failed;
  const current = await a.client.rpc("my_mail_muted");
  if (current.error || !Array.isArray(current.data)) return failed;
  const muted = mutedFromChecked(
    form.getAll("shown").map(String),
    form.getAll("on").map(String),
    current.data.map(String),
  );
  const mail = await a.client.rpc("set_my_mail_muted", { p_muted: muted });
  if (mail.error) return failed;
  const reminder = await a.client.rpc("set_task_reminder_hour", {
    p_hour: parsed.data,
  });
  if (reminder.error) return failed;
  revalidatePath("/cuenta");
  redirect("/cuenta?ok=avisos");
}
