import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "./supabase/admin";
import { appBaseUrl } from "./app-path";
import { invitationData } from "./invitation-roles";
import type { FormResult } from "./ux-forms";
const claimSchema = z.object({
  ready: z.boolean(),
  status: z.string(),
  attemptId: z.uuid().optional(),
  email: z.email().optional(),
  personId: z.uuid().optional(),
});
/** Never deletes Auth accounts, auto-approves, or retries an uncertain email. */
export async function sendDirectoryInvitation(
  client: SupabaseClient,
  orgId: string,
  requestId: string,
): Promise<FormResult> {
  const request = await client
    .from("directory_access_requests")
    .select("status,user_id,email,person_id,requested_role,team_id")
    .eq("org_id", orgId)
    .eq("id", requestId)
    .maybeSingle();
  if (request.error || !request.data)
    return {
      message:
        "No pudimos consultar la solicitud. No se envió un nuevo correo.",
    };
  if (["pending", "approved"].includes(request.data.status))
    return {
      ok: true,
      message:
        "La invitación ya fue solicitada. No se reenvió; revisá la aprobación pendiente.",
    };
  if (request.data.status === "needs_review") {
    if (!request.data.user_id)
      return {
        message:
          "El resultado del envío no está confirmado. Verificá la cuenta en Supabase Auth antes de reenviar; no se enviará otro correo automáticamente.",
      };
    const resume = await client.rpc("resume_directory_membership", {
      p_org: orgId,
      p_request: requestId,
    });
    return resume.error
      ? {
          message:
            "La cuenta se conserva. No se pudo registrar la membresía; podés reintentar sin reenviar el correo.",
        }
      : {
          ok: true,
          message:
            "Membresía recuperada sin reenviar correo. Falta aprobación administrativa.",
        };
  }
  let service: ReturnType<typeof adminClient>;
  const origin = appBaseUrl(process.env.APP_URL);
  try {
    if (!origin) throw new Error("configuration");
    service = adminClient();
  } catch {
    return {
      message:
        "Persona guardada. Falta configurar el servicio seguro de invitaciones; no se envió correo y podés reintentar esta solicitud.",
    };
  }
  const person = await client
    .from("people")
    .select("first_name,last_name")
    .eq("org_id", orgId)
    .eq("id", request.data.person_id)
    .single();
  if (person.error || !person.data)
    return {
      message:
        "No pudimos consultar la persona. No se reservó ni envió correo; podés reintentar.",
    };
  const claimed = await client.rpc("claim_directory_invitation", {
    p_org: orgId,
    p_request: requestId,
  });
  const parsed = claimSchema.safeParse(claimed.data);
  if (claimed.error || !parsed.success)
    return {
      message:
        "No pudimos reservar el envío. No se creó otra persona ni se envió otro correo.",
    };
  const claim = parsed.data;
  if (!claim.ready)
    return {
      message:
        claim.status === "sending"
          ? "Hay un envío en curso. No se enviará otro correo."
          : "El resultado requiere revisión administrativa; no se reenviará automáticamente.",
    };
  if (!claim.attemptId || !claim.email || !claim.personId)
    return {
      message:
        "Solicitud incompleta. Consultá con administración antes de reintentar.",
    };
  // Who invites, which organization and which team go into the email so the
  // person knows what they are being asked to join. Any failed read just leaves
  // that line out; it never blocks the invitation.
  const context = await inviteContext(client, orgId, request.data.team_id);
  let userId: string | null = null;
  let registered = false;
  try {
    const response = await service.auth.admin.inviteUserByEmail(claim.email, {
      redirectTo: `${origin}/auth/confirm`,
      data: invitationData({
        displayName: `${person.data.first_name} ${person.data.last_name}`,
        inviter: context.inviter,
        org: context.org,
        role: request.data.requested_role,
        team: context.team,
      }),
    });
    if (!response.error && response.data.user) {
      userId = response.data.user.id;
      const membership = await client.rpc("register_invited_member", {
        p_org: orgId,
        p_user: userId,
      });
      registered = !membership.error;
    }
  } catch {
    /* A timeout does not prove the provider rolled back. Preserve identity. */
  }
  const finish = await client.rpc("finish_directory_invitation", {
    p_org: orgId,
    p_request: requestId,
    p_attempt: claim.attemptId,
    p_user: userId,
    p_registered: registered,
  });
  if (finish.error || !finish.data)
    return {
      message:
        "Persona guardada. El resultado del acceso no se pudo confirmar; verificá la solicitud antes de reenviar. No se borró ninguna cuenta.",
    };
  return registered
    ? {
        ok: true,
        message:
          "Invitación solicitada y cuenta pendiente de aprobación. Esto no confirma la entrega del correo.",
      }
    : {
        message: userId
          ? "Cuenta conservada; falló el registro de membresía. Reintentá solo el registro, sin crear otra persona ni reenviar correo."
          : "Persona guardada; el envío no se pudo confirmar. Requiere revisión antes de reenviar.",
      };
}

async function inviteContext(
  client: SupabaseClient,
  orgId: string,
  teamId: string | null,
) {
  try {
    return await readInviteContext(client, orgId, teamId);
  } catch {
    return { inviter: null, org: null, team: null };
  }
}
async function readInviteContext(
  client: SupabaseClient,
  orgId: string,
  teamId: string | null,
) {
  const [user, org, team] = await Promise.all([
    client.auth.getUser().then(
      (r) => r.data.user?.id ?? null,
      () => null,
    ),
    client
      .from("organizations")
      .select("name")
      .eq("id", orgId)
      .maybeSingle()
      .then(
        (r) => (r.data?.name as string | undefined) ?? null,
        () => null,
      ),
    teamId
      ? client
          .from("teams")
          .select("name")
          .eq("org_id", orgId)
          .eq("id", teamId)
          .maybeSingle()
          .then(
            (r) => (r.data?.name as string | undefined) ?? null,
            () => null,
          )
      : Promise.resolve(null),
  ]);
  const inviter = user
    ? await client
        .from("profiles")
        .select("display_name")
        .eq("user_id", user)
        .maybeSingle()
        .then(
          (r) => (r.data?.display_name as string | undefined) ?? null,
          () => null,
        )
    : null;
  return { inviter, org, team };
}
