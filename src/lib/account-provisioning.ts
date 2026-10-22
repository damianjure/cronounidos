import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type { adminInput } from "./auth-validation";
import { adminClient } from "./supabase/admin";
import { appBaseUrl } from "./app-path";
export async function provisionAccount(
  p: z.infer<typeof adminInput>,
  client: SupabaseClient,
): Promise<{
  code: "ok" | "configuracion" | "alta" | "membresia";
  userId?: string;
  uncertain?: boolean;
}> {
  let service: ReturnType<typeof adminClient>;
  try {
    service = adminClient();
  } catch {
    return { code: "configuracion" };
  }
  const origin = appBaseUrl(process.env.APP_URL);
  if (!origin) return { code: "configuracion" };
  let response;
  try {
    response =
      p.mode === "invite"
        ? await service.auth.admin.inviteUserByEmail(p.email, {
            redirectTo: `${origin}/auth/confirm`,
            data: { display_name: p.displayName },
          })
        : await service.auth.admin.createUser({
            email: p.email,
            password: p.password,
            email_confirm: true,
            user_metadata: { display_name: p.displayName },
          });
  } catch {
    return { code: "alta", uncertain: true };
  }
  if (response.error || !response.data.user)
    return { code: "alta", uncertain: true };
  const userId = response.data.user.id;
  try {
    const result = await client.rpc("register_invited_member", {
      p_org: p.orgId,
      p_user: userId,
    });
    if (result.error) return { code: "membresia", userId };
  } catch {
    return { code: "membresia", userId };
  }
  return { code: "ok", userId };
}
