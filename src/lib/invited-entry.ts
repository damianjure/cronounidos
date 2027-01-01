import "server-only";
import { ownMembership } from "@/lib/auth";
import { isLinkToken } from "@/lib/invitations";
import { profileCompletion } from "@/lib/profile";
import type { serverClient } from "@/lib/supabase/server";

/**
 * Where to go once the password is saved. An invited person is approved here
 * and sent straight to what comes next: through Inicio they crossed up to four
 * redirects in a row (Inicio, waiting, Inicio, their data), and the screen could
 * stay on its loading shape. Everyone else goes to Inicio, which decides.
 *
 * `claim_my_invitation` is the same call the waiting page makes, with the same
 * limits: never for a suspended or refused account, and a failure never blocks.
 */
export async function afterPasswordPath(
  client: Awaited<ReturnType<typeof serverClient>>,
  userId: string,
  savedLink?: string,
): Promise<string> {
  const home = "/inicio";
  // A team link kept while signing in is confirmed first, from there.
  if (isLinkToken(savedLink)) return home;
  try {
    const { data: rows, error } = await client
      .from("memberships")
      .select("status")
      .eq("user_id", userId)
      .order("org_id");
    if (error || rows?.some((row) => row.status === "approved")) return home;
    const own = await ownMembership(client, userId);
    if (own === "suspended" || own === "rejected") return home;
    const claimed = await client.rpc("claim_my_invitation");
    if (claimed.error || claimed.data?.approved !== true) return home;
    const { data: profile } = await client
      .from("profiles")
      .select("profile_completed_at")
      .eq("user_id", userId)
      .maybeSingle();
    return profileCompletion(profile) === false
      ? `/completar-perfil?volver=${encodeURIComponent(home)}`
      : home;
  } catch {
    return home;
  }
}
