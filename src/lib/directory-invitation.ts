import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "./supabase/admin";
import { appBaseUrl } from "./app-path";
import { invitationAccess, invitationData } from "./invitation-roles";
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
    .select(
      "status,user_id,email,person_id,requested_role,team_id,special_role,area_levels",
    )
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
          "No se pudo confirmar si el correo salió. Revisá la cuenta antes de reenviar; no se enviará otro correo automáticamente.",
      };
    const resume = await client.rpc("resume_directory_membership", {
      p_org: orgId,
      p_request: requestId,
    });
    return resume.error
      ? {
          message:
            "La cuenta se conservó. No se pudo registrar el acceso; podés reintentar sin reenviar el correo.",
        }
      : {
          ok: true,
          message:
            "Acceso recuperado sin reenviar el correo. La invitación queda pendiente.",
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
  const access = request.data.requested_role
    ? { role: request.data.requested_role as string }
    : await newModelAccess(client, orgId, request.data);
  let userId: string | null = null;
  let existingAccount = false;
  try {
    const response = await service.auth.admin.inviteUserByEmail(claim.email, {
      redirectTo: `${origin}/auth/confirm`,
      data: invitationData({
        displayName: `${person.data.first_name} ${person.data.last_name}`,
        inviter: context.inviter,
        org: context.org,
        ...access,
        team: context.team,
      }),
    });
    if (!response.error && response.data.user) {
      userId = response.data.user.id;
    } else if (isAlreadyRegistered(response.error)) {
      // The email already has an account: no sign-up email. The invitation is
      // attached to that account and applies (adding, never replacing) when its
      // owner next enters with the verified email.
      const found = await service.rpc("auth_user_id_by_email", {
        p_email: claim.email,
      });
      if (!found.error && typeof found.data === "string") {
        userId = found.data;
        existingAccount = true;
      }
    }
  } catch {
    /* A timeout does not prove the provider rolled back. Preserve identity. */
  }
  // Finishing also registers the membership (a person who is not an
  // administrator cannot call register_invited_member). If that fails the known
  // account is still recorded for a later, mail-free retry.
  let registered = false;
  let finish = await client.rpc("finish_directory_invitation", {
    p_org: orgId,
    p_request: requestId,
    p_attempt: claim.attemptId,
    p_user: userId,
    p_registered: userId !== null,
  });
  if (userId !== null && finish.error) {
    finish = await client.rpc("finish_directory_invitation", {
      p_org: orgId,
      p_request: requestId,
      p_attempt: claim.attemptId,
      p_user: userId,
      p_registered: false,
    });
  } else registered = userId !== null && finish.data === true;
  if (finish.error || !finish.data)
    return {
      message:
        "Persona guardada. El resultado del acceso no se pudo confirmar; verificá la solicitud antes de reenviar. No se borró ninguna cuenta.",
    };
  if (registered && existingAccount)
    return {
      ok: true,
      message:
        "Esa persona ya tiene cuenta: no se envió un correo de alta. Va a ver el acceso la próxima vez que entre con ese correo.",
    };
  return registered
    ? {
        ok: true,
        message:
          "Invitación guardada y correo solicitado. Esto no confirma que el correo haya llegado.",
      }
    : {
        message: userId
          ? "Cuenta conservada; no se pudo registrar el acceso. Reintentá solo ese paso, sin crear otra persona ni reenviar el correo."
          : "Persona guardada; el envío no se pudo confirmar. Requiere revisión antes de reenviar.",
      };
}

function isAlreadyRegistered(error: unknown) {
  const e = error as { code?: string; status?: number } | null;
  return Boolean(e) && (e?.code === "email_exists" || e?.status === 422);
}

async function newModelAccess(
  client: SupabaseClient,
  orgId: string,
  request: { special_role?: unknown; area_levels?: unknown },
) {
  const areas = z
    .array(z.object({ team: z.string(), level: z.string() }))
    .catch([])
    .parse(request.area_levels);
  let names: Record<string, string> = {};
  try {
    if (areas.length) {
      const teams = await client
        .from("teams")
        .select("id,name")
        .eq("org_id", orgId);
      names = Object.fromEntries(
        (teams.data ?? []).map((t) => [t.id as string, t.name as string]),
      );
    }
  } catch {
    /* The names are left out; it never blocks the invitation. */
  }
  const special =
    typeof request.special_role === "string" ? request.special_role : null;
  return invitationAccess(special, areas, names);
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
