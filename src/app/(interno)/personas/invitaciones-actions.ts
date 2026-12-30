"use server";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
import { parseAccess } from "@/lib/program-invites";
import type { InvitationResult } from "@/lib/invitations";

// Only forwards to invite_person_access, which decides who may invite what
// (private.user_may_invite); nothing here grants anything.
const input = z.object({ person: z.uuid(), email: z.email().max(254) });

export async function inviteProgramAccess(
  _previous: InvitationResult,
  form: FormData,
): Promise<InvitationResult> {
  void _previous;
  const parsed = input.safeParse({
    person: form.get("person"),
    email: String(form.get("email") ?? "").trim(),
  });
  const access = parseAccess(form.get("access"));
  if (!parsed.success || !access)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: parsed.success ? {} : { email: "Ingresá un correo válido." },
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const created = await settle(
    a.client.rpc("invite_person_access", {
      p_org: a.orgId,
      p_person: parsed.data.person,
      p_email: parsed.data.email,
      p_special: access.special,
      p_levels: access.levels,
    }),
    { data: null, error: { message: "" } },
  );
  if (created.error || typeof created.data !== "string") {
    return {
      message: isDbError(created.error, "invitationInProgress")
        ? "Esa persona ya tiene una invitación en curso. Cancelala antes de crear otra."
        : "No podés invitar a esa persona con ese acceso.",
    };
  }
  const result = await sendDirectoryInvitation(
    a.client,
    a.orgId,
    created.data,
  ).catch(() => ({
    message:
      "No se pudo confirmar el estado. No crees otra invitación sin revisar la lista.",
  }));
  revalidatePath("/personas");
  revalidatePath("/mi-area/equipo");
  return result;
}
