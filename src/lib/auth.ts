import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  EXPIRED_HEADER,
  PATH_HEADER,
  sessionExpiredUrl,
} from "./session-expired";
import { authUnavailable } from "./auth-errors";
import { supabaseConfig } from "./env";
import { serverClient } from "./supabase/server";
/** What the person's own membership says when they are not approved yet. */
export type OwnMembership = "none" | "pending" | "suspended";

// One read of the person's own rows (RLS read_memberships allows user_id =
// auth.uid()). Doubt of any kind answers "none", the behavior before this
// existed: it never turns anyone into approved, only changes what the
// not-approved screen says.
async function ownMembership(
  client: Awaited<ReturnType<typeof serverClient>>,
  userId: string,
): Promise<OwnMembership> {
  try {
    const { data, error } = await client
      .from("memberships")
      .select("status")
      .eq("user_id", userId)
      .order("org_id");
    if (error || !Array.isArray(data)) return "none";
    const statuses = data.map((row) => row.status);
    if (statuses.includes("suspended")) return "suspended";
    if (statuses.includes("pending")) return "pending";
  } catch {
    // Not worth blocking the page over.
  }
  return "none";
}

export const accessContext = cache(async function accessContext() {
  if (!supabaseConfig()) return { state: "unconfigured" as const };
  const client = await serverClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (authUnavailable(error))
    throw new Error("No se pudo verificar la sesión.");
  if (!user) return { state: "anonymous" as const };
  const [membership, profileResult] = await Promise.all([
    client
      .from("memberships")
      // area_roles also links memberships and organizations, so PostgREST
      // needs the FK named or it rejects the embed as ambiguous (PGRST201).
      .select("org_id,status,organizations!memberships_org_id_fkey(name)")
      .eq("user_id", user.id)
      .eq("status", "approved")
      // Keep in sync with primaryMembership (nav-context.ts): lowest org id wins.
      .order("org_id"),
    client
      .from("profiles")
      .select("approved_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (membership.error)
    throw new Error(
      "No se pudo consultar tu acceso. Probá de nuevo en un rato.",
    );
  const org = membership.data?.[0];
  const { data: profile, error: profileError } = profileResult;
  if (profileError) throw new Error("No se pudo consultar el perfil.");
  if (!org || !profile?.approved_at)
    // state stays "pending" for a suspended account too: ~20 callers compare
    // it, and requireAccess sends all of them to /pendiente. Only that page
    // reads `membership`, to tell «suspended» and «already asked» apart.
    return {
      state: "pending" as const,
      user,
      membership: await ownMembership(client, user.id),
    };
  return {
    state: "approved" as const,
    user,
    orgId: org.org_id as string,
    client,
  };
});
export async function requireAccess() {
  const access = await accessContext();
  if (access.state === "anonymous") {
    // F1-19: a session that expired says so and brings the person back here;
    // someone who never signed in just goes to the login.
    let target = "/ingresar";
    try {
      const h = await headers();
      if (h.get(EXPIRED_HEADER) === "1")
        target = sessionExpiredUrl(h.get(PATH_HEADER));
    } catch {
      // No request to read headers from: the plain login.
    }
    redirect(target);
  }
  if (access.state === "pending") redirect("/pendiente");
  return access;
}
export async function requireAdmin(orgId: string) {
  const access = await accessContext();
  if (access.state !== "approved") throw new Error("Acceso no autorizado.");
  const { data, error } = await access.client.rpc("has_permission", {
    p_org: orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (error || !data) throw new Error("Necesitás permiso de administración.");
  return access.client;
}
